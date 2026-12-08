"""Image Studio pictures stored as WebP files, apart from the SVG list.

Every device downloads the SVG list (`art_assets`) at start, so a raster
picture never goes in it: its bytes live here and are fetched only when
drawn, by id and revision, from a cached URL. The list of what exists is a
few numbers per picture.
"""

from typing import Any

from bson import Binary
from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument

from app.models.common import now

META = {"_id": 0, "data": 0}


async def list_meta(db: AsyncIOMotorDatabase) -> list[dict[str, Any]]:
    """Every picture's id, category, size and revision: never the bytes."""
    return await db.art_images.find({}, META).sort("id", 1).to_list(length=20000)


async def get_meta(db: AsyncIOMotorDatabase, image_id: str) -> dict[str, Any] | None:
    return await db.art_images.find_one({"id": image_id}, META)


async def get_bytes(db: AsyncIOMotorDatabase, image_id: str) -> dict[str, Any] | None:
    return await db.art_images.find_one({"id": image_id}, {"_id": 0, "data": 1, "rev": 1, "mime": 1})


async def put(
    db: AsyncIOMotorDatabase,
    image_id: str,
    category: str,
    data: bytes,
    width: int,
    height: int,
    by: str,
) -> tuple[dict[str, Any], bool]:
    """Create or replace a picture, keeping its id: whoever owns it sees the new one."""
    stamp = now()
    before = await db.art_images.find_one({"id": image_id}, {"_id": 0, "id": 1})
    row = await db.art_images.find_one_and_update(
        {"id": image_id},
        {
            "$set": {
                "category": category,
                "data": Binary(data),
                "mime": "image/webp",
                "w": width,
                "h": height,
                "bytes": len(data),
                "updatedAt": stamp,
                "updatedBy": by,
            },
            "$inc": {"rev": 1},
            "$setOnInsert": {"createdAt": stamp, "ownerId": by},
        },
        upsert=True,
        projection=META,
        return_document=ReturnDocument.AFTER,
    )
    return row, before is None


async def move(db: AsyncIOMotorDatabase, ids: list[str], category: str, by: str) -> int:
    result = await db.art_images.update_many({"id": {"$in": ids}}, {"$set": {"category": category, "updatedAt": now(), "updatedBy": by}})
    return result.modified_count


async def delete(db: AsyncIOMotorDatabase, ids: list[str]) -> int:
    result = await db.art_images.delete_many({"id": {"$in": ids}})
    return result.deleted_count
