"""Children waiting to play: one short-lived note each, beside the room that is waiting.

`kind` is "friend" (for one learner, `to`) or "anyone" (for the first child of
the same age group, `band`). The room is the truth: a note whose room has
closed is worth nothing, and Mongo clears notes away by themselves.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import uuid4

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ASCENDING

COLLECTION = "play_asks"
LIFETIME = timedelta(minutes=15)
#: Notes read at a time. A child has a handful of friends asking at most.
PAGE = 10


async def add(db: AsyncIOMotorDatabase, *, code: str, sender: str, now_ms: int, **what: Any) -> dict[str, Any]:
    """Leave a note. A child waits in one place at a time, so their older notes go."""
    await db[COLLECTION].delete_many({"from": sender})
    row = {
        "_id": f"ask_{uuid4().hex[:20]}",
        "code": code,
        "from": sender,
        "atMs": now_ms,
        "expiresAt": datetime.fromtimestamp(now_ms / 1000, tz=UTC) + LIFETIME,
        **what,
    }
    await db[COLLECTION].insert_one(row)
    return row


async def for_learner(db: AsyncIOMotorDatabase, learner_id: str) -> list[dict[str, Any]]:
    return await db[COLLECTION].find({"to": learner_id}).sort("atMs", ASCENDING).to_list(length=PAGE)


async def waiting_in(db: AsyncIOMotorDatabase, band: str, not_from: str) -> list[dict[str, Any]]:
    """Children of one age group waiting for anyone, longest wait first."""
    return (
        await db[COLLECTION].find({"band": band, "from": {"$ne": not_from}}).sort("atMs", ASCENDING).to_list(length=PAGE)
    )


async def take(db: AsyncIOMotorDatabase, ask_id: str, **match: Any) -> dict[str, Any] | None:
    """Claim a note. Only one caller ever gets it."""
    return await db[COLLECTION].find_one_and_delete({"_id": ask_id, **match})
