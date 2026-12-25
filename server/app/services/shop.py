"""Buying in the coin shop: online, and decided here.

Coins are per-device grow-only records (``coin_ledger``): fine for earning
offline, but two offline phones could both spend the same coins. So a
purchase is the server's: it adds the child's coins up over every record,
checks the price and the rules from the deployment's shop rule, and writes
the spend into the learner's own server record ``<learner>:shop`` (kind
``coinDevice``), which no device may write. Phones pull it like any other
device's record, so the balance, "My things" and history agree everywhere.

Two purchases at once cannot both pass: the write only lands if the record
is still the one the balance was counted from.
"""

import math
import re
from datetime import UTC, datetime
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app.errors import AppError
from app.models.common import now
from app.repos import counters
from app.services.coin_ledger import HISTORY_KEPT, num
from app.services.dress_up import SLOTS, available, sale_allowed

SHOP_DEVICE = "shop"
KEPT_KINDS = {
    *("companion", "hat", "hair", "glasses", "bag", "top", "pants", "shoes"),
    *("frame", "banner", "avatar", "furniture", "house", "ride"),
}

#: Room furniture: one item per styled piece (value `shape:style`), priced by size.
#: The same list as the app's `FURNITURE_ITEMS`. Sold even from a catalogue the
#: owner saved before furniture existed (see `find_item`).
_FURNITURE_PRICE = {"bed": 400, "wardrobe": 300, "desk": 300, "mirror": 200, "shelf": 200, "plant": 150, "chest": 150}
FURNITURE_ITEMS: list[dict[str, Any]] = [
    {"id": f"room-{shape}-{style}", "kind": "furniture", "price": price, "value": f"{shape}:{style}"}
    for style in ("khmer", "space")
    for shape, price in _FURNITURE_PRICE.items()
]

#: Rooms of a child's house: (price, rooms that must stand first). The same list as the
#: app's `HOUSE_PARTS` (lib/houseParts.ts). The bedroom is free and always there.
HOUSE_PARTS: dict[str, tuple[int, tuple[str, ...]]] = {
    "living": (300, ()),
    "bath": (350, ("living",)),
    "study": (400, ("living",)),
    "guest": (500, ("study",)),
    "studio": (700, ("guest",)),
}
HOUSE_ITEMS: list[dict[str, Any]] = [
    {"id": f"house-{room}", "kind": "house", "price": price, "value": room} for room, (price, _) in HOUSE_PARTS.items()
]

#: Clothes that ship with the shop: (look, slot, style, colour, price). The same rows
#: as the app's `LOOKS` (lib/wearGoods.ts), sold from older catalogues too.
WEAR_GOODS = (
    ("royal", "hat", "crown", "#7c3aed", 180),
    ("royal", "glasses", "round", "#6d28d9", 60),
    ("royal", "top", "jacket", "#5b21b6", 110),
    ("royal", "pants", "classic", "#4c1d95", 60),
    ("royal", "shoes", "boots", "#6d28d9", 90),
    ("royal", "hair", "ponytail", "#2b1a16", 120),
    ("royal", "bag", "satchel", "#6d28d9", 90),
    ("party", "hat", "party", "#db2777", 120),
    ("party", "glasses", "star", "#be185d", 90),
    ("party", "top", "stripes", "#ec4899", 90),
    ("party", "pants", "shorts", "#0891b2", 50),
    ("party", "shoes", "sneakers", "#db2777", 70),
    ("party", "hair", "pigtails", "#db2777", 130),
    ("party", "bag", "backpack", "#ec4899", 100),
    ("sport", "hat", "cap", "#dc2626", 100),
    ("sport", "glasses", "square", "#1e293b", 60),
    ("sport", "top", "stripes", "#2563eb", 90),
    ("sport", "pants", "track", "#1d4ed8", 60),
    ("sport", "shoes", "hightops", "#dc2626", 100),
    ("sport", "hair", "spikes", "#1f1714", 110),
    ("sport", "bag", "backpack", "#1d4ed8", 100),
    ("cozy", "hat", "beanie", "#0f766e", 110),
    ("cozy", "glasses", "round", "#334155", 50),
    ("cozy", "top", "hoodie", "#0d9488", 120),
    ("cozy", "pants", "cargo", "#475569", 70),
    ("cozy", "shoes", "boots", "#115e59", 90),
    ("cozy", "hair", "bob", "#6b3e26", 110),
    ("cozy", "bag", "satchel", "#0f766e", 90),
    ("beach", "hat", "sunhat", "#0284c7", 110),
    ("beach", "glasses", "star", "#0369a1", 90),
    ("beach", "top", "stripes", "#0ea5e9", 90),
    ("beach", "pants", "shorts", "#e11d48", 50),
    ("beach", "shoes", "sandals", "#0369a1", 60),
    ("beach", "hair", "curls", "#8a4b2a", 130),
    ("beach", "bag", "backpack", "#0284c7", 100),
    ("garden", "hat", "bow", "#e11d48", 90),
    ("garden", "glasses", "square", "#059669", 60),
    ("garden", "top", "hoodie", "#f472b6", 120),
    ("garden", "pants", "shorts", "#059669", 50),
    ("garden", "shoes", "hightops", "#059669", 100),
    ("garden", "hair", "pigtails", "#1f1714", 120),
    ("garden", "bag", "satchel", "#059669", 90),
)
WEAR_ITEMS: list[dict[str, Any]] = [
    {"id": f"look-{look}-{kind}", "kind": kind, "style": style, "value": colour, "price": price}
    for look, kind, style, colour, price in WEAR_GOODS
]
#: What a child rides in Koda City: (id, colour, price). The same rows as the app's `RIDES` (lib/rideGoods.ts).
RIDE_GOODS = (
    ("scooter-violet", "#7c3aed", 500),
    ("scooter-sky", "#0284c7", 500),
    ("scooter-rose", "#e11d48", 500),
    ("scooter-emerald", "#059669", 500),
)
RIDE_ITEMS: list[dict[str, Any]] = [
    {"id": key, "kind": "ride", "value": colour, "price": price} for key, colour, price in RIDE_GOODS
]
#: Sold even when missing from a catalogue saved before they existed.
ALWAYS_SOLD = [*FURNITURE_ITEMS, *HOUSE_ITEMS, *WEAR_ITEMS, *RIDE_ITEMS]

#: The shop a deployment starts with: the same list as the app's `SHOP_DEFAULTS`.
SHIPPED_ITEMS: list[dict[str, Any]] = [
    {"id": "streak-freeze", "kind": "freeze", "price": 50, "value": ""},
    {"id": "frame-violet", "kind": "frame", "price": 250, "value": "violet"},
    {"id": "frame-sky", "kind": "frame", "price": 250, "value": "sky"},
    {"id": "frame-rose", "kind": "frame", "price": 250, "value": "rose"},
    {"id": "frame-emerald", "kind": "frame", "price": 250, "value": "emerald"},
    {"id": "frame-rainbow", "kind": "frame", "price": 400, "value": "rainbow"},
    {"id": "banner-fishing", "kind": "banner", "price": 300, "value": "fishing"},
    {"id": "banner-exploring", "kind": "banner", "price": 300, "value": "exploring"},
    {"id": "banner-stargazing", "kind": "banner", "price": 300, "value": "stargazing"},
    {"id": "cozy-hat", "kind": "hat", "price": 150, "value": "#2575cf", "style": "cap"},
    *ALWAYS_SOLD,
]


class Refused(AppError):
    """A purchase the rules do not allow; `code` is what the app shows."""

    def __init__(self, code: str, message: str):
        super().__init__(409, code, message)


def shop_key(learner: str) -> str:
    return f"{learner}:{SHOP_DEVICE}"


async def rules(db: AsyncIOMotorDatabase, *kinds: str) -> dict[str, dict[str, Any]]:
    """The named deployment rules, in one read; a missing or malformed rule is ``{}``."""
    found = {row["_id"]: row.get("value") async for row in db.defaults.find({"_id": {"$in": list(kinds)}})}
    return {kind: found[kind] if isinstance(found.get(kind), dict) else {} for kind in kinds}


async def _art_category(db: AsyncIOMotorDatabase, art_id: str) -> str | None:
    """The Image Studio category of a picture: a WebP first (it replaces an SVG of the same id)."""
    row = await db.art_images.find_one({"id": art_id}, {"category": 1})
    if row is None:
        row = await db.art_assets.find_one({"id": art_id, "deletedAt": None}, {"category": 1})
    return (row or {}).get("category")


async def find_item(db: AsyncIOMotorDatabase, item_id: str, learner: str = "") -> dict[str, Any]:
    """The item as the shop sells it now, with its price; a 404-style refusal if not for sale."""
    found = await rules(db, "shop", "coins", "streak")
    shop, coins = found["shop"], found["coins"]
    if shop.get("enabled") is False:
        raise Refused("shop_closed", "The shop is closed.")

    if item_id.startswith("art:"):
        art_id = item_id[4:]
        category = await _art_category(db, art_id)
        col = next((c for c in shop.get("collections") or [] if isinstance(c, dict) and c.get("category") == category), None)
        if not category or col is None or col.get("kind") not in ("avatar", "banner"):
            raise Refused("not_for_sale", "That is not in the shop.")
        own = ((col.get("pictures") or {}).get(art_id)) or {}
        if col.get("hidden") or own.get("hidden"):
            raise Refused("not_for_sale", "That is not in the shop right now.")
        price = num(own.get("price")) or num(col.get("price"))
        return {"id": item_id, "kind": col["kind"], "price": price}

    items = shop.get("items") if isinstance(shop.get("items"), list) else SHIPPED_ITEMS
    # Furniture and looks came after many owners saved their shop: a shipped piece missing from the saved list is still for sale.
    saved = {it.get("id") for it in items if isinstance(it, dict)}
    items = [*items, *(it for it in ALWAYS_SOLD if it["id"] not in saved)]
    item = next((it for it in items if isinstance(it, dict) and it.get("id") == item_id), None)
    if item is None or not available(shop, item):
        raise Refused("not_for_sale", "That is not in the shop.")
    kind = item.get("kind")
    if kind in SLOTS and not sale_allowed(shop, item, learner):
        raise Refused("not_for_sale", "That is not in the shop right now.")
    if item.get("access") == "free" and kind in SLOTS and item.get("price") == 0:
        return {"id": item_id, "kind": kind, "price": 0, "free": True}
    if kind == "freeze" and found["streak"].get("enabled") is False:
        # A streak freeze means nothing while streaks are switched off.
        raise Refused("not_for_sale", "That is not in the shop right now.")
    price = (num(coins.get("freezePrice")) or 50) if kind == "freeze" else num(item.get("price"))
    out = {"id": item_id, "kind": kind, "price": price}
    if kind == "companion":
        out["value"] = item.get("value")
    if kind == "house":
        # Upstairs needs the room below: checked against what the child owns, in `buy`.
        out["needs"] = [f"house-{room}" for room in HOUSE_PARTS.get(item_id.removeprefix("house-"), (0, ()))[1]]
    if kind == "freeze":
        out["hold"] = num(coins.get("freezeHold")) or 2
    return out


async def records(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> list[dict[str, Any]]:
    # An anchored prefix uses the (familyId, kind, key) index: only this child's records.
    query = {"familyId": family_id, "kind": "coinDevice", "key": {"$regex": f"^{re.escape(learner)}:"}, "deletedAt": None}
    return await db.docs.find(query, {"key": 1, "body": 1, "rev": 1}).to_list(length=None)


def balance_of(bodies: list[dict[str, Any]]) -> int:
    return max(0, sum(num(b.get("earned")) for b in bodies) - sum(num(b.get("spent")) for b in bodies))


def bought_of(bodies: list[dict[str, Any]], item_id: str) -> int:
    return sum(num((b.get("items") or {}).get(item_id)) for b in bodies)


def owns(bodies: list[dict[str, Any]], item_id: str) -> bool:
    """Whether the child has the item at all: bought, taken through a share, or a buddy's gift."""
    return bought_of(bodies, item_id) > 0 or paid_for(bodies, item_id)


def paid_for(bodies: list[dict[str, Any]], item_id: str) -> bool:
    """Whether the child spent coins on this item (a gift from a buddy is not paid for).

    ``bought`` (item -> paid buys, on the server's record) is the lasting answer:
    history is trimmed. Purchases from before it existed are found in history.
    """
    for b in bodies:
        if num((b.get("bought") or {}).get(item_id)) > 0:
            return True
        for e in b.get("history") or []:
            coins = e.get("coins") if isinstance(e, dict) else None
            if e.get("why") == "shop" and e.get("ref") == item_id and isinstance(coins, (int, float)) and coins < 0:
                return True
    return False


def used_freezes(bodies: list[dict[str, Any]]) -> int:
    keys: set[str] = set()
    for b in bodies:
        keys.update(k for k in (b.get("used") or {}) if k.startswith("freeze:"))
    return len(keys)


def share_price(price: int, discount: int) -> int:
    """What a buddy pays for a shared picture: rounded down, never below 0."""
    return max(0, price * (100 - discount) // 100)


async def _share_for(db: AsyncIOMotorDatabase, share_id: str, learner: str, item_id: str) -> dict[str, Any]:
    """The open share this buy uses, or a refusal: used, cancelled, expired, or no longer buddies."""
    from app.services import shop_shares  # shop_shares builds on this module

    if ((await rules(db, "shop"))["shop"].get("share") or {}).get("enabled") is False:
        raise Refused("sharing_off", "Sharing with buddies is turned off.")
    row = await db.shop_shares.find_one(shop_shares.open_query(_id=share_id, toLearner=learner, itemId=item_id))
    if row is None:
        raise Refused("offer_gone", "That offer is no longer there.")
    if await shop_shares.relationship(db, row["relationshipId"], learner) is None:
        raise Refused("not_buddies", "You are not buddies any more.")
    return row


async def buy(
    db: AsyncIOMotorDatabase, family_id: str, learner: str, item_id: str,
    share_id: str | None = None, expected_price: int | None = None,
) -> dict[str, Any]:
    """Spend for one item, or raise ``Refused``. Returns the learner's server record (key, rev, body).

    With ``share_id`` the price is a buddy's discount off today's price; at 100 % it
    is a gift: recorded as owned, 0 coins, and not "paid for" (it cannot be shared on).
    """
    item = await find_item(db, item_id, learner)
    if not share_id and expected_price is not None and expected_price != item["price"]:
        raise Refused("price_changed", "The price changed. Review it before buying.")
    if item.get("free") and not share_id:
        return await grant(db, family_id, learner, item)
    if item["kind"] in SLOTS:
        profile = await db.learners.find_one({"_id": learner, "familyId": family_id}, {"starter": 1})
        starter = (profile or {}).get("starter")
        if (not starter and item["kind"] == "companion") or any(
            it["id"] == item_id or (item["kind"] == it["kind"] == "companion" and item["value"] == it["value"])
            for it in (starter or {}).get("items", [])
        ):
            raise Refused("owned", "Already yours.")
    if item["price"] <= 0:
        raise Refused("free", "That is not for sale.")
    share = await _share_for(db, share_id, learner, item_id) if share_id else None
    price = share_price(item["price"], share["discount"]) if share else item["price"]
    why = "gift" if share and price == 0 else "shop"
    item = {**item, "price": price}
    found_shop = (await rules(db, "shop"))["shop"]
    pictures = await gift_pictures(db, found_shop)
    for _ in range(4):
        rows = await records(db, family_id, learner)
        bodies = [r.get("body") or {} for r in rows]
        mine = next((r for r in rows if r.get("key") == shop_key(learner)), None)
        if item["kind"] in KEPT_KINDS and bought_of(bodies, item_id) > 0:
            raise Refused("owned", "Already yours.")
        if any(not owns(bodies, need) for need in item.get("needs", ())):
            raise Refused("room_first", "Build the room below first.")
        if item["kind"] == "freeze" and bought_of(bodies, item_id) - used_freezes(bodies) >= item["hold"]:
            raise Refused("full", "You already hold as many as you can.")
        if balance_of(bodies) < item["price"]:
            raise Refused("short", "Not enough coins yet.")

        body = dict((mine or {}).get("body") or {})
        body["earned"] = num(body.get("earned"))
        body["spent"] = num(body.get("spent")) + item["price"]
        items = dict(body.get("items") or {})
        items[item_id] = num(items.get(item_id)) + 1
        body["items"] = items
        if why == "shop":
            bought = dict(body.get("bought") or {})
            bought[item_id] = num(bought.get(item_id)) + 1
            body["bought"] = bought
        at = _stamp()
        entries = [{"at": at, "coins": -item["price"], "why": why, "ref": item_id}]
        gifts = gifts_due(found_shop, pictures, [*others(rows, learner), body])
        entries += _pay_gifts(body, gifts, at)
        body["history"] = [*(body.get("history") or []), *entries][-HISTORY_KEPT:]

        rev = await _save(db, family_id, learner, mine, body)
        if rev is None:
            continue
        if share:
            await db.shop_shares.update_one({"_id": share["_id"], "usedAt": None}, {"$set": {"usedAt": now()}})
        return {"key": shop_key(learner), "rev": rev, "body": body, "item": item, "gifts": gifts}
    raise AppError(503, "busy", "The shop is busy. Try again.")


def _stamp() -> str:
    return datetime.now(UTC).isoformat().replace("+00:00", "Z")


def others(rows: list[dict[str, Any]], learner: str) -> list[dict[str, Any]]:
    """Bodies of the child's records other than the server's own ``:shop`` one."""
    return [r.get("body") or {} for r in rows if r.get("key") != shop_key(learner)]


def _pay_gifts(body: dict[str, Any], gifts: list[dict[str, Any]], at: str) -> list[dict[str, Any]]:
    """Add each gift's coins to the server record; returns their history entries."""
    if not gifts:
        return []
    paid = dict(body.get("gifts") or {})
    for g in gifts:
        paid[g["collection"]] = at
        body["earned"] = num(body.get("earned")) + g["coins"]
    body["gifts"] = paid
    return [{"at": at, "coins": g["coins"], "why": "collectionGift", "ref": g["collection"]} for g in gifts]


async def _save(db: AsyncIOMotorDatabase, family_id: str, learner: str, mine: dict[str, Any] | None, body: dict[str, Any]) -> int | None:
    """Write the server record if it is still the one we counted from: the new rev, or None to count again."""
    for field in ("days", "paid", "used", "equipped"):
        body.setdefault(field, {})
    rev = (mine or {}).get("rev", 0)
    fields = {
        "familyId": family_id,
        "kind": "coinDevice",
        "key": shop_key(learner),
        "learnerId": learner,
        "body": body,
        "rev": rev + 1,
        "serverSeq": await counters.next_seq(db, family_id),
        "updatedAt": now(),
        "updatedBy": "server",
        "deletedAt": None,
    }
    if mine is None:
        try:
            await db.docs.insert_one(fields)
        except DuplicateKeyError:  # another purchase created it first: count again
            return None
    else:
        done = await db.docs.update_one({"_id": mine["_id"], "rev": rev}, {"$set": fields})
        if done.modified_count == 0:
            return None
    return rev + 1


async def collection_pictures(db: AsyncIOMotorDatabase, col: dict[str, Any]) -> list[str]:
    """The art ids a collection sells now: its Image Studio category, minus hidden pictures."""
    category = col.get("category")
    if not category:
        return []
    ids = {r["id"] async for r in db.art_images.find({"category": category}, {"id": 1})}
    ids |= {r["id"] async for r in db.art_assets.find({"category": category, "deletedAt": None}, {"id": 1})}
    own = col.get("pictures") or {}
    return sorted(i for i in ids if not ((own.get(i) or {}).get("hidden")))


async def gift_pictures(db: AsyncIOMotorDatabase, shop_rule: dict[str, Any]) -> dict[str, list[str]]:
    """Pictures of every collection that has a gift, by collection id."""
    out = {}
    for col in shop_rule.get("collections") or []:
        if isinstance(col, dict) and num((col.get("gift") or {}).get("coins")) > 0 and not col.get("hidden"):
            out[str(col.get("id"))] = await collection_pictures(db, col)
    return out


def gift_percent(col: dict[str, Any]) -> int:
    """The share of a set a child must own for its gift: 50-100, 100 when unset."""
    raw = num((col.get("gift") or {}).get("percent"))
    return 100 if raw <= 0 else max(50, min(100, int(raw)))


def gift_needs(col: dict[str, Any], size: int) -> int:
    """Pictures needed for the gift, rounded up so 70 % of 8 is 6; never fewer than one."""
    return max(1, math.ceil(size * gift_percent(col) / 100))


def gifts_due(shop_rule: dict[str, Any], pictures: dict[str, list[str]], bodies: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Collections where the child owns enough pictures, and whose gift is not yet paid.

    Enough = the owner's ``gift.percent`` of the set (50-100, default 100),
    rounded up to whole pictures: 70 % of 8 is 6 (owner, 2026-12-10). One gift
    per set, paid when the child first reaches it.

    Owned counts a buddy's free gift too (owner, 2026-12-10): a gifted picture
    cannot be bought, so otherwise it would block the set's gift for good. A
    sharer can only share what they paid for, so a gift is never passed on.
    """
    paid = {k for b in bodies for k in (b.get("gifts") or {})}
    due = []
    for col in shop_rule.get("collections") or []:
        if not isinstance(col, dict) or col.get("hidden"):
            continue
        cid = str(col.get("id"))
        coins = min(1000, num((col.get("gift") or {}).get("coins")))
        pics = pictures.get(cid) or []
        if coins <= 0 or not pics or cid in paid:
            continue
        have = sum(1 for p in pics if owns(bodies, f"art:{p}"))
        if have >= gift_needs(col, len(pics)):
            due.append({"collection": cid, "coins": coins})
    return due


async def claim_gifts(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> dict[str, Any]:
    """Pay gifts for sets finished without a buy finishing them (e.g. the owner added the gift later)."""
    shop_rule = (await rules(db, "shop"))["shop"]
    pictures = await gift_pictures(db, shop_rule)
    for _ in range(4):
        rows = await records(db, family_id, learner)
        mine = next((r for r in rows if r.get("key") == shop_key(learner)), None)
        body = dict((mine or {}).get("body") or {})
        gifts = gifts_due(shop_rule, pictures, [*others(rows, learner), body])
        if not gifts:
            return {"key": shop_key(learner), "rev": (mine or {}).get("rev", 0), "body": body, "gifts": []}
        body["earned"] = num(body.get("earned"))
        body["spent"] = num(body.get("spent"))
        entries = _pay_gifts(body, gifts, _stamp())
        body["history"] = [*(body.get("history") or []), *entries][-HISTORY_KEPT:]
        rev = await _save(db, family_id, learner, mine, body)
        if rev is not None:
            return {"key": shop_key(learner), "rev": rev, "body": body, "gifts": gifts}
    raise AppError(503, "busy", "The shop is busy. Try again.")


async def grant(db, family_id: str, learner: str, item: dict[str, Any] | None = None) -> dict[str, Any]:
    """Initialize once, or claim a free piece. Never create a purchase or a debit."""
    profile = await db.learners.find_one({"_id": learner, "familyId": family_id}, {"starter": 1})
    if not profile:
        raise Refused("missing", "Unknown learner.")
    starter = profile.get("starter") or {"version": 0, "items": [], "legacy": True}
    key = shop_key(learner)
    for _ in range(4):
        rows = await records(db, family_id, learner)
        mine = next((r for r in rows if r["key"] == key), None)
        body = dict((mine or {}).get("body") or {})
        if item is None and mine and "starter" in body:
            return {"key": key, "rev": mine["rev"], "body": body}
        body["starter"] = starter
        items = dict(body.get("items") or {})
        for piece in starter["items"]:
            items.setdefault(piece["id"], 1)
        if item:
            items.setdefault(item["id"], 1)
        body["items"] = items
        body.setdefault("spent", 0)
        body.setdefault("earned", 0)
        if mine and mine["body"] == body:
            rev = mine["rev"]
        else:
            rev = await _save(db, family_id, learner, mine, body)
        if rev is not None:
            return {"key": key, "rev": rev, "body": body, "item": item, "gifts": []}
    raise Refused("busy", "Try again.")
