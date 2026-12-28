"""Give back the coins children paid for Shop pictures (owner, 2026-12-26).

Picture sets and Home banners left the Shop: coins are for Koda's world now. Every
coin a child paid for one comes back, once, as ``earned`` in the learner's own
``<learner>:shop`` record, with a history row the app turns into a short message.

What a picture cost is looked up in this order: what the child paid (their coin
history, which only keeps recent rows), the price the owner set for it, and last
what the set first sold for. A buddy's free gift cost nothing, so nothing comes back
for one the history still shows; when nothing says how a picture came, it counts as paid.
"""

from collections import defaultdict
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.services import shop
from app.services.coin_ledger import FOREVER, HISTORY_KEPT, num

#: Once-only key in the child's shop record.
PAID_KEY = "pictureRefund"
#: History row; the app names it and shows the message.
WHY = "pictureRefund"
#: Pictures of an Image Studio category (`art:`), shipped banners, and the owner's own single pictures.
PICTURE_IDS = ("art:", "banner-", "avatar-")
#: What a picture first sold for, when nothing else says.
FIRST_PRICE = 150


def is_picture(item_id: str) -> bool:
    return item_id.startswith(PICTURE_IDS)


async def _set_prices(db: AsyncIOMotorDatabase) -> dict[str, int]:
    """Each picture's price as the owner last had it, from the shop rule saved before."""
    rule = (await shop.rules(db, "shop"))["shop"]
    # Historical prices only. These items have no live shop configuration.
    prices = dict.fromkeys(("banner-fishing", "banner-exploring", "banner-stargazing"), 300)
    prices |= {it["id"]: num(it.get("price")) for it in rule.get("items") or [] if isinstance(it, dict) and it.get("id")}
    for col in rule.get("collections") or []:
        if not isinstance(col, dict) or not col.get("category"):
            continue
        own = col.get("pictures") or {}
        for table in (db.art_assets, db.art_images):
            async for row in table.find({"category": col["category"]}, {"id": 1}):
                prices[f"art:{row['id']}"] = num((own.get(row["id"]) or {}).get("price")) or num(col.get("price"))
    return prices


def owed(bodies: list[dict[str, Any]], prices: dict[str, int]) -> int:
    """The coins this child paid for pictures: never more than everything they ever spent."""
    paid: dict[str, int] = {}
    for body in bodies:
        for row in body.get("history") or []:
            ref, coins = row.get("ref"), row.get("coins")
            if row.get("why") in ("shop", "gift") and isinstance(ref, str) and is_picture(ref) and isinstance(coins, (int, float)):
                paid[ref] = max(paid.get(ref, 0), int(-coins))
    for body in bodies:
        for ref in body.get("items") or {}:
            if is_picture(ref):
                paid.setdefault(ref, prices.get(ref) or FIRST_PRICE)
    return min(sum(paid.values()), sum(num(b.get("spent")) for b in bodies))


async def _refund(db: AsyncIOMotorDatabase, family_id: str, learner: str, prices: dict[str, int]) -> int:
    for _ in range(4):
        rows = await shop.records(db, family_id, learner)
        bodies = [r.get("body") or {} for r in rows]
        if any(PAID_KEY in (b.get("paid") or {}) for b in bodies):
            return 0
        coins = owed(bodies, prices)
        if coins <= 0:
            return 0
        mine = next((r for r in rows if r.get("key") == shop.shop_key(learner)), None)
        body = dict((mine or {}).get("body") or {})
        body["earned"] = num(body.get("earned")) + coins
        body["spent"] = num(body.get("spent"))
        body["paid"] = {**(body.get("paid") or {}), PAID_KEY: FOREVER}
        row = {"at": shop.stamp(), "coins": coins, "why": WHY}
        body["history"] = [*(body.get("history") or []), row][-HISTORY_KEPT:]
        if await shop.save(db, family_id, learner, mine, body) is not None:
            return coins
    raise RuntimeError(f"could not refund {learner}: their coins kept changing")


async def refund_all(db: AsyncIOMotorDatabase) -> tuple[int, int]:
    """Refund every child who still has to be: (children, coins). Safe to run again."""
    owners: dict[tuple[str, str], bool] = defaultdict(bool)
    async for row in db.docs.find({"kind": "coinDevice", "deletedAt": None}, {"familyId": 1, "key": 1, "body.items": 1, "body.paid": 1}):
        who = (row["familyId"], str(row["key"]).rsplit(":", 1)[0])
        body = row.get("body") or {}
        if PAID_KEY in (body.get("paid") or {}):
            continue
        owners[who] |= any(is_picture(i) for i in body.get("items") or {})
    prices = await _set_prices(db) if any(owners.values()) else {}
    amounts = [await _refund(db, family, learner, prices) for (family, learner), has in owners.items() if has]
    return sum(1 for a in amounts if a), sum(amounts)
