"""Language paths in MongoDB: one model for every language course.

path_courses  one row per course ("km", later "en"): its title and whether
              children see it.
path_units    a course's units in order ("km-u1" …): a title, the stops in
              it, curriculum tags (MoEYS, Cambridge …), and whether children
              see it. Structure only; the owner publishes it.
path_stops    one row per stop, keyed by (course, id): the draft an editor
              works on (every item with its own "OK" mark, the steps it asks
              for) and a frozen copy of what children read (`published`).

Stop ids are stable for ever: a child's progress is keyed by them, so adding
or reordering units never loses anything. Seeding is create-if-absent
everywhere: what an editor has touched is never put back.
"""

from __future__ import annotations

from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.common import now
from app.path_items import to_new

# ------------------------------------------------------------------ stops


async def list_stops(db: AsyncIOMotorDatabase, course: str, ids: list[str] | None = None) -> list[dict[str, Any]]:
    query: dict[str, Any] = {"course": course}
    if ids is not None:
        query["id"] = {"$in": ids}
    return await db.path_stops.find(query, {"_id": 0}).to_list(length=5000)


async def list_published_stops(db: AsyncIOMotorDatabase, course: str, ids: list[str] | None = None) -> list[dict[str, Any]]:
    query: dict[str, Any] = {"course": course, "published": {"$ne": None}}
    if ids is not None:
        query["id"] = {"$in": ids}
    rows = await db.path_stops.find(query, {"_id": 0, "id": 1, "published": 1}).to_list(length=5000)
    return [{"id": r["id"], **r["published"]} for r in rows]


async def published_symbols(db: AsyncIOMotorDatabase, course: str) -> dict[str, str]:
    """The symbol of every published stop that has one (a vowel's ា): small enough for the course index."""
    # The stop's own symbol; a stop published before the move keeps it on its meeting.
    query = {"course": course, "$or": [{"published.symbol": {"$nin": [None, ""]}}, {"published.meet.symbol": {"$nin": [None, ""]}}]}
    rows = db.path_stops.find(query, {"_id": 0, "id": 1, "published.symbol": 1, "published.meet.symbol": 1})
    return {r["id"]: r["published"].get("symbol") or r["published"]["meet"]["symbol"] async for r in rows}


async def get_stop(db: AsyncIOMotorDatabase, course: str, stop_id: str) -> dict[str, Any] | None:
    return await db.path_stops.find_one({"course": course, "id": stop_id}, {"_id": 0})


async def save_stop(db: AsyncIOMotorDatabase, course: str, stop_id: str, draft: dict[str, Any], by: str | None) -> dict[str, Any]:
    t = now()
    await db.path_stops.update_one(
        {"course": course, "id": stop_id},
        {
            "$set": {"draft": draft, "updatedAt": t, "updatedBy": by},
            "$setOnInsert": {"course": course, "id": stop_id, "createdAt": t, "rev": 0, "published": None},
        },
        upsert=True,
    )
    row = await get_stop(db, course, stop_id)
    assert row is not None
    return row


async def publish_stop(db: AsyncIOMotorDatabase, course: str, stop_id: str, content: dict[str, Any], by: str | None) -> dict[str, Any]:
    """Freeze `content` as the next revision children read."""
    row = await get_stop(db, course, stop_id)
    assert row is not None
    rev = int(row.get("rev") or 0) + 1
    await db.path_stops.update_one(
        {"course": course, "id": stop_id},
        {"$set": {"rev": rev, "published": {"rev": rev, **content, "publishedAt": now().isoformat(), "publishedBy": by}}},
    )
    out = await get_stop(db, course, stop_id)
    assert out is not None
    return out


async def unpublish_stop(db: AsyncIOMotorDatabase, course: str, stop_id: str) -> dict[str, Any] | None:
    await db.path_stops.update_one({"course": course, "id": stop_id}, {"$set": {"published": None}})
    return await get_stop(db, course, stop_id)


async def ensure_stops(db: AsyncIOMotorDatabase, course: str, stops: list[dict[str, Any]], by: str) -> int:
    """Create the seed stops not here yet, as unchecked drafts. Returns how many.

    A stop made before a field existed gets the seed's value for it once, only
    where it has none (`meet`, `steps`), so nothing an editor wrote is replaced.
    """
    ids = [s["id"] for s in stops]
    have = {r["id"] async for r in db.path_stops.find({"course": course, "id": {"$in": ids}}, {"_id": 0, "id": 1})}
    created = 0
    for stop in stops:
        if stop["id"] in have:
            for field in ("meet", "steps"):
                if stop["draft"].get(field):
                    await db.path_stops.update_one(
                        {"course": course, "id": stop["id"], f"draft.{field}": None}, {"$set": {f"draft.{field}": stop["draft"][field]}}
                    )
            continue
        t = now()
        await db.path_stops.insert_one(
            {
                "course": course,
                "id": stop["id"],
                "draft": stop["draft"],
                "createdAt": t,
                "updatedAt": t,
                "updatedBy": by,
                "rev": 0,
                "published": None,
            }
        )
        created += 1
    return created


def _untouched(row: dict[str, Any] | None) -> bool:
    """Seeded and never saved by anyone since, nor published."""
    return bool(row) and not row.get("rev") and not row.get("published") and row.get("createdAt") == row.get("updatedAt")


async def refresh_untouched_stops(db: AsyncIOMotorDatabase, course: str, stops: list[dict[str, Any]]) -> int:
    """Give a seeded stop the seed's newer draft, only while nobody has edited or published it."""
    changed = 0
    for stop in stops:
        row = await get_stop(db, course, stop["id"])
        if row is not None and _untouched(row) and row.get("draft") != stop["draft"]:
            where = {"course": course, "id": stop["id"], "updatedAt": row["updatedAt"]}
            res = await db.path_stops.update_one(where, {"$set": {"draft": stop["draft"]}})
            changed += res.modified_count
    return changed


async def refresh_untouched_units(db: AsyncIOMotorDatabase, course: str, units: list[dict[str, Any]]) -> int:
    """Give a seeded unit the seed's title, stops and tags, only while nobody has saved it. Whether it is live is left alone."""
    changed = 0
    for unit in units:
        row = await get_unit(db, course, unit["id"])
        if row is None or row.get("createdAt") != row.get("updatedAt"):
            continue
        fields = {k: unit[k] for k in ("title", "order", "stops", "tags") if k in unit}
        if any(row.get(k) != v for k, v in fields.items()):
            res = await db.path_units.update_one({"course": course, "id": unit["id"], "updatedAt": row["updatedAt"]}, {"$set": fields})
            changed += res.modified_count
    return changed


async def migrate_items(db: AsyncIOMotorDatabase) -> int:
    """Move every stored stop to the item shape every course shares (path_items).

    Runs at start-up; changes nothing the second time. `updatedAt` is left alone,
    so a stop nobody edited still counts as untouched for the seed refresh.
    """
    changed = 0
    async for row in db.path_stops.find({}, {"_id": 1, "draft": 1, "published": 1}):
        fields: dict[str, Any] = {}
        for key in ("draft", "published"):
            value = row.get(key)
            if isinstance(value, dict) and to_new(value) != value:
                fields[key] = to_new(value)
        if fields:
            await db.path_stops.update_one({"_id": row["_id"]}, {"$set": fields})
            changed += 1
    return changed


async def fill_letters(db: AsyncIOMotorDatabase, course: str, seed: list[dict[str, Any]]) -> int:
    """Give a stop the seed's symbol, letter kind and title where it has none yet; never overwrite what is there."""
    changed = 0
    for stop in seed:
        row = await get_stop(db, course, stop["id"])
        if row is None:
            continue
        fields: dict[str, Any] = {}
        for key in ("draft", "published"):
            have = row.get(key)
            if not isinstance(have, dict):
                continue
            for field in ("symbol", "kind", "title"):
                if stop["draft"].get(field) and not have.get(field):
                    fields[f"{key}.{field}"] = stop["draft"][field]
        if fields:
            await db.path_stops.update_one({"course": course, "id": stop["id"]}, {"$set": fields})
            changed += 1
    return changed


async def adopt_khmer_path_stops(db: AsyncIOMotorDatabase) -> int:
    """Move the first Khmer Path store (`khmer_path_stops`) into the Khmer course, once per row.

    A row not moved yet replaces whatever the course holds for that stop (a
    seeded copy, if the seed ran first), and is then marked `movedAt`; after
    that every edit lands in `path_stops` and the old row stays as a backup.
    """
    old = await db.khmer_path_stops.find({"movedAt": None}, {"_id": 0}).to_list(length=500)
    for row in old:
        await db.path_stops.replace_one({"course": "km", "id": row["id"]}, {**row, "course": "km"}, upsert=True)
        await db.khmer_path_stops.update_one({"id": row["id"]}, {"$set": {"movedAt": now()}})
    return len(old)


# ------------------------------------------------------------------ courses


async def list_courses(db: AsyncIOMotorDatabase, *, published_only: bool) -> list[dict[str, Any]]:
    query = {"published": True} if published_only else {}
    return await db.path_courses.find(query, {"_id": 0}).sort("order", 1).to_list(length=100)


async def get_course(db: AsyncIOMotorDatabase, course: str) -> dict[str, Any] | None:
    return await db.path_courses.find_one({"id": course}, {"_id": 0})


async def ensure_courses(db: AsyncIOMotorDatabase, courses: list[dict[str, Any]]) -> int:
    created = 0
    for c in courses:
        t = now()
        res = await db.path_courses.update_one({"id": c["id"]}, {"$setOnInsert": {**c, "createdAt": t, "updatedAt": t}}, upsert=True)
        created += 1 if res.upserted_id is not None else 0
        # Settings added to the seed later reach a course that has none of its own yet.
        for key in ("help", "tiles", "classes", "lookalikes", "teams"):
            if key in c:
                await db.path_courses.update_one({"id": c["id"], key: {"$exists": False}}, {"$set": {key: c[key]}})
        # A kind of letter the seed adds (English's "Letter teams") joins the course's own, which stay as edited.
        for cls in c.get("classes", []):
            lacking = {"id": c["id"], "classes": {"$exists": True}, "classes.id": {"$ne": cls["id"]}}
            await db.path_courses.update_one(lacking, {"$push": {"classes": cls}})
    return created


async def save_course(db: AsyncIOMotorDatabase, course: str, fields: dict[str, Any], by: str | None) -> dict[str, Any]:
    """Create a course (not live) or change its settings. Whether it is live is set on its own."""
    t = now()
    await db.path_courses.update_one(
        {"id": course},
        {"$set": {**fields, "updatedAt": t, "updatedBy": by}, "$setOnInsert": {"id": course, "createdAt": t, "published": False}},
        upsert=True,
    )
    row = await get_course(db, course)
    assert row is not None
    return row


async def set_course_published(db: AsyncIOMotorDatabase, course: str, published: bool, by: str | None) -> dict[str, Any] | None:
    await db.path_courses.update_one({"id": course}, {"$set": {"published": published, "publishedBy": by}})
    return await get_course(db, course)


# ------------------------------------------------------------------ units


async def list_units(db: AsyncIOMotorDatabase, course: str, *, published_only: bool) -> list[dict[str, Any]]:
    query: dict[str, Any] = {"course": course}
    if published_only:
        query["published"] = True
    return await db.path_units.find(query, {"_id": 0}).sort("order", 1).to_list(length=1000)


async def get_unit(db: AsyncIOMotorDatabase, course: str, unit_id: str) -> dict[str, Any] | None:
    return await db.path_units.find_one({"course": course, "id": unit_id}, {"_id": 0})


async def save_unit(db: AsyncIOMotorDatabase, course: str, unit_id: str, fields: dict[str, Any], by: str | None) -> dict[str, Any]:
    t = now()
    await db.path_units.update_one(
        {"course": course, "id": unit_id},
        {
            "$set": {**fields, "updatedAt": t, "updatedBy": by},
            "$setOnInsert": {"course": course, "id": unit_id, "createdAt": t, "published": False},
        },
        upsert=True,
    )
    row = await get_unit(db, course, unit_id)
    assert row is not None
    return row


async def set_unit_published(db: AsyncIOMotorDatabase, course: str, unit_id: str, published: bool, by: str | None) -> dict[str, Any] | None:
    await db.path_units.update_one(
        {"course": course, "id": unit_id},
        {"$set": {"published": published, "publishedBy": by, "publishedAt": now().isoformat() if published else None}},
    )
    return await get_unit(db, course, unit_id)


async def ensure_units(db: AsyncIOMotorDatabase, course: str, units: list[dict[str, Any]], by: str) -> int:
    """Create the seed units not here yet. A seed unit may be `published`: the
    Khmer course's first units are the path children already play."""
    created = 0
    for u in units:
        t = now()
        res = await db.path_units.update_one(
            {"course": course, "id": u["id"]},
            {"$setOnInsert": {"published": False, **u, "course": course, "createdAt": t, "updatedAt": t, "updatedBy": by}},
            upsert=True,
        )
        created += 1 if res.upserted_id is not None else 0
    return created
