"""Platform-wide user administration.

Family roles stay on `/family/members`; these routes manage the account around
those memberships: whether it may sign in, staff access, credentials, and the
rare deletion of an unowned staff account. Every operation is intentionally
admin-only through the dedicated `user:manage` permission.
"""

from datetime import datetime, timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, BackgroundTasks, Depends, Query, status
from pydantic import EmailStr, Field

from app.deps import AUTHENTICATED, Db, require
from app.errors import AppError, BadRequest, Conflict, Forbidden, NotFound
from app.models.auth import Principal
from app.models.common import Model, now
from app.repos import (
    devices,
    memberships,
    plans,
    platform_roles,
    subscriptions,
    user_directory,
    user_history,
    users,
)
from app.routers.auth import send_verification
from app.routers.billing import GrantIn, grant
from app.security import owner_guard, passwords, tokens
from app.security.permissions import principal_can
from app.security.rate_limit import FORGOT_PER_ACCOUNT, VERIFY_RESEND_PER_ACCOUNT, limiter
from app.services import mail
from app.services.entitlements import FREE_PLAN, plans_for_families
from app.settings import settings

router = APIRouter(prefix="/admin/users", tags=["admin users"], dependencies=[AUTHENTICATED])

CanManageUsers = Annotated[Principal, Depends(require("user:manage"))]
AccountStatus = Literal["active", "suspended"]
OnboardingStatus = Literal["pending", "completed", "blocked"]
MembershipRole = Literal["owner", "parent", "caregiver", "child", "student"]

#: Longer than the half hour of "Forgot password": nobody is waiting at the
#: screen for a link an administrator sent.
LINK_TTL = timedelta(hours=24)
INVITE_TTL = timedelta(hours=72)
MAX_AT_ONCE = 100


class MembershipOut(Model):
    family_id: str = Field(alias="familyId")
    family_name: str = Field(alias="familyName")
    role: str
    #: What this family is actually on. Carried here so an operator looking at a
    #: person can see and change their plan without going to Billing and
    #: guessing which family name belongs to the email in front of them.
    plan_id: str = Field(default="free", alias="planId")
    plan_name: str = Field(default="Free", alias="planName")
    #: Whether a paid plan is being honoured — an expired grant is not.
    live: bool = False
    ends_at: datetime | None = Field(default=None, alias="endsAt")


class ChildOut(Model):
    id: str
    name: str
    birth_year: int | None = Field(default=None, alias="birthYear")


class UserOut(Model):
    id: str
    email: str
    display_name: str | None = Field(default=None, alias="displayName")
    avatar_seed: str = Field(alias="avatarSeed")
    platform_role: str = Field(default="none", alias="platformRole")
    status: AccountStatus = "active"
    memberships: list[MembershipOut] = Field(default_factory=list)
    active_session_count: int = Field(default=0, alias="activeSessionCount")
    #: Browsers this account has turned notifications on in. A count rather than
    #: a flag: one person may hold several, and they do not all agree.
    notified_browser_count: int = Field(default=0, alias="notifiedBrowserCount")
    created_at: str | None = Field(default=None, alias="createdAt")
    updated_at: str | None = Field(default=None, alias="updatedAt")
    last_login_at: str | None = Field(default=None, alias="lastLoginAt")
    is_you: bool = Field(default=False, alias="isYou")
    onboarding_status: OnboardingStatus = Field(alias="onboardingStatus")
    email_confirmed: bool = Field(default=False, alias="emailConfirmed")
    last_active_at: str | None = Field(default=None, alias="lastActiveAt")
    children: list[ChildOut] = Field(default_factory=list)
    #: The history row of the change just made, when it can be undone.
    undo_ids: list[str] = Field(default_factory=list, alias="undoIds")
    #: Whether an invitation went out, when this account was just invited.
    invite_sent: bool | None = Field(default=None, alias="inviteSent")


class StatsOut(Model):
    total: int
    active: int
    suspended: int
    staff: int
    pending_onboarding: int = Field(alias="pendingOnboarding")
    completed_onboarding: int = Field(alias="completedOnboarding")
    blocked_onboarding: int = Field(alias="blockedOnboarding")


class UsersOut(Model):
    users: list[UserOut]
    page: int
    page_size: int = Field(alias="pageSize")
    total: int
    pages: int
    stats: StatsOut


class CreateUserIn(Model):
    email: EmailStr
    display_name: str | None = Field(default=None, max_length=80, alias="displayName")
    #: Left out, the person is emailed a link to choose their own.
    password: str | None = Field(default=None, min_length=8, max_length=200)
    platform_role: str = Field(min_length=1, max_length=50, alias="platformRole")


class UpdateUserIn(Model):
    email: EmailStr | None = None
    display_name: str | None = Field(default=None, max_length=80, alias="displayName")
    platform_role: str | None = Field(
        default=None, min_length=1, max_length=50, alias="platformRole"
    )
    status: AccountStatus | None = None
    #: Why, when suspending. For the team's history only.
    reason: str | None = Field(default=None, max_length=200)


class PasswordIn(Model):
    password: str = Field(min_length=8, max_length=200)


class ConvertToStaffIn(Model):
    platform_role: str = Field(default="admin", min_length=1, max_length=50, alias="platformRole")


class MembershipRoleIn(Model):
    role: MembershipRole


class OverviewOut(Model):
    parents: int
    children: int
    staff: int
    needs: dict[str, int]


class ChildPlayOut(ChildOut):
    family_id: str = Field(alias="familyId")
    last_played_at: datetime | None = Field(default=None, alias="lastPlayedAt")


class OtherParentOut(Model):
    id: str
    family_id: str = Field(alias="familyId")
    name: str
    role: str


class ChangeOut(Model):
    id: str
    action: str
    at: datetime
    by: str | None = None
    user_id: str | None = Field(default=None, alias="userId")
    #: Absent once the account is deleted.
    person: str | None = None
    family: str | None = None
    before: str | None = None
    after: str | None = None
    facts: dict[str, Any] = Field(default_factory=dict)
    can_undo: bool = Field(alias="canUndo")
    undone: bool


class HistoryOut(Model):
    changes: list[ChangeOut]
    #: Pass back as `before` for the next page; absent on the last one.
    next: datetime | None = None


class PersonOut(Model):
    user: UserOut
    children: list[ChildPlayOut]
    other_parents: list[OtherParentOut] = Field(alias="otherParents")
    history: list[ChangeOut]


class UndoIn(Model):
    ids: list[str] = Field(min_length=1, max_length=MAX_AT_ONCE)


class BulkIn(Model):
    user_ids: list[str] = Field(min_length=1, max_length=MAX_AT_ONCE, alias="userIds")
    action: Literal["plan", "suspend", "confirm"]
    plan_id: str | None = Field(default=None, alias="planId")
    #: Zero never ends.
    months: int = Field(default=1, ge=0, le=120)
    reason: str | None = Field(default=None, max_length=200)


class BulkResult(Model):
    id: str
    ok: bool
    error: str | None = None
    code: str | None = None


class BulkOut(Model):
    results: list[BulkResult]
    undo_ids: list[str] = Field(default_factory=list, alias="undoIds")


class EmailOut(Model):
    sent: bool


def _iso(value) -> str | None:
    return value.isoformat() if value else None


def _out(row: dict, current_id: str) -> UserOut:
    onboarding_status: OnboardingStatus = (
        "blocked"
        if row.get("status") == "suspended"
        else "completed"
        if row.get("lastLoginAt")
        else "pending"
    )
    return UserOut(
        id=row["_id"],
        email=row["email"],
        displayName=row.get("displayName"),
        avatarSeed=row.get("avatarSeed") or row["_id"],
        platformRole=row.get("platformRole", "none"),
        status=row.get("status", "active"),
        memberships=row.get("memberships", []),
        activeSessionCount=row.get("activeSessionCount", 0),
        notifiedBrowserCount=row.get("notifiedBrowserCount", 0),
        createdAt=_iso(row.get("createdAt")),
        updatedAt=_iso(row.get("updatedAt")),
        lastLoginAt=_iso(row.get("lastLoginAt")),
        isYou=row["_id"] == current_id,
        onboardingStatus=onboarding_status,
        emailConfirmed=row.get("emailVerifiedAt") is not None,
        lastActiveAt=_iso(row.get("lastActiveAt")),
        children=row.get("children", []),
        undoIds=row.get("undoIds", []),
        inviteSent=row.get("inviteSent"),
    )


async def _full_user(db: Db, user_id: str) -> dict | None:
    row = await users.by_id(db, user_id)
    if not row:
        return None
    row["avatarSeed"] = await users.ensure_avatar_seed(db, user_id)
    member_rows = await memberships.for_user(db, user_id)
    family_ids = [item["familyId"] for item in member_rows]
    family_rows = (
        await db.families.find({"_id": {"$in": family_ids}}).to_list(length=50)
        if family_ids else []
    )
    names = {item["_id"]: item.get("name", "") for item in family_rows}
    # The plan too, so a row refreshed after an edit does not fall back to the
    # schema's "Free" default and contradict the list it was opened from.
    plan_of = await plans_for_families(db, family_ids)
    row["memberships"] = [
        {
            "familyId": item["familyId"],
            "familyName": names.get(item["familyId"], ""),
            "role": item["role"],
            **plan_of.get(
                item["familyId"], {"planId": "free", "planName": "Free", "live": False, "endsAt": None}
            ),
        }
        for item in member_rows
    ]
    children = await user_directory.children_of(db, family_ids)
    row["children"] = [child for family_id in family_ids for child in children.get(family_id, [])]
    row["lastActiveAt"] = (await user_directory.last_active(db, [user_id])).get(user_id)
    row["notifiedBrowserCount"] = await db.push_tokens.count_documents(
        {"userId": row["_id"], "disabledAt": None}
    )
    row["activeSessionCount"] = await db.devices.count_documents(
        {"userId": user_id, "revokedAt": None, "refreshHash": {"$type": "string"}}
    )
    return row


@router.get("")
async def listing(
    db: Db,
    p: CanManageUsers,
    q: Annotated[str, Query(max_length=100)] = "",
    account_status: Annotated[AccountStatus | None, Query(alias="status")] = None,
    role: Annotated[str | None, Query(max_length=30)] = None,
    onboarding: Annotated[OnboardingStatus | None, Query()] = None,
    group: Annotated[user_directory.Group | None, Query()] = None,
    need: Annotated[user_directory.Need | None, Query()] = None,
    plan: Annotated[str | None, Query(max_length=50)] = None,
    sort: Annotated[user_directory.Sort, Query()] = "newest",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(alias="pageSize", ge=5, le=100)] = 25,
) -> UsersOut:
    rows, total = await users.list_for_admin(
        db, query=q, status=account_status, role=role, onboarding=onboarding,
        group=group, need=need, plan=plan, sort=sort, page=page, page_size=page_size,
    )
    for row in rows:
        row["avatarSeed"] = row.get("avatarSeed") or await users.ensure_avatar_seed(db, row["_id"])
    stats = await users.admin_stats(db)
    return UsersOut(
        users=[_out(row, p.subject_id) for row in rows],
        page=page,
        pageSize=page_size,
        total=total,
        pages=max(1, (total + page_size - 1) // page_size),
        stats=StatsOut(**stats),
    )


@router.get("/overview")
async def overview(db: Db, p: CanManageUsers) -> OverviewOut:
    return OverviewOut(**await user_directory.overview(db))


@router.get("/history")
async def history(db: Db, p: CanManageUsers, before: datetime | None = None) -> HistoryOut:
    rows = await user_history.recent(db, before=before)
    return HistoryOut(
        changes=await _changes(db, p, rows),
        next=rows[-1]["at"] if len(rows) == user_history.PAGE else None,
    )


@router.post("/history/undo")
async def undo(body: UndoIn, db: Db, p: CanManageUsers) -> BulkOut:
    return BulkOut(results=[await _try(row_id, _undo(db, p, row_id)) for row_id in dict.fromkeys(body.ids)])


@router.post("/bulk")
async def change_many(body: BulkIn, db: Db, p: CanManageUsers, tasks: BackgroundTasks) -> BulkOut:
    """One change to several people. Each on its own: one refusal does not stop the rest."""
    undo_ids: list[str] = []
    ids = list(dict.fromkeys(body.user_ids))
    if body.action == "plan":
        _may_operate(p)
        if not body.plan_id or not await plans.by_id(db, body.plan_id):
            raise BadRequest("Choose a plan.", "unknown_plan")
        given: set[str] = set()

        async def change(user_id: str) -> None:
            await _account(db, p, user_id)
            held = await memberships.for_user(db, user_id)
            if not held:
                raise Conflict("This person is not in a family.", "no_family")
            # Two parents of one family are one plan, given once.
            if held[0]["familyId"] not in given:
                undo_ids.append(await _give_plan(db, p, tasks, user_id, held[0]["familyId"], body))
                given.add(held[0]["familyId"])
    elif body.action == "suspend":
        async def change(user_id: str) -> None:
            undo_ids.extend(await _apply_update(db, p, user_id, UpdateUserIn(status="suspended", reason=body.reason)))
    else:
        async def change(user_id: str) -> None:
            if not await _confirm(db, p, user_id):
                raise AppError(502, "email_not_sent", "The email could not be sent.")
    results = [await _try(user_id, change(user_id)) for user_id in ids]
    return BulkOut(results=results, undoIds=undo_ids)


@router.get("/{user_id}")
async def person(user_id: str, db: Db, p: CanManageUsers) -> PersonOut:
    """Everything the panel shows about one person."""
    row = await _full_user(db, user_id)
    if not row:
        raise NotFound("No such user account.")
    family_ids = [item["familyId"] for item in row["memberships"]]
    children = [
        {**child, "familyId": family_id, "lastPlayedAt": await user_directory.last_played(db, family_id, child["id"])}
        for family_id, kids in (await user_directory.children_of(db, family_ids)).items()
        for child in kids
    ]
    others = await db.memberships.find(
        {"familyId": {"$in": family_ids}, "userId": {"$ne": user_id}}
    ).to_list(length=50)
    names = await _names(db, [item["userId"] for item in others])
    rows = await user_history.recent(db, user_id=user_id, family_ids=family_ids)
    return PersonOut(
        user=_out(row, p.subject_id),
        children=children,
        otherParents=[
            {
                "id": item["userId"], "familyId": item["familyId"],
                "name": names[item["userId"]], "role": item.get("role", "parent"),
            }
            for item in others if item["userId"] in names
        ],
        history=await _changes(db, p, rows),
    )


async def _names(db: Db, user_ids: list[str | None]) -> dict[str, str]:
    people = db.users.find({"_id": {"$in": [i for i in user_ids if i]}}, {"displayName": 1, "email": 1})
    return {row["_id"]: row.get("displayName") or row["email"] async for row in people}


async def _changes(db: Db, p: Principal, rows: list[dict]) -> list[ChangeOut]:
    names = await _names(db, [i for row in rows for i in (row["by"], row["userId"])])
    family_ids = [row["familyId"] for row in rows if row["familyId"]]
    families = {
        row["_id"]: row.get("name", "")
        async for row in db.families.find({"_id": {"$in": family_ids}}, {"name": 1})
    }

    def shown(row: dict, key: str) -> str | None:
        value = row[key]
        return value.get("name") if isinstance(value, dict) else value

    def can_undo(row: dict) -> bool:
        gone = row["userId"] not in names if row["action"] != "plan" else row["familyId"] not in families
        return (
            row["action"] in UNDOABLE and not row["undoneAt"] and not gone
            and (row["action"] != "plan" or principal_can(p, "system:write"))
        )

    return [
        ChangeOut(
            id=row["_id"], action=row["action"], at=row["at"], by=names.get(row["by"]),
            userId=row["userId"] if row["userId"] in names else None,
            person=names.get(row["userId"]), family=families.get(row["familyId"]),
            before=shown(row, "before"), after=shown(row, "after"), facts=row["facts"],
            canUndo=can_undo(row), undone=bool(row["undoneAt"]),
        )
        for row in rows
    ]


async def _try(item_id: str, change) -> BulkResult:
    try:
        await change
    except AppError as refused:
        return BulkResult(id=item_id, ok=False, error=refused.message, code=refused.code)
    return BulkResult(id=item_id, ok=True)


async def _account(db: Db, p: Principal, user_id: str) -> dict:
    """An account this administrator may act on."""
    target = await users.by_id(db, user_id)
    owner_guard.guard_account(p, target)
    if not target:
        raise NotFound("No such user account.")
    return target


def _may_operate(p: Principal) -> None:
    """Plans need the same right here as on the Billing page."""
    if not principal_can(p, "system:write"):
        raise Forbidden("This account cannot change plans.", "plans_not_allowed")


async def _send_password_link(db: Db, user: dict, *, invite: bool) -> bool:
    token, token_hash = tokens.new_refresh_token()
    life = INVITE_TTL if invite else LINK_TTL
    await users.set_reset_token(db, user["_id"], token_hash, now() + life)
    hours = int(life.total_seconds() // 3600)
    link = f"{settings().app_base_url}/reset?token={token}"
    subject, opening = (
        ("Your invitation to help run Koda", "You have been invited to join the Koda team.")
        if invite
        else ("Choose a new Koda password", "The Koda team sent you this link to choose a new password.")
    )
    return await mail.send(
        user["email"],
        subject,
        (
            f"{opening}\n\nOpen this link to choose your password:\n{link}\n\n"
            f"The link works once and expires in {hours} hours.\n\n"
            "If you did not expect this, you can ignore this message."
        ),
    )


async def _confirm(db: Db, p: Principal, user_id: str) -> bool:
    target = await _account(db, p, user_id)
    if target.get("emailVerifiedAt"):
        raise Conflict("This email is already confirmed.", "already_confirmed")
    if target.get("status", "active") == "suspended":
        raise Conflict("Let this person back in before sending a link.", "account_suspended")
    await limiter.hit(db, "verify:email", target["email"], VERIFY_RESEND_PER_ACCOUNT)
    sent = await send_verification(db, target)
    if sent:
        await user_history.record(db, "confirmLink", by=p.subject_id, user_id=user_id)
    return sent


async def _give_plan(
    db: Db, p: Principal, tasks: BackgroundTasks, user_id: str, family_id: str, body: BulkIn
) -> str:
    """Billing's own grant, with the row it replaced kept so it can come back."""
    held = await subscriptions.for_family(db, family_id)
    was = (await plans_for_families(db, [family_id]))[family_id]["planName"]
    await grant(family_id, GrantIn(planId=body.plan_id, months=body.months), db, p, tasks)
    given = await subscriptions.for_family(db, family_id)
    plan = await plans.by_id(db, body.plan_id)
    return await user_history.record(
        db, "plan", by=p.subject_id, user_id=user_id, family_id=family_id,
        before={"name": was, "row": held},
        after={"name": plan.get("name", plan["_id"]), "updatedAt": given["updatedAt"]},
        # Nothing to say about how long the free plan lasts.
        months=None if body.plan_id == FREE_PLAN else body.months,
    )


UNDOABLE = ("plan", "role", "status")


async def _undo(db: Db, p: Principal, row_id: str) -> None:
    """Put back what one change replaced, unless something newer changed it again."""
    row = await user_history.by_id(db, row_id)
    if not row or row["action"] not in UNDOABLE:
        raise NotFound("This change cannot be undone.")
    if row["action"] == "plan":
        _may_operate(p)
    if not await user_history.claim_undo(db, row_id):
        raise Conflict("This change was already undone.", "already_undone")
    changed = Conflict("This was changed again since. Change it in the person's panel.", "changed_since")
    try:
        if row["action"] == "plan":
            await _account(db, p, row["userId"])
            held = await subscriptions.for_family(db, row["familyId"])
            if not held or held.get("updatedAt") != row["after"]["updatedAt"]:
                raise changed
            if row["before"]["row"]:
                await db.subscriptions.replace_one({"_id": row["familyId"]}, row["before"]["row"])
            else:
                await db.subscriptions.delete_one({"_id": row["familyId"]})
            return
        target = await _account(db, p, row["userId"])
        field, default = ("platformRole", "none") if row["action"] == "role" else ("status", "active")
        if target.get(field, default) != row["after"]:
            raise changed
        patch = {"platformRole" if row["action"] == "role" else "status": row["before"]}
        await _apply_update(db, p, row["userId"], UpdateUserIn(**patch), log=False)
    except AppError:
        await user_history.release_undo(db, row_id)
        raise


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_user(body: CreateUserIn, db: Db, p: CanManageUsers) -> UserOut:
    if await users.by_email(db, body.email):
        raise Conflict("That email already has an account.", "email_taken")
    if body.platform_role == "none" or not await platform_roles.by_id(db, body.platform_role):
        raise Conflict("Choose an existing platform role.", "unknown_platform_role")
    owner_guard.guard_account(p, None, body.platform_role)
    row = await users.create(
        db,
        body.email,
        passwords.hash_password(body.password) if body.password else None,
        platform_role=body.platform_role,
        display_name=body.display_name,
        # The invitation link is what proves the address.
        email_verified=body.password is not None,
    )
    row["memberships"] = []
    row["activeSessionCount"] = 0
    row["notifiedBrowserCount"] = 0
    sent = None if body.password else await _send_password_link(db, row, invite=True)
    await user_history.record(
        db, "invited", by=p.subject_id, user_id=row["_id"], after=body.platform_role, sent=sent
    )
    row["inviteSent"] = sent
    return _out(row, p.subject_id)


@router.patch("/{user_id}")
async def update_user(user_id: str, body: UpdateUserIn, db: Db, p: CanManageUsers) -> UserOut:
    undo_ids = await _apply_update(db, p, user_id, body)
    row = await _full_user(db, user_id)
    return _out({**row, "undoIds": undo_ids}, p.subject_id)


async def _apply_update(
    db: Db, p: Principal, user_id: str, body: UpdateUserIn, *, log: bool = True
) -> list[str]:
    """Change one account, and say which history rows could take it back."""
    target = await users.by_id(db, user_id)
    owner_guard.guard_account(p, target, body.platform_role)
    if not target:
        raise NotFound("No such user account.")

    patch: dict = {}
    if body.email is not None and body.email.lower() != target["email"]:
        existing = await users.by_email(db, body.email)
        if existing and existing["_id"] != user_id:
            raise Conflict("That email already has an account.", "email_taken")
        patch["email"] = body.email.lower()
    if body.display_name is not None:
        patch["displayName"] = body.display_name.strip() or None

    current_role = target.get("platformRole", "none")
    current_status = target.get("status", "active")
    next_role = body.platform_role or current_role
    next_status = body.status or current_status

    if user_id == p.subject_id and next_status != current_status:
        raise Conflict(
            "You cannot change your own account status.",
            "cannot_change_self_access",
        )

    if body.platform_role is not None and body.platform_role != current_role:
        if body.platform_role != "none" and not await platform_roles.by_id(db, body.platform_role):
            raise Conflict("Choose an existing platform role.", "unknown_platform_role")
        patch["platformRole"] = body.platform_role

    removes_active_admin = (
        current_role in owner_guard.ADMIN_ROLES
        and current_status == "active"
        and (next_role not in owner_guard.ADMIN_ROLES or next_status != "active")
    )
    if removes_active_admin and await users.active_admin_count(db) <= 1:
        raise Conflict("At least one active administrator must remain.", "last_active_admin")

    if body.status is not None and body.status != current_status:
        patch["status"] = body.status

    if patch:
        await users.update_account(db, user_id, patch)
    if body.platform_role is not None and body.platform_role != current_role:
        await devices.revoke_all_for_user(db, user_id)
    if body.status == "suspended" and body.status != current_status:
        await devices.revoke_all_for_user(db, user_id)
    if not log:
        return []
    undo_ids = []
    if "platformRole" in patch:
        undo_ids.append(await user_history.record(
            db, "role", by=p.subject_id, user_id=user_id, before=current_role, after=next_role
        ))
    if "status" in patch:
        undo_ids.append(await user_history.record(
            db, "status", by=p.subject_id, user_id=user_id, before=current_status, after=next_status,
            reason=(body.reason or "").strip() or None,
        ))
    # Says that it changed and not from what: an old email is not ours to keep.
    if {"email", "displayName"} & patch.keys():
        await user_history.record(db, "details", by=p.subject_id, user_id=user_id)
    return undo_ids


@router.patch("/{user_id}/memberships/{family_id}")
async def update_membership_role(
    user_id: str,
    family_id: str,
    body: MembershipRoleIn,
    db: Db,
    p: CanManageUsers,
) -> UserOut:
    target = await users.by_id(db, user_id)
    owner_guard.guard_account(p, target)
    membership = await memberships.get(db, user_id, family_id)
    if not target or not membership:
        raise NotFound("No such family membership for this user.")

    current_role = membership.get("role", "parent")
    if current_role == "owner" and body.role != "owner":
        raise Conflict(
            "Transfer family ownership before changing the owner's role.",
            "cannot_demote_owner",
        )
    if current_role != "owner" and body.role == "owner":
        raise Conflict(
            "Ownership must be transferred so the family keeps exactly one owner.",
            "ownership_requires_transfer",
        )
    if body.role != current_role:
        await memberships.set_role(db, user_id, family_id, body.role)
        await devices.revoke_all_for_user(db, user_id)
        await user_history.record(
            db, "familyRole", by=p.subject_id, user_id=user_id, family_id=family_id,
            before=current_role, after=body.role,
        )

    row = await _full_user(db, user_id)
    return _out(row, p.subject_id)


@router.post("/{user_id}/convert-to-staff")
async def convert_to_staff(
    user_id: str, body: ConvertToStaffIn, db: Db, p: CanManageUsers
) -> UserOut:
    """Turn a family member into a staff account.

    Sign-in lets family membership win over a platform role, so setting
    `platformRole` on someone who still belongs to a family never reaches the
    admin menu. Staff access therefore means leaving the family: memberships
    are removed here, and a family's owner has to hand ownership over first.
    """
    target = await users.by_id(db, user_id)
    owner_guard.guard_account(p, target, body.platform_role)
    if not target:
        raise NotFound("No such user account.")
    if body.platform_role == "none" or not await platform_roles.by_id(db, body.platform_role):
        raise Conflict("Choose an existing platform role.", "unknown_platform_role")
    held = await memberships.for_user(db, user_id)
    if any(item["role"] == "owner" for item in held):
        raise Conflict(
            "This person owns a family. Transfer ownership before making them staff.",
            "user_owns_family",
        )
    for item in held:
        await memberships.remove(db, user_id, item["familyId"])
    if target.get("platformRole", "none") != body.platform_role:
        await users.update_account(db, user_id, {"platformRole": body.platform_role})
    await devices.revoke_all_for_user(db, user_id)
    # Not one Undo can take back: the family membership is gone with it.
    await user_history.record(db, "movedToStaff", by=p.subject_id, user_id=user_id, after=body.platform_role)
    return _out(await _full_user(db, user_id), p.subject_id)


@router.post("/{user_id}/password", status_code=status.HTTP_204_NO_CONTENT)
async def reset_password(user_id: str, body: PasswordIn, db: Db, p: CanManageUsers) -> None:
    owner_guard.guard_account(p, await users.by_id(db, user_id))
    if not await users.set_password(db, user_id, passwords.hash_password(body.password)):
        raise NotFound("No such user account.")
    await devices.revoke_all_for_user(db, user_id)
    await user_history.record(db, "password", by=p.subject_id, user_id=user_id)


@router.post("/{user_id}/password-link")
async def send_password_link(user_id: str, db: Db, p: CanManageUsers) -> EmailOut:
    """Email a link to choose a new password, so no administrator ever knows it."""
    target = await _account(db, p, user_id)
    if target.get("status", "active") == "suspended":
        raise Conflict("Let this person back in before sending a link.", "account_suspended")
    await limiter.hit(db, "forgot:email", target["email"], FORGOT_PER_ACCOUNT)
    invite = not target.get("lastLoginAt") and target.get("platformRole", "none") != "none"
    sent = await _send_password_link(db, target, invite=invite)
    if sent:
        await user_history.record(db, "passwordLink", by=p.subject_id, user_id=user_id)
    return EmailOut(sent=sent)


@router.post("/{user_id}/confirm-link")
async def send_confirm_link(user_id: str, db: Db, p: CanManageUsers) -> EmailOut:
    return EmailOut(sent=await _confirm(db, p, user_id))


@router.post("/{user_id}/sign-out", status_code=status.HTTP_204_NO_CONTENT)
async def sign_out_everywhere(user_id: str, db: Db, p: CanManageUsers) -> None:
    await _account(db, p, user_id)
    await devices.revoke_all_for_user(db, user_id)
    await user_history.record(db, "signedOut", by=p.subject_id, user_id=user_id)


@router.delete("/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_user(user_id: str, db: Db, p: CanManageUsers) -> None:
    target = await users.by_id(db, user_id)
    owner_guard.guard_account(p, target)
    if not target:
        raise NotFound("No such user account.")
    if user_id == p.subject_id:
        raise Conflict("You cannot delete the account you are using.", "cannot_delete_self")
    if await memberships.for_user(db, user_id):
        raise Conflict(
            "This account belongs to a family. Suspend it here or remove its membership first.",
            "user_has_family",
        )
    if (
        target.get("platformRole") in owner_guard.ADMIN_ROLES
        and target.get("status", "active") == "active"
        and await users.active_admin_count(db) <= 1
    ):
        raise Conflict("At least one active administrator must remain.", "last_active_admin")
    if not await users.delete_account(db, user_id):
        raise NotFound("No such user account.")
    await user_history.record(db, "deleted", by=p.subject_id)
