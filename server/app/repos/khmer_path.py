"""The Khmer Path's reading content in MongoDB.

khmer_path_stops   one row per path stop ("ka", "check-1"): the draft an editor
                   works on (every item with its own "OK" mark) and a frozen copy
                   of what children read (`published`, with its revision number).

The stops themselves — which letters, in which order — are the app's
(`src/khmerPath/letters.ts`); this holds only what is read at each one, so a
Khmer reader can correct it and a publisher can put it live without a release.
"""

from __future__ import annotations

from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.common import now


async def list_all(db: AsyncIOMotorDatabase) -> list[dict[str, Any]]:
    return await db.khmer_path_stops.find({}, {"_id": 0}).to_list(length=500)


async def list_published(db: AsyncIOMotorDatabase) -> list[dict[str, Any]]:
    cursor = db.khmer_path_stops.find({"published": {"$ne": None}}, {"_id": 0, "id": 1, "published": 1})
    return [{"id": r["id"], **r["published"]} for r in await cursor.to_list(length=500)]


async def get(db: AsyncIOMotorDatabase, stop_id: str) -> dict[str, Any] | None:
    return await db.khmer_path_stops.find_one({"id": stop_id}, {"_id": 0})


async def save_draft(db: AsyncIOMotorDatabase, stop_id: str, draft: dict[str, Any], by: str | None) -> dict[str, Any]:
    t = now()
    await db.khmer_path_stops.update_one(
        {"id": stop_id},
        {
            "$set": {"draft": draft, "updatedAt": t, "updatedBy": by},
            "$setOnInsert": {"id": stop_id, "createdAt": t, "rev": 0, "published": None},
        },
        upsert=True,
    )
    row = await get(db, stop_id)
    assert row is not None
    return row


async def publish(db: AsyncIOMotorDatabase, stop_id: str, content: dict[str, Any], by: str | None) -> dict[str, Any]:
    """Freeze `content` as the next revision children read."""
    row = await get(db, stop_id)
    assert row is not None
    rev = int(row.get("rev") or 0) + 1
    t = now()
    await db.khmer_path_stops.update_one(
        {"id": stop_id},
        {"$set": {"rev": rev, "published": {"rev": rev, **content, "publishedAt": t.isoformat(), "publishedBy": by}}},
    )
    out = await get(db, stop_id)
    assert out is not None
    return out


async def unpublish(db: AsyncIOMotorDatabase, stop_id: str) -> dict[str, Any] | None:
    await db.khmer_path_stops.update_one({"id": stop_id}, {"$set": {"published": None}})
    return await get(db, stop_id)


async def ensure_seed(db: AsyncIOMotorDatabase, stops: list[dict[str, Any]], by: str) -> int:
    """Create the seed stops not here yet, as unchecked drafts. Returns how many.

    Create-if-absent: a stop an editor has touched, checked or published is
    never put back, however the seed file changes later.
    """
    have = {r["id"] async for r in db.khmer_path_stops.find({"id": {"$in": [s["id"] for s in stops]}}, {"_id": 0, "id": 1})}
    created = 0
    for stop in stops:
        if stop["id"] in have:
            continue
        t = now()
        await db.khmer_path_stops.insert_one(
            {"id": stop["id"], "draft": stop["draft"], "createdAt": t, "updatedAt": t, "updatedBy": by, "rev": 0, "published": None}
        )
        created += 1
    # A stop made before letters had their meeting content gets it, once: only
    # where there is none, so nothing an editor wrote is replaced.
    for stop in stops:
        meet = stop["draft"].get("meet")
        if stop["id"] in have and meet:
            await db.khmer_path_stops.update_one({"id": stop["id"], "draft.meet": None}, {"$set": {"draft.meet": meet}})
    return created
