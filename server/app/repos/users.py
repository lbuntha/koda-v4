from datetime import datetime
from typing import Any
from uuid import uuid4

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo import ReturnDocument

from app.models.common import now
from app.repos import notify_prefs, notify_schedule, push_tokens, user_directory
from app.services.entitlements import plans_for_families


async def by_email(db: AsyncIOMotorDatabase, email: str) -> dict[str, Any] | None:
    return await db.users.find_one({"email": email.lower()})


async def by_id(db: AsyncIOMotorDatabase, user_id: str) -> dict[str, Any] | None:
    return await db.users.find_one({"_id": user_id})


async def by_google_sub(db: AsyncIOMotorDatabase, subject: str) -> dict[str, Any] | None:
    """Find the Koda account bound to Google's stable account identifier."""
    return await db.users.find_one({"googleSub": subject})


async def create(
    db: AsyncIOMotorDatabase,
    email: str,
    password_hash: str | None,
    platform_role: str = "none",
    display_name: str | None = None,
    google_sub: str | None = None,
    email_verified: bool = True,
) -> dict[str, Any]:
    timestamp = now()
    doc = {
        "_id": f"u_{uuid4().hex[:20]}",
        "email": email.lower(),
        "displayName": display_name.strip() if display_name else None,
        "avatarSeed": f"a_{uuid4().hex[:20]}",
        "passwordHash": password_hash,
        "googleSub": google_sub,
        "emailVerifiedAt": timestamp if email_verified else None,
        "platformRole": platform_role,
        "status": "active",
        "totpSecret": None,
        "createdAt": timestamp,
        "updatedAt": timestamp,
        "lastLoginAt": None,
    }
    await db.users.insert_one(doc)
    return doc


async def link_google(db: AsyncIOMotorDatabase, user_id: str, subject: str) -> bool:
    """Bind a verified Google identity to one existing Koda account."""
    timestamp = now()
    result = await db.users.update_one(
        {"_id": user_id, "$or": [{"googleSub": None}, {"googleSub": {"$exists": False}}]},
        {
            "$set": {
                "googleSub": subject,
                # This route only calls us after Google has proved ownership.
                "emailVerifiedAt": timestamp,
                "updatedAt": timestamp,
            },
            "$unset": {"verificationTokenHash": "", "verificationExpiresAt": ""},
        },
    )
    return result.modified_count == 1


async def ensure_avatar_seed(db: AsyncIOMotorDatabase, user_id: str) -> str:
    """Backfill one stable, opaque DiceBear seed for older accounts."""
    seed = f"a_{uuid4().hex[:20]}"
    row = await db.users.find_one_and_update(
        {
            "_id": user_id,
            "$or": [
                {"avatarSeed": {"$exists": False}},
                {"avatarSeed": None},
                {"avatarSeed": ""},
            ],
        },
        {"$set": {"avatarSeed": seed, "updatedAt": now()}},
        return_document=ReturnDocument.AFTER,
    )
    if row:
        return row["avatarSeed"]
    existing = await by_id(db, user_id)
    return existing.get("avatarSeed", seed) if existing else seed


async def touch_login(db: AsyncIOMotorDatabase, user_id: str, at: datetime | None = None) -> None:
    await db.users.update_one({"_id": user_id}, {"$set": {"lastLoginAt": at or now()}})


async def list_for_admin(
    db: AsyncIOMotorDatabase,
    *,
    query: str = "",
    status: str | None = None,
    role: str | None = None,
    onboarding: str | None = None,
    group: user_directory.Group | None = None,
    need: user_directory.Need | None = None,
    plan: str | None = None,
    sort: user_directory.Sort = "newest",
    page: int = 1,
    page_size: int = 25,
) -> tuple[list[dict[str, Any]], int]:
    """A paged cross-family account view, used only by the admin router."""
    filters = await user_directory.filters(db, query=query, group=group, need=need, plan=plan)
    if status == "active":
        filters.append({"$or": [{"status": "active"}, {"status": {"$exists": False}}]})
    elif status == "suspended":
        filters.append({"status": "suspended"})

    if onboarding == "pending":
        filters.append({"lastLoginAt": None})
        filters.append({"$or": [{"status": "active"}, {"status": {"$exists": False}}]})
    elif onboarding == "completed":
        filters.append({"lastLoginAt": {"$ne": None}})
        filters.append({"$or": [{"status": "active"}, {"status": {"$exists": False}}]})
    elif onboarding == "blocked":
        filters.append({"status": "suspended"})

    family_roles = {"owner", "parent", "caregiver", "child", "student", "learner"}
    if role in family_roles:
        member_ids = await db.memberships.distinct("userId", {"role": role})
        filters.append({"_id": {"$in": member_ids}})
    elif role:
        if role == "none":
            filters.append(
                {"$or": [{"platformRole": "none"}, {"platformRole": {"$exists": False}}]}
            )
        else:
            filters.append({"platformRole": role})

    mongo_filter: dict[str, Any] = {"$and": filters} if filters else {}
    total = await db.users.count_documents(mongo_filter)
    ids = await user_directory.page_ids(
        db, mongo_filter, sort, skip=(page - 1) * page_size, limit=page_size
    )
    found = {
        row["_id"]: row
        async for row in db.users.find({"_id": {"$in": ids}}, {"passwordHash": 0, "totpSecret": 0})
    }
    rows = [found[user_id] for user_id in ids if user_id in found]
    if not rows:
        return [], total

    user_ids = [row["_id"] for row in rows]
    member_rows = await db.memberships.find({"userId": {"$in": user_ids}}).to_list(length=500)
    family_ids = list({row["familyId"] for row in member_rows})
    family_rows = (
        await db.families.find({"_id": {"$in": family_ids}}).to_list(length=500)
        if family_ids else []
    )
    family_names = {row["_id"]: row.get("name", "") for row in family_rows}

    # What each family is actually on, so the operator running this page can see
    # who is paying without opening Billing and searching for them by name.
    #
    # Through the entitlement service, not a query written here. This page had
    # its own copy that looked for a `familyId` field on the subscriptions
    # collection — which is keyed by `_id` and has no such field, so the lookup
    # matched nothing and every family read as Free however they had been
    # granted. It failed silently, because "no rows" and "nobody is paying"
    # are the same empty dict.
    plan_of = await plans_for_families(db, family_ids)

    memberships_by_user: dict[str, list[dict[str, Any]]] = {user_id: [] for user_id in user_ids}
    for member in member_rows:
        family_id = member["familyId"]
        plan = plan_of.get(family_id, {"planId": "free", "planName": "Free", "live": False, "endsAt": None})
        memberships_by_user.setdefault(member["userId"], []).append(
            {
                "familyId": family_id,
                "familyName": family_names.get(family_id, ""),
                "role": member.get("role", "parent"),
                **plan,
            }
        )

    children = await user_directory.children_of(db, family_ids)
    active_at = await user_directory.last_active(db, user_ids)

    sessions = await db.devices.aggregate([
        {
            "$match": {
                "userId": {"$in": user_ids},
                "revokedAt": None,
                "refreshHash": {"$type": "string"},
            }
        },
        {"$group": {"_id": "$userId", "count": {"$sum": 1}}},
    ]).to_list(length=len(user_ids))
    active_sessions = {row["_id"]: row["count"] for row in sessions}

    # How many browsers each person has agreed to be notified on.
    #
    # A count, not a flag. One parent may hold three — a phone that is
    # registered, a laptop where they closed the prompt, and a machine they have
    # since signed out of — and a yes/no would be wrong about at least one of
    # them. Zero reads as "off" without having to claim anything more.
    notified = await db.push_tokens.aggregate([
        {"$match": {"userId": {"$in": user_ids}, "disabledAt": None}},
        {"$group": {"_id": "$userId", "count": {"$sum": 1}}},
    ]).to_list(length=len(user_ids))
    notified_browsers = {row["_id"]: row["count"] for row in notified}

    for row in rows:
        row["memberships"] = memberships_by_user.get(row["_id"], [])
        row["children"] = [child for item in row["memberships"] for child in children.get(item["familyId"], [])]
        row["lastActiveAt"] = active_at.get(row["_id"])
        row["activeSessionCount"] = active_sessions.get(row["_id"], 0)
        row["notifiedBrowserCount"] = notified_browsers.get(row["_id"], 0)
    return rows, total


async def admin_stats(db: AsyncIOMotorDatabase) -> dict[str, int]:
    active_filter = {"$or": [{"status": "active"}, {"status": {"$exists": False}}]}
    return {
        "total": await db.users.count_documents({}),
        "active": await db.users.count_documents(active_filter),
        "suspended": await db.users.count_documents({"status": "suspended"}),
        "staff": await db.users.count_documents(
            {"platformRole": {"$nin": ["none", None]}}
        ),
        "pendingOnboarding": await db.users.count_documents(
            {"$and": [active_filter, {"lastLoginAt": None}]}
        ),
        "completedOnboarding": await db.users.count_documents(
            {"$and": [active_filter, {"lastLoginAt": {"$ne": None}}]}
        ),
        "blockedOnboarding": await db.users.count_documents({"status": "suspended"}),
    }


async def update_account(
    db: AsyncIOMotorDatabase, user_id: str, patch: dict[str, Any]
) -> dict[str, Any] | None:
    patch = {**patch, "updatedAt": now()}
    return await db.users.find_one_and_update(
        {"_id": user_id}, {"$set": patch}, return_document=ReturnDocument.AFTER,
    )


async def set_password(db: AsyncIOMotorDatabase, user_id: str, password_hash: str) -> bool:
    result = await db.users.update_one(
        {"_id": user_id},
        {"$set": {"passwordHash": password_hash, "updatedAt": now()}},
    )
    return result.matched_count == 1


async def drop_password(db: AsyncIOMotorDatabase, user_id: str) -> None:
    """Leave the account with no password; Google or a reset link still opens it."""
    await db.users.update_one({"_id": user_id}, {"$set": {"passwordHash": None, "updatedAt": now()}})


async def confirm_email(db: AsyncIOMotorDatabase, user_id: str) -> None:
    """Mark the address proved by something other than its own link."""
    timestamp = now()
    await db.users.update_one(
        {"_id": user_id, "emailVerifiedAt": None},
        {
            "$set": {"emailVerifiedAt": timestamp, "updatedAt": timestamp},
            "$unset": {"verificationTokenHash": "", "verificationExpiresAt": ""},
        },
    )


async def set_verification_token(
    db: AsyncIOMotorDatabase, user_id: str, token_hash: str, expires_at: datetime
) -> None:
    """Replace any older verification link; only the latest remains live."""
    await db.users.update_one(
        {"_id": user_id, "emailVerifiedAt": None},
        {
            "$set": {
                "verificationTokenHash": token_hash,
                "verificationExpiresAt": expires_at,
                "updatedAt": now(),
            }
        },
    )


async def verify_email_token(
    db: AsyncIOMotorDatabase, token_hash: str, at: datetime
) -> dict[str, Any] | None:
    """Spend one live link and mark its account verified in one atomic write."""
    return await db.users.find_one_and_update(
        {
            "verificationTokenHash": token_hash,
            "verificationExpiresAt": {"$gt": at},
            "emailVerifiedAt": None,
        },
        {
            "$set": {"emailVerifiedAt": at, "updatedAt": at},
            "$unset": {"verificationTokenHash": "", "verificationExpiresAt": ""},
        },
        return_document=ReturnDocument.AFTER,
    )


async def active_admin_count(db: AsyncIOMotorDatabase) -> int:
    return await db.users.count_documents({
        "platformRole": {"$in": ["admin", "core"]},
        "$or": [{"status": "active"}, {"status": {"$exists": False}}],
    })


async def delete_account(db: AsyncIOMotorDatabase, user_id: str) -> bool:
    result = await db.users.delete_one({"_id": user_id})
    if result.deleted_count:
        await db.devices.delete_many({"userId": user_id})
        await db.skill_registrations.delete_many(
            {"ownerType": "user", "ownerId": user_id}
        )
        # Its browsers stop ringing and its notification choices go with it.
        await push_tokens.delete_for_user(db, user_id)
        await notify_prefs.forget_user(db, user_id)
        await notify_schedule.forget_user(db, user_id)
        await db.notify_later.delete_many({"userId": user_id})
    return result.deleted_count == 1


async def set_reset_token(
    db: AsyncIOMotorDatabase, user_id: str, token_hash: str, expires_at: datetime
) -> None:
    """Store a reset token's hash, replacing any outstanding one.

    Replacing rather than accumulating: asking twice should not leave two live
    doors, and the most recent request is the one the person is looking at.
    """
    await db.users.update_one(
        {"_id": user_id},
        {"$set": {"resetTokenHash": token_hash, "resetExpiresAt": expires_at}},
    )


async def by_reset_token(
    db: AsyncIOMotorDatabase, token_hash: str, at: datetime
) -> dict[str, Any] | None:
    """The account a live token belongs to. Expiry is part of the query, so an
    aged token is simply not found rather than found-and-then-checked."""
    return await db.users.find_one(
        {"resetTokenHash": token_hash, "resetExpiresAt": {"$gt": at}}
    )


async def clear_reset_token(db: AsyncIOMotorDatabase, user_id: str) -> None:
    """Single use. Spending the token is what removes it."""
    await db.users.update_one(
        {"_id": user_id}, {"$unset": {"resetTokenHash": "", "resetExpiresAt": ""}}
    )


async def staff_ids(db: AsyncIOMotorDatabase) -> list[str]:
    """Everyone who runs this deployment, as ids.

    The same reading of "staff" `admin_stats` counts: a platform role that is
    not `none`. Suspended accounts are excluded — somebody whose access has
    been taken away is not somebody to page.
    """
    rows = await db.users.find(
        {
            "platformRole": {"$nin": ["none", None]},
            "$or": [{"status": "active"}, {"status": {"$exists": False}}],
        },
        {"_id": 1},
    ).to_list(length=500)
    return [row["_id"] for row in rows]
