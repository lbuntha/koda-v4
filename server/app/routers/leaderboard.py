"""The leaderboard's privacy boundary.

Phase 1 intentionally has no ranking endpoint. It exposes only the private
consent document to the learner's family. A missing document reads as off, and
publishing requires both an eligible adult/self-managed student and an explicit
confirmation in this request.
"""

from datetime import timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request
from pymongo.errors import DuplicateKeyError

from app import notify_i18n
from app.deps import AUTHENTICATED, Db, require
from app.errors import Conflict, Forbidden, NotFound, Unauthorized
from app.models.auth import Principal
from app.models.common import now
from app.models.leaderboard import (
    BuddiesOut,
    BuddyAcceptIn,
    BuddyCodeIn,
    BuddyInviteOut,
    BuddyInviterOut,
    BuddyOut,
    FriendNameIn,
    LeaderboardOut,
    LeaderboardPrivacyIn,
    LeaderboardPrivacyOut,
    LeaderboardRow,
)
from app.repos import buddies, leaderboard_privacy, learners
from app.security.policy import canonical_role
from app.security.rate_limit import FRIEND_LINK_PER_IP, JOIN_CODE_PER_VALUE, limiter
from app.services import leaderboard as leaderboard_service
from app.services import push, sharing
from app.services.codes import hash_buddy_code, new_buddy_code

router = APIRouter(prefix="/leaderboard", tags=["leaderboard"], dependencies=[AUTHENTICATED])

CanReadLearner = Annotated[Principal, Depends(require("learner:read"))]
CanConsent = Annotated[Principal, Depends(require("leaderboard:consent"))]
CanManageBuddies = Annotated[Principal, Depends(require("buddy:manage"))]

# Long enough for the other parent to answer when they next look at their phone.
# A link alone connects nobody: the inviting family still says yes.
BUDDY_INVITE_TTL = timedelta(days=7)
FRIEND_REQUEST = "family.friend_request"
LEADERBOARD_SIZE = 20
MANAGERS = frozenset({"owner", "parent", "student"})


def _may_target(p: Principal, learner_id: str) -> bool:
    """A learner session can name itself only; adults are family-scoped."""
    return not p.learner_id or p.learner_id == learner_id


def _out(learner_id: str, row: dict | None) -> LeaderboardPrivacyOut:
    if not row:
        return LeaderboardPrivacyOut(
            learnerId=learner_id,
            sharingEnabled=False,
            visibility="private",
            nickname=None,
            consentedAt=None,
            revokedAt=None,
            friendName=sharing.made_up_name(learner_id),
        )
    consented = row.get("consentedAt")
    revoked = row.get("revokedAt")
    return LeaderboardPrivacyOut(
        learnerId=learner_id,
        sharingEnabled=row.get("sharingEnabled") is True,
        visibility=leaderboard_privacy.visibility_of(row),
        nickname=row.get("nickname"),
        consentedAt=consented.isoformat() if consented else None,
        revokedAt=revoked.isoformat() if revoked else None,
        cheersFrom=sharing.cheers_from(row),
        friendName=row["nickname"] if leaderboard_privacy.shows_name(row) else sharing.made_up_name(learner_id),
    )


async def _learner_or_404(db: Db, p: Principal, learner_id: str) -> dict:
    if p.family_id is None or not _may_target(p, learner_id):
        raise NotFound("No such learner.")
    row = await learners.by_id(db, learner_id, p.family_id)
    if not row:
        # A 404 for another family as well as a made-up id prevents this route
        # from becoming a learner-directory oracle.
        raise NotFound("No such learner.")
    return row


async def _managed_learner_or_404(db: Db, p: Principal, learner_id: str) -> dict:
    row = await _learner_or_404(db, p, learner_id)
    if canonical_role(p.role) not in MANAGERS:
        raise Forbidden("A parent or self-managed student must manage buddy connections.")
    return row


def _caller_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


async def _friend_identity(db: Db, family_id: str, learner_id: str) -> tuple[str, str | None, bool]:
    """The name, character and star sharing a child's friends may see; never the real name."""
    privacy = await leaderboard_privacy.get(db, family_id, learner_id)
    shares_stars = bool(privacy and privacy.get("sharingEnabled") is True)
    if not leaderboard_privacy.shows_name(privacy):
        return sharing.made_up_name(learner_id), None, shares_stars
    peer = await learners.by_id(db, learner_id, family_id)
    return privacy["nickname"], (peer or {}).get("avatarSeed"), shares_stars


def _status_for(relationship: dict, learner_id: str) -> str:
    if learner_id in (relationship.get("blockedBy") or []):
        return "blocked"
    if relationship["status"] == "pending":
        return "waiting" if relationship.get("requestedBy") == learner_id else "asking"
    return "accepted"


async def _buddy_out(db: Db, relationship: dict, learner_id: str) -> BuddyOut:
    other = next(
        participant
        for participant in relationship["participants"]
        if participant["learnerId"] != learner_id
    )
    nickname, avatar_seed, shared = await _friend_identity(db, other["familyId"], other["learnerId"])
    since = relationship.get("acceptedAt") or relationship["updatedAt"]
    return BuddyOut(
        relationshipId=relationship["_id"],
        nickname=nickname,
        avatarSeed=avatar_seed,
        sharingEnabled=shared,
        connectedAt=since.isoformat(),
        status=_status_for(relationship, learner_id),
    )


async def _tell_inviter(db: Db, relationship: dict, inviter: dict) -> None:
    """The inviting parent's notice that somebody used their link."""
    family_id, learner_id = inviter["familyId"], inviter["learnerId"]
    child = await learners.by_id(db, learner_id, family_id)
    asking = await _buddy_out(db, relationship, learner_id)
    language = await notify_i18n.language_of_family(db, family_id)
    values = {"friend": asking.nickname, "learner": (child or {}).get("displayName") or "Your child"}
    title, body = await push.wording(db, FRIEND_REQUEST, values, family_id=family_id, language=language)
    await push.send(
        db,
        to=push.Recipient(family_id=family_id),
        kind=FRIEND_REQUEST,
        title=title,
        body=body,
        path=f"/friends/{learner_id}",
        tag=f"friend:{relationship['_id']}",
    )


async def _ranked_rows(
    db: Db,
    visible: list[dict],
    own_learner_id: str,
    week_start,
    week_end,
) -> list[LeaderboardRow]:
    """Rank everyone, then return the top 20 plus the viewer when below it."""
    subjects = [(row["familyId"], row["learnerId"]) for row in visible]
    scores = await leaderboard_service.weekly_stars(db, subjects, week_start, week_end)
    visible.sort(
        key=lambda row: (
            -scores[(row["familyId"], row["learnerId"])],
            row["nickname"].casefold(),
            row["learnerId"],
        )
    )
    ranked = [
        LeaderboardRow(
            rank=index,
            isYou=row["learnerId"] == own_learner_id,
            nickname=row["nickname"],
            avatarSeed=row.get("avatarSeed"),
            weeklyStars=scores[(row["familyId"], row["learnerId"])],
        )
        for index, row in enumerate(visible, start=1)
    ]
    top = ranked[:LEADERBOARD_SIZE]
    mine = next((row for row in ranked[LEADERBOARD_SIZE:] if row.is_you), None)
    return [*top, mine] if mine else top


@router.get("/privacy/{learner_id}")
async def privacy(learner_id: str, db: Db, p: CanReadLearner) -> LeaderboardPrivacyOut:
    await _learner_or_404(db, p, learner_id)
    return _out(learner_id, await leaderboard_privacy.get(db, p.family_id, learner_id))


@router.patch("/privacy/{learner_id}")
async def change_privacy(
    learner_id: str,
    body: LeaderboardPrivacyIn,
    db: Db,
    p: CanConsent,
) -> LeaderboardPrivacyOut:
    await _learner_or_404(db, p, learner_id)

    # Permission exceptions can tune ordinary family work; consent is narrower.
    # A managed child cannot approve themselves and a caregiver cannot be made a
    # privacy decision-maker by an unrelated custom grant.
    if canonical_role(p.role) not in MANAGERS:
        raise Forbidden("A parent or self-managed student must confirm leaderboard sharing.")

    row = await leaderboard_privacy.set_sharing(
        db,
        family_id=p.family_id,
        learner_id=learner_id,
        visibility=body.visibility,
        nickname=body.nickname,
        actor_id=p.subject_id,
        actor_role=canonical_role(p.role),
        cheers_from=body.cheers_from,
    )
    return _out(learner_id, row)


@router.patch("/friend-name/{learner_id}")
async def change_friend_name(
    learner_id: str, body: FriendNameIn, db: Db, p: CanConsent
) -> LeaderboardPrivacyOut:
    await _managed_learner_or_404(db, p, learner_id)
    current = await leaderboard_privacy.get(db, p.family_id, learner_id)
    if leaderboard_privacy.visibility_of(current) == "public" and not sharing.is_picked(body.nickname):
        # The same name is on the public board, where only picked names appear.
        raise Conflict("Pick a name from the list while your child is on the public board.", "picked_name_only")
    row = await leaderboard_privacy.set_friend_name(
        db, family_id=p.family_id, learner_id=learner_id, nickname=body.nickname
    )
    return _out(learner_id, row)


@router.get("/buddies/{learner_id}")
async def list_buddies(learner_id: str, db: Db, p: CanReadLearner) -> BuddiesOut:
    await _learner_or_404(db, p, learner_id)
    rows = await buddies.accepted_for(db, learner_id)
    out = BuddiesOut(buddies=[await _buddy_out(db, row, learner_id) for row in rows])
    if canonical_role(p.role) in MANAGERS:
        for row in await buddies.undecided_for(db, learner_id):
            friend = await _buddy_out(db, row, learner_id)
            getattr(out, friend.status).append(friend)
    return out


@router.get("/buddies/{learner_id}/invites")
async def list_buddy_invites(
    learner_id: str, db: Db, p: CanManageBuddies
) -> dict[str, list[BuddyInviteOut]]:
    await _managed_learner_or_404(db, p, learner_id)
    rows = await buddies.active_invites(db, p.family_id, learner_id, now())
    return {
        "invites": [
            BuddyInviteOut(id=row["_id"], expiresAt=row["expiresAt"].isoformat())
            for row in rows
        ]
    }


@router.post("/buddies/{learner_id}/invites", status_code=201)
async def create_buddy_invite(
    learner_id: str, db: Db, p: CanManageBuddies
) -> BuddyInviteOut:
    await _managed_learner_or_404(db, p, learner_id)
    if await buddies.live_invite_count(db, learner_id) >= buddies.MAX_LIVE_INVITES:
        raise Conflict("Too many links are waiting. Cancel one first.", "too_many_invites")
    expires_at = now() + BUDDY_INVITE_TTL
    # A collision is extraordinarily unlikely, but a privacy code must fail
    # closed rather than return a code whose hash belongs to somebody else.
    for _ in range(3):
        code = new_buddy_code()
        try:
            row = await buddies.create_invite(
                db,
                code_hash=hash_buddy_code(code),
                learner_id=learner_id,
                family_id=p.family_id,
                created_by=p.subject_id,
                expires_at=expires_at,
            )
            return BuddyInviteOut(
                id=row["_id"], code=code, expiresAt=expires_at.isoformat()
            )
        except DuplicateKeyError:
            continue
    raise Conflict("Could not create a buddy code. Try again.", "buddy_code_collision")


@router.delete("/buddies/{learner_id}/invites/{invite_id}", status_code=204)
async def revoke_buddy_invite(
    learner_id: str, invite_id: str, db: Db, p: CanManageBuddies
) -> None:
    await _managed_learner_or_404(db, p, learner_id)
    if not await buddies.revoke_invite(db, invite_id, p.family_id, learner_id):
        raise NotFound("No such buddy invite.")


async def _live_invite_or_401(db: Db, request: Request, code: str) -> tuple[str, dict]:
    """The invitation behind a code, with guessing slowed down; not used up yet."""
    code_hash = hash_buddy_code(code)
    await limiter.hit(db, "buddy:ip", _caller_ip(request), FRIEND_LINK_PER_IP)
    await limiter.hit(db, "buddy:code", code_hash, JOIN_CODE_PER_VALUE)
    invite = await buddies.live_invite(db, code_hash, now())
    if not invite:
        raise Unauthorized("That link or code was used or has ended.", "buddy_invite_invalid")
    return code_hash, invite


@router.post("/buddies/look")
async def look_at_buddy_invite(
    body: BuddyCodeIn, db: Db, p: CanManageBuddies, request: Request
) -> BuddyInviterOut:
    """Who a link is from, so a parent knows what they are saying yes to."""
    _, invite = await _live_invite_or_401(db, request, body.code)
    nickname, avatar_seed, _ = await _friend_identity(db, invite["familyId"], invite["learnerId"])
    return BuddyInviterOut(
        nickname=nickname,
        avatarSeed=avatar_seed,
        ownLearnerId=invite["learnerId"] if invite["familyId"] == p.family_id else None,
    )


@router.post("/buddies/accept", status_code=201)
async def accept_buddy_invite(
    body: BuddyAcceptIn,
    db: Db,
    p: CanManageBuddies,
    request: Request,
) -> BuddyOut:
    """Use a link: the inviting family is asked, and the pair waits for their yes."""
    target = await _managed_learner_or_404(db, p, body.learner_id)
    code_hash, invite = await _live_invite_or_401(db, request, body.code)
    # Checked before the link is used up: a parent tapping their own link must not spend it.
    if invite["learnerId"] == body.learner_id:
        raise Conflict("A child cannot be their own friend.", "buddy_self")
    existing = await buddies.relationship(db, invite["learnerId"], body.learner_id)
    if existing and existing.get("status") == "accepted":
        raise Conflict("These children are already friends.", "already_buddies")
    if existing and existing.get("blockedBy"):
        raise Conflict("This friend cannot be added.", "buddy_unavailable")
    if not await buddies.claim_invite(db, code_hash, body.learner_id, now()):
        raise Unauthorized("That link or code was used or has ended.", "buddy_invite_invalid")
    await limiter.clear(db, "buddy:code", code_hash)

    # Both families sent each other a link: each has already said yes.
    if existing and existing["status"] == "pending" and existing.get("requestedBy") == invite["learnerId"]:
        relationship = await buddies.approve(db, existing["_id"], body.learner_id)
    else:
        relationship = await buddies.ask(
            db,
            first={"learnerId": invite["learnerId"], "familyId": invite["familyId"]},
            second={"learnerId": target["_id"], "familyId": p.family_id},
            invite_id=invite["_id"],
            requested_by=None if invite["familyId"] == p.family_id else target["_id"],
        )
    if not relationship:
        raise Conflict("This friend cannot be added.", "buddy_unavailable")
    if relationship["status"] == "pending":
        await _tell_inviter(db, relationship, invite)
    return await _buddy_out(db, relationship, body.learner_id)


@router.post("/buddies/{learner_id}/{relationship_id}/approve")
async def approve_buddy(
    learner_id: str, relationship_id: str, db: Db, p: CanManageBuddies
) -> BuddyOut:
    await _managed_learner_or_404(db, p, learner_id)
    relationship = await buddies.approve(db, relationship_id, learner_id)
    if not relationship:
        raise NotFound("No such friend request.")
    return await _buddy_out(db, relationship, learner_id)


@router.delete("/buddies/{learner_id}/{relationship_id}", status_code=204)
async def remove_buddy(
    learner_id: str,
    relationship_id: str,
    db: Db,
    p: CanManageBuddies,
) -> None:
    await _managed_learner_or_404(db, p, learner_id)
    if not await buddies.remove_relationship(db, relationship_id, learner_id):
        raise NotFound("No such buddy relationship.")


@router.post("/buddies/{learner_id}/{relationship_id}/block", status_code=204)
async def block_buddy(
    learner_id: str,
    relationship_id: str,
    db: Db,
    p: CanManageBuddies,
) -> None:
    await _managed_learner_or_404(db, p, learner_id)
    if not await buddies.block(db, relationship_id, learner_id):
        raise NotFound("No such buddy relationship.")


@router.delete("/buddies/{learner_id}/{relationship_id}/block", status_code=204)
async def unblock_buddy(
    learner_id: str,
    relationship_id: str,
    db: Db,
    p: CanManageBuddies,
) -> None:
    await _managed_learner_or_404(db, p, learner_id)
    if not await buddies.unblock(db, relationship_id, learner_id):
        raise NotFound("No such buddy block.")


@router.get("/public/{learner_id}")
async def public_leaderboard(
    learner_id: str,
    db: Db,
    p: CanReadLearner,
    tz_offset_minutes: int = Query(default=0, ge=-840, le=840, alias="tzOffsetMinutes"),
) -> LeaderboardOut:
    """Top 20 explicit public opt-ins of the viewer's age group, plus the viewer when below 20.

    Only the viewer's own age group: a seven-year-old and a seventeen-year-old
    never meet here. A child with no birth year meets nobody. Everyone else is
    shown by a picked name only (`sharing.public_name`).
    """
    viewer = await _learner_or_404(db, p, learner_id)
    generated_at = now()
    band = sharing.band_for(viewer.get("birthYear"), generated_at.year)
    week_start, week_end = leaderboard_service.week_bounds(generated_at, tz_offset_minutes)
    public_privacy = await leaderboard_privacy.public_rows(db)
    peers: dict[tuple[str, str], dict] = {}
    for offset in range(0, len(public_privacy), 200):
        batch = public_privacy[offset : offset + 200]
        query = {
            "$or": [
                {"_id": row["learnerId"], "familyId": row["familyId"]}
                for row in batch
            ]
        }
        async for peer in db.learners.find(
            query, {"familyId": 1, "avatarSeed": 1, "birthYear": 1}
        ):
            peers[(peer["familyId"], peer["_id"])] = peer
    visible: list[dict] = []
    for privacy_row in public_privacy:
        nickname = privacy_row.get("nickname")
        if not isinstance(nickname, str) or not nickname.strip():
            continue
        peer = peers.get((privacy_row["familyId"], privacy_row["learnerId"]))
        if not peer:
            continue
        mine = privacy_row["learnerId"] == learner_id
        if not mine and (band is None or sharing.band_for(peer.get("birthYear"), generated_at.year) != band):
            continue
        visible.append(
            {
                "familyId": privacy_row["familyId"],
                "learnerId": privacy_row["learnerId"],
                "nickname": nickname if mine else sharing.public_name(nickname, privacy_row["learnerId"]),
                "avatarSeed": peer.get("avatarSeed"),
            }
        )
    own = next((row for row in visible if row["learnerId"] == learner_id), None)
    return LeaderboardOut(
        scope="public",
        sharingEnabled=own is not None,
        weekStart=week_start,
        weekEnd=week_end,
        generatedAt=generated_at,
        rows=await _ranked_rows(db, visible, learner_id, week_start, week_end),
        total=len(visible),
    )


@router.get("/{learner_id}")
async def weekly_leaderboard(
    learner_id: str,
    db: Db,
    p: CanReadLearner,
    tz_offset_minutes: int = Query(default=0, ge=-840, le=840, alias="tzOffsetMinutes"),
) -> LeaderboardOut:
    """This learner plus opted-in, accepted buddies for the current week."""
    learner = await _learner_or_404(db, p, learner_id)
    generated_at = now()
    week_start, week_end = leaderboard_service.week_bounds(
        generated_at, tz_offset_minutes
    )
    own_privacy = await leaderboard_privacy.get(db, p.family_id, learner_id)
    if (
        not own_privacy
        or own_privacy.get("sharingEnabled") is not True
        or not isinstance(own_privacy.get("nickname"), str)
        or not own_privacy["nickname"].strip()
    ):
        return LeaderboardOut(
            scope="buddies",
            sharingEnabled=False,
            weekStart=week_start,
            weekEnd=week_end,
            generatedAt=generated_at,
            rows=[],
        )

    visible = [
        {
            "familyId": p.family_id,
            "learnerId": learner_id,
            "nickname": own_privacy["nickname"],
            "avatarSeed": learner.get("avatarSeed"),
            "isYou": True,
        }
    ]
    for relationship in await buddies.accepted_for(db, learner_id):
        other = next(
            participant
            for participant in relationship["participants"]
            if participant["learnerId"] != learner_id
        )
        privacy_row = await leaderboard_privacy.get(
            db, other["familyId"], other["learnerId"]
        )
        if (
            not privacy_row
            or privacy_row.get("sharingEnabled") is not True
            or not isinstance(privacy_row.get("nickname"), str)
            or not privacy_row["nickname"].strip()
        ):
            continue
        peer = await learners.by_id(db, other["learnerId"], other["familyId"])
        if not peer:
            continue
        visible.append(
            {
                **other,
                "nickname": privacy_row["nickname"],
                "avatarSeed": peer.get("avatarSeed"),
                "isYou": False,
            }
        )

    return LeaderboardOut(
        scope="buddies",
        sharingEnabled=True,
        weekStart=week_start,
        weekEnd=week_end,
        generatedAt=generated_at,
        rows=await _ranked_rows(db, visible, learner_id, week_start, week_end),
        total=len(visible),
    )
