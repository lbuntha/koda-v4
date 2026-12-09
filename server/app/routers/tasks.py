"""The endpoints Cloud Scheduler calls, and nothing a browser ever reaches.

Thin on purpose. The work is in `services/tasks.py`, and what is here is the
door (`scheduler_only`) and the two decisions a route has to make: how much a
single call is allowed to do, and what it says about what it did.

**POST, not GET.** These change things — they send notifications and delete
rows — and a GET that does either is a link somebody's crawler will eventually
follow.

**The report is the point.** Cloud Scheduler keeps a log of the response, so a
run that says `{"due": 3, "summaries": 3, "sent": 5}` is an operator's answer to
"did Sunday work?" without a database shell. It is also why a run that did
nothing says *why* it did nothing rather than returning an empty body.
"""

from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.deps import Db
from app.errors import Forbidden
from app.repos import notify_jobs
from app.security.tasks import scheduler_only
from app.services import rewards
from app.services import tasks as task_service
from app.settings import settings

# One dependency for the whole router. Nothing here takes a `Principal`: there
# is no family behind these calls and no user to scope to, which is exactly why
# the door has to be at the router rather than inside each handler.
router = APIRouter(
    prefix="/tasks",
    tags=["tasks"],
    dependencies=[Depends(scheduler_only)],
    include_in_schema=False,
)

#: How many families one call may look at. Bounded by the route rather than the
#: caller, so a scheduler misconfigured with `?limit=100000` cannot turn a
#: five-minute deadline into a failed run that retries forever.
MAX_PAGE = 500


@router.post("/weekly-summary")
async def weekly_summary(
    db: Db,
    cursor: Annotated[str | None, Query(max_length=64)] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE)] = task_service.FAMILY_PAGE,
    at: Annotated[datetime | None, Query()] = None,
) -> dict:
    """Send Sunday's summary to whoever it is Sunday evening for.

    Called hourly. `cursor` continues a run that was cut short: the response
    carries the family it reached, and a caller with budget left calls again
    with it. Cloud Scheduler will not do that on its own — it is here so an
    operator working through a backlog by hand has a way to, and so a future
    fan-out has somewhere to stand.

    `at` pretends it is some other instant, and is **development only**. A job
    that can only be exercised on a Sunday evening is a job nobody checks before
    the first real Sunday, which is the failure §7 exists to prevent — but a
    production deployment that can be asked to run last week again is a
    deployment somebody can make send a summary twice. So it is refused rather
    than ignored outside development: a flag that silently did nothing would be
    worse than one that is not there.
    """
    if at is not None and not settings().is_dev:
        raise Forbidden(
            "The clock can only be moved in development.", "task_time_travel_forbidden"
        )
    report = await task_service.weekly_summary(db, at=at, cursor=cursor, limit=limit)
    await notify_jobs.note_run(db, "weekly-summary", report)
    return report


@router.post("/daily-reminders")
async def daily_reminders(
    db: Db,
    cursor: Annotated[str | None, Query(max_length=64)] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE)] = task_service.FAMILY_PAGE,
    at: Annotated[datetime | None, Query()] = None,
) -> dict:
    """Remind whoever asked to be reminded, at the hour they chose.

    Hourly, like the summary, and for a stronger reason: the hour is a *per
    person* preference, so there is no single moment this job could run at.

    `at` is development-only for the reason the summary's is — see above.
    """
    if at is not None and not settings().is_dev:
        raise Forbidden(
            "The clock can only be moved in development.", "task_time_travel_forbidden"
        )
    report = await task_service.daily_reminders(db, at=at, cursor=cursor, limit=limit)
    await notify_jobs.note_run(db, "daily-reminders", report)

    # The absence check and the daily digest ride this hourly call, so a
    # deployment needs no new Cloud Scheduler job for them. Only on the first
    # page: a caller working through reminder pages must not repeat them.
    if cursor is None:
        for job, run in (
            ("absence-check", task_service.absence_check),
            ("daily-digest", task_service.daily_digest),
        ):
            sub = await task_service.run_to_end(run, db, at=at)
            await notify_jobs.note_run(db, job, sub)
            report[job] = sub
        # Parent rewards: remind after a day, return the coins after a week.
        report["reward-asks"] = await rewards.sweep(db, at=at)
    return report


@router.post("/absence-check")
async def absence_check(db: Db, at: Annotated[datetime | None, Query()] = None) -> dict:
    """The absence check on its own. `daily-reminders` already runs it hourly."""
    if at is not None and not settings().is_dev:
        raise Forbidden(
            "The clock can only be moved in development.", "task_time_travel_forbidden"
        )
    report = await task_service.run_to_end(task_service.absence_check, db, at=at)
    await notify_jobs.note_run(db, "absence-check", report)
    return report


@router.post("/daily-digest")
async def daily_digest(db: Db, at: Annotated[datetime | None, Query()] = None) -> dict:
    """The daily digest on its own. `daily-reminders` already runs it hourly."""
    if at is not None and not settings().is_dev:
        raise Forbidden(
            "The clock can only be moved in development.", "task_time_travel_forbidden"
        )
    report = await task_service.run_to_end(task_service.daily_digest, db, at=at)
    await notify_jobs.note_run(db, "daily-digest", report)
    return report


@router.post("/skill-announcements")
async def skill_announcements(
    db: Db,
    cursor: Annotated[str | None, Query(max_length=64)] = None,
    limit: Annotated[int, Query(ge=1, le=MAX_PAGE)] = task_service.FAMILY_PAGE,
    at: Annotated[datetime | None, Query()] = None,
) -> dict:
    """Tell every family about a skill published in the last two days.

    Hourly, and almost every call does nothing — a deployment publishes a skill
    a few times a year. What the tick buys is that a family inside their quiet
    hours when a skill went out is reached in the morning rather than missed,
    without anything holding a thread open overnight.

    `at` is development-only for the reason the summary's is — see above.
    """
    if at is not None and not settings().is_dev:
        raise Forbidden(
            "The clock can only be moved in development.", "task_time_travel_forbidden"
        )
    report = await task_service.skill_announcements(db, at=at, cursor=cursor, limit=limit)
    await notify_jobs.note_run(db, "skill-announcements", report)
    return report


@router.post("/token-sweep")
async def token_sweep(db: Db) -> dict:
    """Delete what nothing can use again: dead tokens, old notices, spent claims."""
    report = await task_service.token_sweep(db)
    await notify_jobs.note_run(db, "token-sweep", report)
    return report
