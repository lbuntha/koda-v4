"""Coins as per-device grow-only records.

Each device keeps one record per learner (``coinDevice``, key
``<learner>:<device>``, body ``{earned, spent, days, paid, history}``) and only
that device writes it. Two copies of one record join by taking the larger of
each figure, so a resend or a crossed upload can never lose or double coins. A
child's balance is Σ earned − Σ spent over their devices; the client adds it up.

The server cannot recompute what a round was worth, so it bounds what a write
may claim instead: no day's capped coins above the deployment's daily cap, and
``earned`` may only rise by what the days rose plus ``BONUS_ROOM`` per write —
room for the welcome gift and the prizes, not for a made-up fortune.
"""

from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

DAYS_KEPT = 35
HISTORY_KEPT = 30
USES_KEPT = 400
FOREVER = "*"
DEFAULT_DAILY_CAP = 120
#: Most a single write may add outside the capped days (welcome gift, prizes).
BONUS_ROOM = 2000


def num(value: Any) -> int:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return 0
    return max(0, int(value))


def _days(body: dict[str, Any]) -> dict[str, int]:
    raw = body.get("days")
    if not isinstance(raw, dict):
        return {}
    return {str(d): num(v) for d, v in raw.items() if isinstance(d, str) and len(d) == 10}


def _paid(body: dict[str, Any]) -> dict[str, str]:
    raw = body.get("paid")
    if not isinstance(raw, dict):
        return {}
    return {str(k): v for k, v in raw.items() if isinstance(v, str)}


def _history(body: dict[str, Any]) -> list[dict[str, Any]]:
    raw = body.get("history")
    if not isinstance(raw, list):
        return []
    return [e for e in raw if isinstance(e, dict) and isinstance(e.get("at"), str)][-200:]


def _items(body: dict[str, Any]) -> dict[str, int]:
    raw = body.get("items")
    if not isinstance(raw, dict):
        return {}
    return {str(k): round(v) for k, v in raw.items() if not isinstance(v, bool) and isinstance(v, (int, float)) and round(v) > 0}


def _used(body: dict[str, Any]) -> dict[str, str]:
    raw = body.get("used")
    if not isinstance(raw, dict):
        return {}
    return {str(k): v for k, v in raw.items() if isinstance(v, str)}


def _equipped(body: dict[str, Any]) -> dict[str, dict[str, str]]:
    raw = body.get("equipped")
    if not isinstance(raw, dict):
        return {}
    return {
        str(k): {"id": v["id"], "at": v["at"]}
        for k, v in raw.items()
        if isinstance(v, dict) and isinstance(v.get("id"), str) and isinstance(v.get("at"), str)
    }


def learner_of(key: str) -> str:
    """The learner a record belongs to: ``<learner>:<device>`` → learner."""
    return key.rsplit(":", 1)[0] if ":" in key else key


async def daily_cap(db: AsyncIOMotorDatabase) -> int:
    row = await db.defaults.find_one({"_id": "coins"})
    cap = num(((row or {}).get("value") or {}).get("dailyCap"))
    return min(cap, 2000) if cap else DEFAULT_DAILY_CAP


def merge_counter(existing: dict[str, Any], incoming: dict[str, Any], cap: int) -> dict[str, Any]:
    """Join two copies of one device's record, bounding what ``incoming`` claims."""
    old_days = _days(existing)
    days = dict(old_days)
    for day, coins in _days(incoming).items():
        days[day] = max(days.get(day, 0), min(coins, cap))
    rose = sum(days[d] - old_days.get(d, 0) for d in days)

    old_earned = num(existing.get("earned"))
    earned = max(old_earned, min(num(incoming.get("earned")), old_earned + rose + BONUS_ROOM))
    spent = max(num(existing.get("spent")), num(incoming.get("spent")))

    keep = sorted(days)[-DAYS_KEPT:]
    oldest = keep[0] if keep else ""
    paid = {**_paid(existing), **_paid(incoming)}
    paid = {k: v for k, v in paid.items() if v == FOREVER or v >= oldest}

    newer = (
        incoming
        if num(incoming.get("earned")) + num(incoming.get("spent")) >= num(existing.get("earned")) + num(existing.get("spent"))
        else existing
    )
    history = sorted(_history(newer), key=lambda e: e["at"], reverse=True)[:HISTORY_KEPT]

    # What was bought only grows, uses only join, and the newest choice is worn.
    items = _items(existing)
    for key, count in _items(incoming).items():
        items[key] = max(items.get(key, 0), count)
    used = {**_used(existing), **_used(incoming)}
    used = dict(sorted(used.items(), key=lambda kv: kv[1], reverse=True)[:USES_KEPT])
    equipped = _equipped(existing)
    for kind, worn in _equipped(incoming).items():
        if kind not in equipped or worn["at"] > equipped[kind]["at"]:
            equipped[kind] = worn

    return {
        "earned": earned,
        "spent": spent,
        "days": {d: days[d] for d in keep},
        "paid": paid,
        "history": history,
        "items": items,
        "used": used,
        "equipped": equipped,
    }
