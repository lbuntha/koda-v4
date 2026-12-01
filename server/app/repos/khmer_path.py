"""The Khmer Path's stops: the Khmer course (`km`) of the language paths.

Kept so the first Khmer Path routes (`/khmer-path/…`) work while the app moves
to the course model (`/paths/…`); everything is stored in `app.repos.paths`.
The original `khmer_path_stops` collection is only read once, to copy it in.
"""

from __future__ import annotations

from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.repos import paths

COURSE = "km"


async def list_all(db: AsyncIOMotorDatabase) -> list[dict[str, Any]]:
    return await paths.list_stops(db, COURSE)


async def list_published(db: AsyncIOMotorDatabase) -> list[dict[str, Any]]:
    return await paths.list_published_stops(db, COURSE)


async def get(db: AsyncIOMotorDatabase, stop_id: str) -> dict[str, Any] | None:
    return await paths.get_stop(db, COURSE, stop_id)


async def save_draft(db: AsyncIOMotorDatabase, stop_id: str, draft: dict[str, Any], by: str | None) -> dict[str, Any]:
    return await paths.save_stop(db, COURSE, stop_id, draft, by)


async def publish(db: AsyncIOMotorDatabase, stop_id: str, content: dict[str, Any], by: str | None) -> dict[str, Any]:
    return await paths.publish_stop(db, COURSE, stop_id, content, by)


async def unpublish(db: AsyncIOMotorDatabase, stop_id: str) -> dict[str, Any] | None:
    return await paths.unpublish_stop(db, COURSE, stop_id)


async def ensure_seed(db: AsyncIOMotorDatabase, stops: list[dict[str, Any]], by: str) -> int:
    """Create the seed stops not here yet, as unchecked drafts. Returns how many."""
    return await paths.ensure_stops(db, COURSE, stops, by)
