"""Buddy shares: a child offers a picture they bought to a buddy at a discount.

The sharer keeps their picture and gets no coins; the buddy buys their own copy
through ``shop.buy(..., share_id=...)`` at the discount. Only a picture the
sharer paid coins for can be shared, so a gift cannot be passed on down a
chain. One row per (sharer, buddy, item): sending again replaces the discount.
"""

import hashlib
from datetime import timedelta
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app import notify_i18n
from app.models.common import now
from app.repos import leaderboard_privacy, learners
from app.services import push, shop

DISCOUNTS = (25, 50, 100)
SHAREABLE = ("avatar", "banner")
MAX_OPEN = 10
LIFETIME = timedelta(days=30)
#: The buddy's notice when a picture is shared with them.
SHARE_KIND = "shop.share"


def share_id(from_learner: str, to_learner: str, item_id: str) -> str:
    key = f"{from_learner}|{to_learner}|{item_id}"
    return "shr_" + hashlib.sha256(key.encode()).hexdigest()[:20]


def open_query(**match: Any) -> dict[str, Any]:
    return {**match, "usedAt": None, "cancelledAt": None, "createdAt": {"$gt": now() - LIFETIME}}


async def relationship(db: AsyncIOMotorDatabase, relationship_id: str, learner: str) -> dict[str, Any] | None:
    """The accepted, unblocked buddy relationship ``learner`` is part of, if it still is."""
    return await db.buddy_relationships.find_one(
        {"_id": relationship_id, "participants.learnerId": learner, "status": "accepted", "blockedBy": []}
    )


async def create(
    db: AsyncIOMotorDatabase, family_id: str, learner: str, relationship_id: str, item_id: str, discount: int
) -> dict[str, Any]:
    if discount not in DISCOUNTS:
        raise shop.Refused("bad_discount", "Share at 25, 50 or 100 percent off.")
    rules = await shop.rules(db, "shop")
    if (rules["shop"].get("share") or {}).get("enabled") is False:
        raise shop.Refused("sharing_off", "Sharing with buddies is turned off.")
    rel = await relationship(db, relationship_id, learner)
    if rel is None:
        raise shop.Refused("not_buddies", "You can only share with a buddy.")
    other = next(p for p in rel["participants"] if p["learnerId"] != learner)
    item = await shop.find_item(db, item_id)
    if item["kind"] not in SHAREABLE:
        raise shop.Refused("not_shareable", "Only pictures can be shared.")
    bodies = [r.get("body") or {} for r in await shop.records(db, family_id, learner)]
    if not shop.paid_for(bodies, item_id):
        raise shop.Refused("not_yours", "You can share only pictures you bought.")

    theirs = [r.get("body") or {} for r in await shop.records(db, other["familyId"], other["learnerId"])]
    if shop.bought_of(theirs, item_id) > 0:
        raise shop.Refused("they_have_it", "Your buddy has this already.")
    sid = share_id(learner, other["learnerId"], item_id)
    others_open = await db.shop_shares.count_documents(open_query(fromLearner=learner, _id={"$ne": sid}))
    if others_open >= MAX_OPEN:
        raise shop.Refused("too_many", "You are sharing as many as you can. Cancel one first.")
    # Re-sending an open share only changes its discount: the buddy was told already.
    was_open = await db.shop_shares.find_one(open_query(_id=sid), {"_id": 1}) is not None
    await db.shop_shares.update_one(
        {"_id": sid},
        {
            "$set": {
                "fromLearner": learner,
                "fromFamily": family_id,
                "toLearner": other["learnerId"],
                "toFamily": other["familyId"],
                "relationshipId": relationship_id,
                "itemId": item_id,
                "discount": discount,
                "createdAt": now(),
                "usedAt": None,
                "cancelledAt": None,
            }
        },
        upsert=True,
    )
    if not was_open:
        await _tell_buddy(db, family_id, learner, other["familyId"], other["learnerId"], discount)
    return {"id": sid, "itemId": item_id, "discount": discount}


async def _tell_buddy(
    db: AsyncIOMotorDatabase, from_family: str, from_learner: str, to_family: str, to_learner: str, discount: int
) -> None:
    """A notice under the buddy's own bell, so a share does not wait unseen in the Shop.

    The sharer is named only by the leaderboard nickname they share, as in the
    Sharing tab; otherwise "A buddy". Never raises (``send_to_learner`` doesn't).
    """
    lang = await notify_i18n.language_of_family(db, to_family)
    km = lang == "km"
    friend = await _nickname(db, from_family, from_learner) or ("មិត្តម្នាក់" if km else "A buddy")
    if discount == 100:
        deal = "ជាកាដូ ឥតគិតថ្លៃ។" if km else "It's a free gift."
    else:
        deal = f"បញ្ចុះតម្លៃ {discount}%។" if km else f"It's {discount}% off."
    title, body = await push.wording(db, SHARE_KIND, {"friend": friend, "deal": deal}, language=lang)
    await push.send_to_learner(
        db, family_id=to_family, learner_id=to_learner, kind=SHARE_KIND, title=title, body=body, path="/shop/sharing"
    )


async def _nickname(db: AsyncIOMotorDatabase, family_id: str | None, learner: str) -> str | None:
    """A child's leaderboard nickname, only when they share it; else None ("a buddy")."""
    privacy = await leaderboard_privacy.get(db, family_id, learner) if family_id else None
    return privacy.get("nickname") if privacy and privacy.get("sharingEnabled") is True else None


ACTIVITY_SHOWN = 50


async def _owns(db: AsyncIOMotorDatabase, row: dict[str, Any], to_family: str | None) -> bool:
    """Whether the share's buddy owns the item already."""
    family = to_family or row.get("toFamily")
    if family is None:
        rel = await db.buddy_relationships.find_one({"_id": row["relationshipId"]}) or {}
        family = next((p["familyId"] for p in rel.get("participants") or [] if p["learnerId"] == row["toLearner"]), None)
    if family is None:
        return False
    bodies = [r.get("body") or {} for r in await shop.records(db, family, row["toLearner"])]
    return shop.bought_of(bodies, row["itemId"]) > 0


async def activity(db: AsyncIOMotorDatabase, learner: str) -> list[dict[str, Any]]:
    """Shares to and from this child in the last 30 days, newest first, with what happened."""
    since = now() - LIFETIME
    query = {"$or": [{"fromLearner": learner}, {"toLearner": learner}], "createdAt": {"$gt": since}}
    rows = await db.shop_shares.find(query).sort("createdAt", -1).to_list(length=ACTIVITY_SHOWN)
    out = []
    for row in rows:
        outgoing = row["fromLearner"] == learner
        if not outgoing and row.get("cancelledAt"):
            continue  # a stopped offer simply went away for the buddy
        if outgoing:
            family = row.get("toFamily")
            if family is None:
                rel = await db.buddy_relationships.find_one({"_id": row["relationshipId"]}) or {}
                family = next((p["familyId"] for p in rel.get("participants") or [] if p["learnerId"] == row["toLearner"]), None)
            who = await _nickname(db, family, row["toLearner"])
        else:
            who = await _nickname(db, row.get("fromFamily"), row["fromLearner"])
        state = "taken" if row.get("usedAt") else "stopped" if row.get("cancelledAt") else "waiting"
        if state == "waiting" and await _owns(db, row, family if outgoing else None):
            state = "theyHave"  # the buddy got it another way: this share can never be taken
        out.append(
            {
                "id": row["_id"],
                "itemId": row["itemId"],
                "discount": row["discount"],
                "direction": "out" if outgoing else "in",
                "who": who,
                "state": state,
                "at": (row.get("usedAt") or row.get("cancelledAt") or row["createdAt"]).isoformat(),
            }
        )
    return out


async def _sharer(db: AsyncIOMotorDatabase, row: dict[str, Any]) -> dict[str, str | None]:
    """The sharer as their buddy may see them: only what they share on the leaderboard."""
    privacy = await leaderboard_privacy.get(db, row["fromFamily"], row["fromLearner"])
    if not (privacy and privacy.get("sharingEnabled") is True):
        return {"nickname": None, "avatarSeed": None}
    peer = await learners.by_id(db, row["fromLearner"], row["fromFamily"])
    return {"nickname": privacy.get("nickname"), "avatarSeed": (peer or {}).get("avatarSeed")}


async def offers_for(db: AsyncIOMotorDatabase, learner: str) -> list[dict[str, Any]]:
    if ((await shop.rules(db, "shop"))["shop"].get("share") or {}).get("enabled") is False:
        return []
    out = []
    async for row in db.shop_shares.find(open_query(toLearner=learner)).sort("createdAt", -1):
        if await relationship(db, row["relationshipId"], learner) is None:
            continue
        out.append({"id": row["_id"], "itemId": row["itemId"], "discount": row["discount"], "from": await _sharer(db, row)})
    return out


async def mine(db: AsyncIOMotorDatabase, learner: str) -> list[dict[str, Any]]:
    rows = db.shop_shares.find(open_query(fromLearner=learner)).sort("createdAt", -1)
    return [{"id": r["_id"], "itemId": r["itemId"], "discount": r["discount"], "relationshipId": r["relationshipId"]} async for r in rows]


async def cancel(db: AsyncIOMotorDatabase, learner: str, sid: str) -> bool:
    done = await db.shop_shares.update_one(
        {"_id": sid, "fromLearner": learner, "usedAt": None, "cancelledAt": None}, {"$set": {"cancelledAt": now()}}
    )
    return done.modified_count > 0
