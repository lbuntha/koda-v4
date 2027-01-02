"""Who changed which account, when, and what it was before.

One row per change, kept a year. Rows hold ids and never names, so a deleted
person's name leaves with their account.
"""

from datetime import datetime
from typing import Any
from uuid import uuid4

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import DESCENDING

from app.models.common import now

PAGE = 30


async def record(
    db: AsyncIOMotorDatabase, action: str, *, by: str | None, user_id: str | None = None,
    family_id: str | None = None, before: Any = None, after: Any = None, **facts: Any,
) -> str:
    row_id = f"uh_{uuid4().hex[:20]}"
    await db.user_history.insert_one({
        "_id": row_id, "action": action, "userId": user_id, "familyId": family_id,
        "before": before, "after": after, "by": by, "at": now(), "undoneAt": None,
        "facts": {key: value for key, value in facts.items() if value is not None},
    })
    return row_id


async def recent(
    db: AsyncIOMotorDatabase, *, user_id: str | None = None, family_ids: list[str] | None = None,
    before: datetime | None = None,
) -> list[dict[str, Any]]:
    """Newest first. One person's rows include their family's plan changes."""
    query: dict[str, Any] = {}
    if user_id:
        query["$or"] = [{"userId": user_id}, {"familyId": {"$in": family_ids or []}, "action": "plan"}]
    if before:
        query["at"] = {"$lt": before}
    return await db.user_history.find(query).sort("at", DESCENDING).to_list(length=PAGE)


async def by_id(db: AsyncIOMotorDatabase, row_id: str) -> dict[str, Any] | None:
    return await db.user_history.find_one({"_id": row_id})


async def claim_undo(db: AsyncIOMotorDatabase, row_id: str) -> bool:
    """Mark a row undone once: two admins pressing Undo must not both win."""
    done = await db.user_history.update_one({"_id": row_id, "undoneAt": None}, {"$set": {"undoneAt": now()}})
    return done.modified_count == 1


async def release_undo(db: AsyncIOMotorDatabase, row_id: str) -> None:
    await db.user_history.update_one({"_id": row_id}, {"$set": {"undoneAt": None}})
