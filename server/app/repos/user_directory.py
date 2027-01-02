"""Finding people for the Users page: by who they are, what they need, how long ago they came.

"Last active" is the last time a device of the family, or of the person, used
Koda. The sign-in date would mislead: a phone stays signed in for weeks.
"""

import re
from datetime import datetime, timedelta
from typing import Any, Literal

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import DESCENDING

from app.models.common import now
from app.services.entitlements import FREE_PLAN, is_live

Group = Literal["families", "staff"]
Need = Literal["unconfirmed", "quiet", "ending", "suspended"]
Sort = Literal["newest", "active", "quiet", "name"]

QUIET_AFTER = timedelta(days=30)
ENDING_WITHIN = timedelta(days=7)

IS_STAFF: dict[str, Any] = {"platformRole": {"$nin": ["none", None]}}


async def _group_filter(db: AsyncIOMotorDatabase, group: Group) -> dict[str, Any]:
    """A parent who is also staff belongs to both groups."""
    if group == "staff":
        return IS_STAFF
    members = await db.memberships.distinct("userId")
    return {"$or": [{"platformRole": {"$in": ["none", None]}}, {"_id": {"$in": members}}]}


async def _users_in(db: AsyncIOMotorDatabase, family_ids: list[str]) -> list[str]:
    return await db.memberships.distinct("userId", {"familyId": {"$in": family_ids}}) if family_ids else []


async def _paid(db: AsyncIOMotorDatabase) -> list[dict[str, Any]]:
    """Every subscription being honoured now."""
    rows = await db.subscriptions.find({"planId": {"$ne": FREE_PLAN}}).to_list(length=None)
    return [row for row in rows if is_live(row)]


async def _ending(db: AsyncIOMotorDatabase) -> list[str]:
    soon = now() + ENDING_WITHIN
    return [row["_id"] for row in await _paid(db) if row.get("currentPeriodEnd") and row["currentPeriodEnd"] <= soon]


async def search_filter(db: AsyncIOMotorDatabase, query: str) -> dict[str, Any]:
    """A parent, their child, another parent in the family, or the family's name."""
    like = {"$regex": re.escape(query.strip()), "$options": "i"}
    child_families = await db.learners.distinct("familyId", {"displayName": like})
    named = await db.families.distinct("_id", {"name": like})
    related = await _users_in(db, list({*child_families, *named}))
    return {"$or": [{"email": like}, {"displayName": like}, {"_id": {"$in": related}}]}


async def last_active(
    db: AsyncIOMotorDatabase, user_ids: list[str] | None = None
) -> dict[str, datetime]:
    """When each person's family or own device last used Koda. No ids means everyone."""
    member_query = {} if user_ids is None else {"userId": {"$in": user_ids}}
    members = await db.memberships.find(member_query, {"userId": 1, "familyId": 1}).to_list(length=None)

    async def newest(field: str, among: list[str] | None) -> dict[str, datetime]:
        match = {field: {"$type": "string"} if among is None else {"$in": among}}
        rows = db.devices.aggregate([
            {"$match": match},
            {"$group": {"_id": f"${field}", "at": {"$max": "$lastSeenAt"}}},
        ])
        return {row["_id"]: row["at"] async for row in rows if row["at"]}

    seen = await newest("userId", user_ids)
    families = await newest("familyId", None if user_ids is None else list({m["familyId"] for m in members}))
    for member in members:
        at = families.get(member["familyId"])
        if at and (member["userId"] not in seen or seen[member["userId"]] < at):
            seen[member["userId"]] = at
    return seen


async def _need_filter(db: AsyncIOMotorDatabase, need: Need) -> dict[str, Any]:
    if need == "unconfirmed":
        return {"emailVerifiedAt": None}
    if need == "suspended":
        return {"status": "suspended"}
    if need == "ending":
        return {"_id": {"$in": await _users_in(db, await _ending(db))}}
    # Somebody who never came back after signing up is quiet since that day.
    before = now() - QUIET_AFTER
    recent = [user_id for user_id, at in (await last_active(db)).items() if at >= before]
    return {"_id": {"$nin": recent}, "createdAt": {"$lt": before}}


async def filters(
    db: AsyncIOMotorDatabase, *, query: str = "", group: Group | None = None,
    need: Need | None = None, plan: str | None = None,
) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    if query.strip():
        out.append(await search_filter(db, query))
    if group:
        out.append(await _group_filter(db, group))
    if need:
        out.append(await _need_filter(db, need))
    if plan:
        paid = await _paid(db)
        wanted = [row["_id"] for row in paid if plan == FREE_PLAN or row["planId"] == plan]
        people = await _users_in(db, wanted)
        # Free is everybody in a family that no paid plan covers.
        out.append(
            {"_id": {"$nin": people, "$in": await db.memberships.distinct("userId")}}
            if plan == FREE_PLAN else {"_id": {"$in": people}}
        )
    return out


async def page_ids(
    db: AsyncIOMotorDatabase, mongo_filter: dict[str, Any], sort: Sort, *, skip: int, limit: int
) -> list[str]:
    """One page of ids, in an order the users collection cannot sort by itself."""
    if sort == "newest":
        newest = [("createdAt", DESCENDING), ("_id", DESCENDING)]
        found = db.users.find(mongo_filter, {"_id": 1}).sort(newest).skip(skip).limit(limit)
        rows = await found.to_list(length=limit)
        return [row["_id"] for row in rows]
    rows = await db.users.find(mongo_filter, {"displayName": 1, "email": 1, "createdAt": 1}).to_list(length=None)
    if sort == "name":
        rows.sort(key=lambda row: ((row.get("displayName") or row["email"]).casefold(), row["_id"]))
    else:
        seen = await last_active(db)
        rows.sort(key=lambda row: (seen.get(row["_id"]) or row["createdAt"], row["_id"]), reverse=sort == "active")
    return [row["_id"] for row in rows[skip:skip + limit]]


async def children_of(db: AsyncIOMotorDatabase, family_ids: list[str]) -> dict[str, list[dict[str, Any]]]:
    rows = await db.learners.find(
        {"familyId": {"$in": family_ids}}, {"displayName": 1, "birthYear": 1, "familyId": 1}
    ).sort("createdAt", 1).to_list(length=None)
    out: dict[str, list[dict[str, Any]]] = {}
    for row in rows:
        out.setdefault(row["familyId"], []).append(
            {"id": row["_id"], "name": row.get("displayName") or "", "birthYear": row.get("birthYear")}
        )
    return out


async def last_played(db: AsyncIOMotorDatabase, family_id: str, learner_id: str) -> datetime | None:
    row = await db.events.find_one(
        {"familyId": family_id, "learnerId": learner_id}, {"receivedAt": 1}, sort=[("serverSeq", DESCENDING)]
    )
    return row.get("receivedAt") if row else None


async def overview(db: AsyncIOMotorDatabase) -> dict[str, Any]:
    """The totals over the lists, and how many families each list would show."""
    families = await _group_filter(db, "families")
    needs = {}
    for need in ("unconfirmed", "quiet", "ending", "suspended"):
        needs[need] = await db.users.count_documents({"$and": [families, await _need_filter(db, need)]})
    return {
        "parents": await db.users.count_documents(families),
        "children": await db.learners.count_documents({}),
        "staff": await db.users.count_documents(IS_STAFF),
        "needs": needs,
    }
