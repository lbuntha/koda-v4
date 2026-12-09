"""Parent rewards: real rewards a child saves coins for, given by a grown-up.

Koda's admin sets the list (deployment rule ``shop.rewards``); every family has
them on. A parent may hide one, change its price or add up to five of their own,
per child (``reward_settings``). A child asks: the coins are held at once by
spending them on the child's server ``:shop`` record. A parent gives (the coins
stay spent) or says not now; a child may cancel; after seven days the ask is
returned. A return adds the coins back as ``earned``, so every counter only grows.

Online only, like buying: the server is the one place the coins are counted.
"""

import secrets
from datetime import timedelta
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app.errors import AppError
from app.models.common import now
from app.plan_defaults import FREE_PLAN
from app.repos import learners, memberships
from app.services import entitlements, push, shop
from app.services.coin_ledger import HISTORY_KEPT, num

KIND = "family.reward_ask"
REMIND_AFTER = timedelta(hours=24)
RETURN_AFTER = timedelta(days=7)
SHOWN_FOR = timedelta(days=7)
MAX_OWN = 5

#: The rewards a deployment starts with: the same list as the app's `SHOP_DEFAULTS.rewards`.
SHIPPED: list[dict[str, Any]] = [
    {"id": "cartoon", "name": {"en": "30 min cartoon", "km": "មើលតុក្កតា ៣០ នាទី"}, "price": 200},
    {"id": "story", "name": {"en": "Bedtime story", "km": "និទានរឿងមុនគេង"}, "price": 150},
    {"id": "movie", "name": {"en": "Pick a movie", "km": "រើសរឿងមើលម្តង"}, "price": 400},
    {"id": "icecream", "name": {"en": "Ice cream", "km": "ការ៉េម"}, "price": 500},
]


def _rule(shop_rule: dict[str, Any]) -> dict[str, Any]:
    raw = shop_rule.get("rewards") if isinstance(shop_rule.get("rewards"), dict) else {}
    listed = raw.get("list") if isinstance(raw.get("list"), list) else SHIPPED
    clean = [r for r in listed if isinstance(r, dict) and isinstance(r.get("id"), str) and num(r.get("price")) > 0]
    return {"free": raw.get("free") is not False, "paid": raw.get("paid") is not False, "list": clean}


async def _on_for(db: AsyncIOMotorDatabase, family_id: str) -> bool:
    rule = _rule((await shop.rules(db, "shop"))["shop"])
    plan, _ = await entitlements.effective_plan(db, family_id)
    return rule["paid"] if plan.get("id", FREE_PLAN) != FREE_PLAN else rule["free"]


async def settings_of(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> dict[str, Any]:
    row = await db.reward_settings.find_one({"familyId": family_id, "learnerId": learner}) or {}
    return {
        "off": bool(row.get("off")),
        "hidden": list(row.get("hidden") or []),
        "prices": dict(row.get("prices") or {}),
        "own": list(row.get("own") or []),
    }


async def rewards_for(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> list[dict[str, Any]]:
    """What this child may ask for: Koda's (not hidden, parent's price if set) then the parent's own."""
    rule = _rule((await shop.rules(db, "shop"))["shop"])
    mine = await settings_of(db, family_id, learner)
    out: list[dict[str, Any]] = []
    for r in rule["list"]:
        if r["id"] in mine["hidden"]:
            continue
        price = num(mine["prices"].get(r["id"])) or num(r["price"])
        out.append({"id": r["id"], "name": r.get("name") or {}, "price": price, "own": False, "koda": num(r["price"])})
    for r in mine["own"]:
        out.append({"id": r["id"], "name": r["name"], "price": num(r["price"]), "own": True})
    return out


def _ask_out(row: dict[str, Any]) -> dict[str, Any]:
    stamp = lambda v: v.isoformat() if v else None  # noqa: E731
    return {
        "id": row["_id"],
        "rewardId": row["rewardId"],
        "name": row["name"],
        "price": row["price"],
        "status": row["status"],
        "askedAt": stamp(row.get("askedAt")),
        "answeredAt": stamp(row.get("answeredAt")),
    }


async def view(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> dict[str, Any]:
    enabled = await _on_for(db, family_id) and not (await settings_of(db, family_id, learner))["off"]
    since = now() - SHOWN_FOR
    rows = db.reward_asks.find({"learnerId": learner, "$or": [{"status": "waiting"}, {"answeredAt": {"$gt": since}}]}).sort("askedAt", -1)
    return {
        "enabled": enabled,
        "rewards": await rewards_for(db, family_id, learner) if enabled else [],
        "asks": [_ask_out(r) async for r in rows],
    }


async def _move(
    db: AsyncIOMotorDatabase, family_id: str, learner: str, *, spent: int = 0, earned: int = 0, entry: dict[str, Any], need: int = 0
) -> dict[str, Any]:
    """Spend or pay back on the child's server record with compare-and-set. Raises ``short``."""
    for _ in range(4):
        rows = await shop.records(db, family_id, learner)
        bodies = [r.get("body") or {} for r in rows]
        if need and shop.balance_of(bodies) < need:
            raise shop.Refused("short", "Not enough coins yet.")
        mine = next((r for r in rows if r.get("key") == shop.shop_key(learner)), None)
        body = dict((mine or {}).get("body") or {})
        body["earned"] = num(body.get("earned")) + earned
        body["spent"] = num(body.get("spent")) + spent
        body["history"] = [*(body.get("history") or []), {"at": shop._stamp(), **entry}][-HISTORY_KEPT:]
        rev = await shop._save(db, family_id, learner, mine, body)
        if rev is not None:
            return {"key": shop.shop_key(learner), "rev": rev, "body": body}
    raise AppError(503, "busy", "The shop is busy. Try again.")


async def _tell_parents(db: AsyncIOMotorDatabase, family_id: str, learner: str, row: dict[str, Any]) -> None:
    child = await learners.by_id(db, learner, family_id)
    name = row["name"] if isinstance(row["name"], str) else (row["name"].get("en") or "")
    values = {"learner": (child or {}).get("displayName") or "Your child", "reward": name, "coins": row["price"]}
    title, text = await push.wording(db, KIND, values, family_id=family_id)
    await push.send(
        db,
        to=push.Recipient(family_id=family_id),
        kind=KIND,
        title=title,
        body=text,
        path=f"/children/{learner}",
        tag=f"reward:{row['_id']}",
    )


async def ask(db: AsyncIOMotorDatabase, family_id: str, learner: str, reward_id: str) -> dict[str, Any]:
    if not await _on_for(db, family_id):
        raise shop.Refused("rewards_off", "Rewards are turned off.")
    if (await settings_of(db, family_id, learner))["off"]:
        raise shop.Refused("child_off", "Rewards are turned off for you.")
    if not await memberships.for_family(db, family_id):
        raise shop.Refused("no_parent", "Rewards need a parent account.")
    reward = next((r for r in await rewards_for(db, family_id, learner) if r["id"] == reward_id), None)
    if reward is None:
        raise shop.Refused("no_reward", "That reward is not there.")
    if await db.reward_asks.find_one({"learnerId": learner, "rewardId": reward_id, "status": "waiting"}):
        raise shop.Refused("waiting", "You already asked for this.")
    row = {
        "_id": "rwa_" + secrets.token_hex(10),
        "familyId": family_id,
        "learnerId": learner,
        "rewardId": reward_id,
        "name": reward["name"],
        "price": reward["price"],
        "status": "waiting",
        "askedAt": now(),
        "answeredAt": None,
        "remindedAt": None,
    }
    try:
        await db.reward_asks.insert_one(row)
    except DuplicateKeyError:
        raise shop.Refused("waiting", "You already asked for this.") from None
    try:
        record = await _move(
            db,
            family_id,
            learner,
            spent=reward["price"],
            need=reward["price"],
            entry={"coins": -reward["price"], "why": "rewardAsk", "ref": reward_id},
        )
    except Exception:
        await db.reward_asks.delete_one({"_id": row["_id"]})
        raise
    await _tell_parents(db, family_id, learner, row)
    return {**record, "ask": _ask_out(row)}


async def settle(db: AsyncIOMotorDatabase, family_id: str, learner: str, ask_id: str, status: str, by: str) -> dict[str, Any] | None:
    """Move a waiting ask to ``given`` or ``returned``, once. None when it was not waiting."""
    row = await db.reward_asks.find_one_and_update(
        {"_id": ask_id, "familyId": family_id, "learnerId": learner, "status": "waiting"},
        {"$set": {"status": status, "answeredAt": now(), "answeredBy": by}},
        return_document=True,
    )
    if row is None:
        return None
    out: dict[str, Any] = {"ask": _ask_out(row)}
    if status == "returned":
        out.update(
            await _move(
                db, family_id, learner, earned=row["price"], entry={"coins": row["price"], "why": "rewardBack", "ref": row["rewardId"]}
            )
        )
    return out


async def return_all(db: AsyncIOMotorDatabase, family_id: str, learner: str, by: str) -> None:
    async for row in db.reward_asks.find({"familyId": family_id, "learnerId": learner, "status": "waiting"}, {"_id": 1}):
        await settle(db, family_id, learner, row["_id"], "returned", by)


async def save_settings(db: AsyncIOMotorDatabase, family_id: str, learner: str, change: dict[str, Any]) -> dict[str, Any]:
    await db.reward_settings.update_one(
        {"familyId": family_id, "learnerId": learner},
        {"$set": {**change, "updatedAt": now()}},
        upsert=True,
    )
    if change.get("off"):
        await return_all(db, family_id, learner, "parent")
    return await settings_of(db, family_id, learner)


async def week_of(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> dict[str, int]:
    """Coins earned in the last 7 days (from the day counters) and rewards given."""
    since = now() - timedelta(days=7)
    days = {(since + timedelta(days=i + 1)).date().isoformat() for i in range(7)}
    earned = 0
    for r in await shop.records(db, family_id, learner):
        for day, coins in ((r.get("body") or {}).get("days") or {}).items():
            if day in days:
                earned += num(coins)
    given = await db.reward_asks.count_documents({"learnerId": learner, "status": "given", "answeredAt": {"$gt": since}})
    return {"earned": earned, "given": given}


async def sweep(db: AsyncIOMotorDatabase, at: Any = None) -> dict[str, int]:
    """Hourly: remind parents once after a day; return the coins after a week."""
    moment = at or now()
    returned = 0
    async for row in db.reward_asks.find({"status": "waiting", "askedAt": {"$lte": moment - RETURN_AFTER}}):
        if await settle(db, row["familyId"], row["learnerId"], row["_id"], "returned", "timeout"):
            returned += 1
    reminded = 0
    query = {"status": "waiting", "remindedAt": None, "askedAt": {"$lte": moment - REMIND_AFTER}}
    async for row in db.reward_asks.find(query):
        done = await db.reward_asks.update_one({"_id": row["_id"], "remindedAt": None}, {"$set": {"remindedAt": moment}})
        if done.modified_count:
            await _tell_parents(db, row["familyId"], row["learnerId"], row)
            reminded += 1
    return {"reminded": reminded, "returned": returned}
