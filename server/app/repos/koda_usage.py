"""How much Koda each child used on each day: one document per child per day.

`_id` is `"<key>:<localDay>"`. The key is the child's learner id, or
`family:<id>` / `user:<id>` for a session with no child behind it, so a parent
asking on their own account is counted once for the family rather than not at
all.
"""

from datetime import UTC, datetime, timedelta
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

#: The widest offset any timezone has, either way.
MAX_TZ_MINUTES = 14 * 60


def local_day(tz_offset_minutes: int, at: datetime | None = None) -> str:
    """The child's calendar day, from the offset their device reports (clamped)."""
    offset = max(-MAX_TZ_MINUTES, min(MAX_TZ_MINUTES, tz_offset_minutes))
    return ((at or datetime.now(UTC)) + timedelta(minutes=offset)).date().isoformat()


def is_recent_day(day: str, at: datetime | None = None) -> bool:
    """Whether `day` could be somebody's today, or the day a call still running began."""
    try:
        parsed = datetime.strptime(day, "%Y-%m-%d").date()
    except ValueError:
        return False
    today = (at or datetime.now(UTC)).date()
    return abs((parsed - today).days) <= 2


def _id(key: str, day: str) -> str:
    return f"{key}:{day}"


def _on_insert(key: str, day: str, family_id: str | None, plan_id: str) -> dict[str, Any]:
    return {"key": key, "localDay": day, "familyId": family_id, "planId": plan_id}


async def day_row(db: AsyncIOMotorDatabase, key: str, day: str) -> dict[str, Any]:
    return await db.koda_usage.find_one({"_id": _id(key, day)}) or {}


async def claim_writing(
    db: AsyncIOMotorDatabase,
    key: str,
    day: str,
    *,
    limit: int | None,
    family_id: str | None,
    plan_id: str,
) -> int | None:
    """Count one question if the day still has room. Returns the new count, or
    `None` when the limit is already reached.

    One atomic update guarded by `writingCount < limit`: a full day fails the
    filter, the upsert then collides with the existing `_id`, and that collision
    is the refusal. Two devices racing for the last question cannot both win.
    """
    guard: dict[str, Any] = {"_id": _id(key, day)}
    if limit is not None:
        guard["writingCount"] = {"$lt": limit}
    update = {
        "$inc": {"writingCount": 1},
        "$setOnInsert": _on_insert(key, day, family_id, plan_id),
    }
    # Twice at most: two first questions of the day can collide on insert even
    # with room to spare, and the second attempt then finds the row.
    for _ in range(2):
        try:
            row = await db.koda_usage.find_one_and_update(
                guard, update, upsert=True, return_document=ReturnDocument.AFTER
            )
            return int(row["writingCount"])
        except DuplicateKeyError:
            continue
    return None


async def add_talk(
    db: AsyncIOMotorDatabase,
    key: str,
    day: str,
    *,
    seconds: int,
    tokens_in: int,
    tokens_out: int,
    family_id: str | None,
    plan_id: str,
) -> dict[str, Any]:
    return await db.koda_usage.find_one_and_update(
        {"_id": _id(key, day)},
        {
            "$inc": {"talkSeconds": seconds, "talkTokensIn": tokens_in, "talkTokensOut": tokens_out},
            "$setOnInsert": _on_insert(key, day, family_id, plan_id),
        },
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )


async def add_writing_tokens(
    db: AsyncIOMotorDatabase,
    key: str,
    day: str,
    *,
    tokens_in: int,
    tokens_out: int,
    family_id: str | None,
    plan_id: str,
) -> None:
    await db.koda_usage.update_one(
        {"_id": _id(key, day)},
        {
            "$inc": {"writingTokensIn": tokens_in, "writingTokensOut": tokens_out},
            "$setOnInsert": _on_insert(key, day, family_id, plan_id),
        },
        upsert=True,
    )


async def summary(db: AsyncIOMotorDatabase, since_day: str) -> list[dict[str, Any]]:
    """Use per plan since a day: children, talk, questions and tokens."""
    rows = await db.koda_usage.aggregate(
        [
            {"$match": {"localDay": {"$gte": since_day}}},
            {
                "$group": {
                    "_id": "$planId",
                    "keys": {"$addToSet": "$key"},
                    "talkSeconds": {"$sum": {"$ifNull": ["$talkSeconds", 0]}},
                    "writing": {"$sum": {"$ifNull": ["$writingCount", 0]}},
                    "talkTokensIn": {"$sum": {"$ifNull": ["$talkTokensIn", 0]}},
                    "talkTokensOut": {"$sum": {"$ifNull": ["$talkTokensOut", 0]}},
                    "writingTokensIn": {"$sum": {"$ifNull": ["$writingTokensIn", 0]}},
                    "writingTokensOut": {"$sum": {"$ifNull": ["$writingTokensOut", 0]}},
                }
            },
            {"$sort": {"_id": 1}},
        ]
    ).to_list(length=100)
    return [
        {
            "planId": row["_id"],
            "learners": len(row["keys"]),
            "talkMinutes": round(row["talkSeconds"] / 60, 1),
            "writing": row["writing"],
            "talkTokensIn": row["talkTokensIn"],
            "talkTokensOut": row["talkTokensOut"],
            "writingTokensIn": row["writingTokensIn"],
            "writingTokensOut": row["writingTokensOut"],
        }
        for row in rows
    ]
