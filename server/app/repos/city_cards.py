"""SC12a · City Studio cards in MongoDB: `city_cards`, one row per card in any state.

States: `draft` (only the Studio sees it), `published` (every child's phone),
`off` (taken away from children; it can be put back). An id is never reused,
because a child's "seen" marks are kept by id on their phone: a card children
have seen is turned off, never deleted.
"""

from __future__ import annotations

import re
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument

from app.models.common import now

PUBLIC_FIELDS = ("id", "kind", "place", "topics", "ages", "text", "choices", "answer", "after", "picture")
SYSTEM = "system"


def public(row: dict[str, Any]) -> dict[str, Any]:
    return {k: row[k] for k in PUBLIC_FIELDS if k in row and row[k] is not None}


def out(row: dict[str, Any]) -> dict[str, Any]:
    return {k: v for k, v in row.items() if k != "_id"}


async def get(db: AsyncIOMotorDatabase, card_id: str) -> dict[str, Any] | None:
    row = await db.city_cards.find_one({"id": card_id})
    return out(row) if row else None


async def published(db: AsyncIOMotorDatabase) -> list[dict[str, Any]]:
    return [public(r) async for r in db.city_cards.find({"status": "published"}).sort([("place", 1), ("createdAt", 1)])]


async def listing(db: AsyncIOMotorDatabase, created_by: str | None) -> list[dict[str, Any]]:
    query = {"createdBy": created_by} if created_by else {}
    return [out(r) async for r in db.city_cards.find(query).sort([("place", 1), ("createdAt", 1)])]


async def unique_id(db: AsyncIOMotorDatabase, words: str) -> str:
    """From the card's words: lower case and dashes, never one that was ever taken."""
    base = re.sub(r"[^a-z0-9]+", "-", words.lower()).strip("-")[:40].strip("-") or "card"
    card_id, n = base, 2
    while await db.city_cards.find_one({"id": card_id}, {"_id": 1}):
        card_id, n = f"{base}-{n}", n + 1
    return card_id


async def insert(db: AsyncIOMotorDatabase, doc: dict[str, Any]) -> dict[str, Any]:
    stamp = now()
    row = {**doc, "createdAt": stamp, "updatedAt": stamp}
    await db.city_cards.insert_one(row)
    return out(row)


async def update(db: AsyncIOMotorDatabase, card_id: str, fields: dict[str, Any]) -> dict[str, Any] | None:
    row = await db.city_cards.find_one_and_update(
        {"id": card_id}, {"$set": {**fields, "updatedAt": now()}}, return_document=ReturnDocument.AFTER
    )
    return out(row) if row else None


async def delete(db: AsyncIOMotorDatabase, card_id: str) -> None:
    await db.city_cards.delete_one({"id": card_id})


async def ensure_seed(db: AsyncIOMotorDatabase, rows: list[dict[str, Any]]) -> int:
    """The starter cards (the 20 street-sign facts), published. Create-if-absent: Studio edits survive a restart."""
    have = {r["id"] async for r in db.city_cards.find({"id": {"$in": [r["id"] for r in rows]}}, {"id": 1})}
    stamp = now()
    fresh = [
        {**r, "status": "published", "createdBy": SYSTEM, "seeded": True, "createdAt": stamp, "updatedAt": stamp, "publishedAt": stamp}
        for r in rows
        if r["id"] not in have
    ]
    if fresh:
        await db.city_cards.insert_many(fresh)
    return len(fresh)
