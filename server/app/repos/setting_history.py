"""Who changed which system setting, when, and from what to what.

One row per change, newest first, kept a year. A credential's row says only
that it changed: its value is written nowhere but in the setting itself.
"""

from datetime import datetime
from typing import Any
from uuid import uuid4

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import DESCENDING

from app.models.common import now

PAGE = 30


async def record(db: AsyncIOMotorDatabase, setting_id: str, *, before: Any, after: Any, by: str | None, secret: bool) -> None:
    if before == after:
        return
    values = {} if secret else {"from": before, "to": after}
    await db.setting_history.insert_one(
        {"_id": f"sh_{uuid4().hex[:20]}", "settingId": setting_id, "secret": secret, "by": by, "at": now(), **values}
    )


async def recent(db: AsyncIOMotorDatabase, *, before: datetime | None = None) -> list[dict[str, Any]]:
    """One page of changes; `before` continues past it."""
    query = {"at": {"$lt": before}} if before else {}
    return await db.setting_history.find(query).sort("at", DESCENDING).to_list(length=PAGE)


async def by_id(db: AsyncIOMotorDatabase, change_id: str) -> dict[str, Any] | None:
    return await db.setting_history.find_one({"_id": change_id})
