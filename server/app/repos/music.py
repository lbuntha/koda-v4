"""SC14 · Learning music in MongoDB: `music_tracks`, one row per song in any state.

States: `draft` (only Music Studio), `published` (every phone may play it) and
`off` (taken away; it can be put back). The song itself is in `music_store`.
"""

from __future__ import annotations

from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument

from app.models.common import now

PUBLIC_FIELDS = ("id", "name", "mood", "file", "seconds", "bytes")
SYSTEM = "system"


def out(row: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in row.items() if k != "_id"}


async def get(db: AsyncIOMotorDatabase, track_id: str) -> dict[str, Any] | None:
    row = await db.music_tracks.find_one({"id": track_id})
    return out(row) if row else None


async def published(db: AsyncIOMotorDatabase) -> list[dict[str, Any]]:
    return [{k: r[k] for k in PUBLIC_FIELDS} async for r in db.music_tracks.find({"status": "published"}).sort("createdAt", 1)]


async def listing(db: AsyncIOMotorDatabase, created_by: str | None) -> list[dict[str, Any]]:
    """Every song, or one creator's own and the samples."""
    query = {"createdBy": {"$in": [created_by, SYSTEM]}} if created_by else {}
    return [out(r) async for r in db.music_tracks.find(query).sort([("createdAt", 1), ("id", 1)])]


async def file_in(db: AsyncIOMotorDatabase, file_id: str, status: str | None = None) -> bool:
    query = {"file": file_id, **({"status": status} if status else {})}
    return await db.music_tracks.find_one(query, {"_id": 1}) is not None


async def insert(db: AsyncIOMotorDatabase, doc: dict[str, Any]) -> dict[str, Any]:
    stamp = now()
    row = {**doc, "createdAt": stamp, "updatedAt": stamp}
    await db.music_tracks.insert_one(row)
    return out(row)


async def update(db: AsyncIOMotorDatabase, track_id: str, fields: dict[str, Any]) -> dict[str, Any] | None:
    row = await db.music_tracks.find_one_and_update(
        {"id": track_id}, {"$set": {**fields, "updatedAt": now()}}, return_document=ReturnDocument.AFTER
    )
    return out(row) if row else None


async def delete(db: AsyncIOMotorDatabase, track_id: str) -> None:
    await db.music_tracks.delete_one({"id": track_id})


async def ensure_seed(db: AsyncIOMotorDatabase, rows: list[dict[str, Any]]) -> int:
    """The sample songs, as drafts: the owner listens first. Create-if-absent, so Studio edits survive a restart."""
    have = {r["id"] async for r in db.music_tracks.find({"id": {"$in": [r["id"] for r in rows]}}, {"id": 1})}
    fresh = [r for r in rows if r["id"] not in have]
    for row in fresh:
        await insert(db, {**row, "status": "draft", "createdBy": SYSTEM, "seeded": True})
    return len(fresh)
