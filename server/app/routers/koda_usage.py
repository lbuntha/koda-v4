"""Koda talk and writing: how much a child has left today, and the claims behind it.

The POST routes are for the tutor server only (`X-Service-Token` plus the
caller's own token): it claims before it spends a Gemini call. `GET /today` is
for the app, to say "3 questions left". `GET /summary` is the owner's view of
what each plan actually used.

Limits come from the plan (`kodaTalkMinutesPerDay`, `kodaWritingPerDay`):
`None` is no limit, `0` is not in this plan. Staff are never limited.
"""

from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Header, Query
from pydantic import Field

from app.deps import AUTHENTICATED, CurrentPrincipal, Db, require
from app.errors import AppError, Forbidden
from app.models.auth import Principal
from app.models.common import Model
from app.repos import koda_usage as usage_repo
from app.repos import learners as learners_repo
from app.security.permissions import principal_can
from app.security.service_token import require_service_token
from app.services.entitlements import entitlements

router = APIRouter(prefix="/koda/usage", tags=["koda"], dependencies=[AUTHENTICATED])

CanOperate = Annotated[Principal, Depends(require("system:write"))]
ServiceToken = Annotated[str | None, Header()]

Reason = Literal["used_up", "not_in_plan"]
TZ = Field(default=0, alias="tzOffsetMinutes")


class Who(Model):
    """The child a claim is for, when the token is a parent's rather than the child's."""

    learner_id: str | None = Field(default=None, alias="learnerId", max_length=64)


class DayIn(Who):
    tz_offset_minutes: int = TZ


class TickIn(Who):
    session_day: str = Field(alias="sessionDay", max_length=10)
    seconds: int = Field(ge=0, le=120)
    tokens_in: int = Field(default=0, ge=0, alias="tokensIn")
    tokens_out: int = Field(default=0, ge=0, alias="tokensOut")


class TokensIn(DayIn):
    kind: Literal["writing"]
    tokens_in: int = Field(ge=0, alias="tokensIn")
    tokens_out: int = Field(ge=0, alias="tokensOut")


class WritingOut(Model):
    allowed: bool
    left: int | None
    reason: Reason | None


class TalkStartOut(Model):
    allowed: bool
    seconds_left: int | None = Field(alias="secondsLeft")
    reason: Reason | None
    session_day: str = Field(alias="sessionDay")


class TickOut(Model):
    seconds_left: int | None = Field(alias="secondsLeft")


class TodayOut(Model):
    talk_seconds_left: int | None = Field(alias="talkSecondsLeft")
    writing_left: int | None = Field(alias="writingLeft")
    talk_in_plan: bool = Field(alias="talkInPlan")
    writing_in_plan: bool = Field(alias="writingInPlan")
    # Questions asked today, for "You've asked Koda 10 questions today".
    writing_used: int = Field(alias="writingUsed")


class Context:
    """Whose day this is, and what their plan allows."""

    def __init__(self, key: str, family_id: str | None, plan_id: str, talk: int | None, writing: int | None):
        self.key = key
        self.family_id = family_id
        self.plan_id = plan_id
        self.talk_minutes = talk
        self.writing = writing


async def _context(db, p: Principal, learner_id: str | None) -> Context:
    if p.learner_id:
        # A child's own token is the child; a body naming another is ignored.
        key = p.learner_id
    elif learner_id:
        # A parent's session acting for a child: only one of their own.
        family = await learners_repo.for_family(db, p.family_id) if p.family_id else []
        if learner_id not in {row["_id"] for row in family}:
            raise Forbidden("That child is not in your family.", "not_your_learner")
        key = learner_id
    elif p.family_id:
        key = f"family:{p.family_id}"
    else:
        key = f"user:{p.subject_id}"
    state = await entitlements(db, p.family_id, staff=principal_can(p, "system:write"))
    return Context(
        key, p.family_id, state["planId"], state["kodaTalkMinutesPerDay"], state["kodaWritingPerDay"]
    )


def _talk_left(ctx: Context, row: dict) -> int | None:
    if ctx.talk_minutes is None:
        return None
    return max(0, ctx.talk_minutes * 60 - int(row.get("talkSeconds", 0)))


def _writing_left(ctx: Context, count: int) -> int | None:
    return None if ctx.writing is None else max(0, ctx.writing - count)


@router.post("/writing")
async def claim_writing(
    body: DayIn, db: Db, p: CurrentPrincipal, x_service_token: ServiceToken = None
) -> WritingOut:
    require_service_token(x_service_token)
    ctx = await _context(db, p, body.learner_id)
    if ctx.writing == 0:
        return WritingOut(allowed=False, left=0, reason="not_in_plan")
    day = usage_repo.local_day(body.tz_offset_minutes)
    count = await usage_repo.claim_writing(
        db, ctx.key, day, limit=ctx.writing, family_id=ctx.family_id, plan_id=ctx.plan_id
    )
    if count is None:
        return WritingOut(allowed=False, left=0, reason="used_up")
    return WritingOut(allowed=True, left=_writing_left(ctx, count), reason=None)


@router.post("/talk/start")
async def start_talk(
    body: DayIn, db: Db, p: CurrentPrincipal, x_service_token: ServiceToken = None
) -> TalkStartOut:
    require_service_token(x_service_token)
    ctx = await _context(db, p, body.learner_id)
    day = usage_repo.local_day(body.tz_offset_minutes)
    if ctx.talk_minutes == 0:
        return TalkStartOut(allowed=False, secondsLeft=0, reason="not_in_plan", sessionDay=day)
    left = _talk_left(ctx, await usage_repo.day_row(db, ctx.key, day))
    if left == 0:
        return TalkStartOut(allowed=False, secondsLeft=0, reason="used_up", sessionDay=day)
    return TalkStartOut(allowed=True, secondsLeft=left, reason=None, sessionDay=day)


@router.post("/talk/tick")
async def tick_talk(
    body: TickIn, db: Db, p: CurrentPrincipal, x_service_token: ServiceToken = None
) -> TickOut:
    require_service_token(x_service_token)
    if not usage_repo.is_recent_day(body.session_day):
        raise AppError(422, "bad_session_day", "That is not a day a call could be running on.")
    ctx = await _context(db, p, body.learner_id)
    # Charged to the day the call began, so a call across midnight is one call.
    row = await usage_repo.add_talk(
        db,
        ctx.key,
        body.session_day,
        seconds=body.seconds,
        tokens_in=body.tokens_in,
        tokens_out=body.tokens_out,
        family_id=ctx.family_id,
        plan_id=ctx.plan_id,
    )
    return TickOut(secondsLeft=_talk_left(ctx, row))


@router.post("/tokens", status_code=204)
async def report_tokens(
    body: TokensIn, db: Db, p: CurrentPrincipal, x_service_token: ServiceToken = None
) -> None:
    require_service_token(x_service_token)
    ctx = await _context(db, p, body.learner_id)
    await usage_repo.add_writing_tokens(
        db,
        ctx.key,
        usage_repo.local_day(body.tz_offset_minutes),
        tokens_in=body.tokens_in,
        tokens_out=body.tokens_out,
        family_id=ctx.family_id,
        plan_id=ctx.plan_id,
    )


@router.get("/today")
async def today(
    db: Db,
    p: CurrentPrincipal,
    tz_offset_minutes: Annotated[int, Query(alias="tzOffsetMinutes")] = 0,
    learner_id: Annotated[str | None, Query(alias="learnerId", max_length=64)] = None,
) -> TodayOut:
    ctx = await _context(db, p, learner_id)
    row = await usage_repo.day_row(db, ctx.key, usage_repo.local_day(tz_offset_minutes))
    return TodayOut(
        talkSecondsLeft=_talk_left(ctx, row),
        writingLeft=_writing_left(ctx, int(row.get("writingCount", 0))),
        talkInPlan=ctx.talk_minutes != 0,
        writingInPlan=ctx.writing != 0,
        writingUsed=int(row.get("writingCount", 0)),
    )


@router.get("/summary")
async def summary(
    db: Db, p: CanOperate, days: Annotated[int, Query(ge=1, le=90)] = 30
) -> dict[str, list[dict]]:
    since = (datetime.now(UTC) - timedelta(days=days)).date().isoformat()
    return {"plans": await usage_repo.summary(db, since)}
