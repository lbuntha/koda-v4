"""Sound names: each course's pieces (letters, feet, vowels) named aloud.

A row is one piece of one course: its recording (a clip id) and, for courses
other than Khmer, the name the AI voice reads (Khmer pieces carry their
classroom names in the app). Recorded in the Language Studio; children hear
them while spelling (Library books) and on the language path.
"""

from __future__ import annotations

from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.common import now


async def voices(db: AsyncIOMotorDatabase, course: str) -> dict[str, dict[str, str]]:
    rows = await db.sound_names.find({"course": course}, {"_id": 0}).to_list(length=2000)
    return {
        "voices": {r["unit"]: r["clip"] for r in rows if r.get("clip")},
        "names": {r["unit"]: r["name"] for r in rows if r.get("name")},
    }


async def save(db: AsyncIOMotorDatabase, course: str, unit: str, changes: dict[str, Any], by: str | None) -> None:
    """Set the clip and/or name given (None clears it); a piece with neither is forgotten."""
    sets = {k: v for k, v in changes.items() if v is not None}
    unsets = {k: "" for k, v in changes.items() if v is None}
    update: dict[str, Any] = {"$set": {"course": course, "unit": unit, "updatedAt": now(), "updatedBy": by, **sets}}
    if unsets:
        update["$unset"] = unsets
    await db.sound_names.update_one({"course": course, "unit": unit}, update, upsert=True)
    await db.sound_names.delete_one({"course": course, "unit": unit, "clip": {"$exists": False}, "name": {"$exists": False}})


async def everything(db: AsyncIOMotorDatabase) -> list[dict[str, Any]]:
    """Every row, for a content pack."""
    rows = await db.sound_names.find({}, {"_id": 0, "course": 1, "unit": 1, "clip": 1, "name": 1}).to_list(length=20000)
    return rows


async def move_library_voices(db: AsyncIOMotorDatabase) -> int:
    """Bring the Library's old Khmer recordings here once; a piece already here keeps its own."""
    moved = 0
    async for row in db.library_unit_voices.find({}, {"_id": 0, "unit": 1, "clip": 1}):
        res = await db.sound_names.update_one(
            {"course": "km", "unit": row["unit"]},
            {"$setOnInsert": {"course": "km", "unit": row["unit"], "clip": row["clip"], "updatedAt": now(), "updatedBy": "library"}},
            upsert=True,
        )
        moved += 1 if res.upserted_id is not None else 0
    return moved
