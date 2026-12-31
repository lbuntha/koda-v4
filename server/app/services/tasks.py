"""Work that nothing asks for.

Cloud Run has no clock. Every other piece of this service runs because somebody
opened a page, and a weekly summary has nobody to open it — so the work lives
here and Cloud Scheduler calls `routers/tasks.py` on the hour.

Two things shape everything below.

**A run is bounded, and says where it stopped.** A scale-to-zero instance can
take seconds to answer and the job's deadline is five minutes, so no run may be
"every family on the deployment". Each returns a `cursor`, and the caller asks
again with it. That is what makes a slow start a slow job rather than a failed
one — and, because the ledger is claimed per notification rather than per run,
what makes a half-finished run safe to repeat.

**Hourly, filtered locally, rather than a job per timezone.** The schedule is
one line of cron and the *deciding* is done here against each family's own
offset, so a family who moves country is right the next day with nobody touching
an operator console. It also fixes something a Sunday-only schedule cannot: six
in the evening on a local Sunday is a UTC Monday for everybody east of London,
and a job that only ran on Sundays UTC would simply never reach them.
"""

import logging
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import uuid4

from motor.motor_asyncio import AsyncIOMotorDatabase

from app import notify_i18n
from app.models import city_program
from app.models.common import now as utc_now
from app.repos import events as events_repo
from app.repos import learners as learners_repo
from app.repos import (
    notifications,
    notify_jobs,
    notify_prefs,
    notify_schedule,
    progress_marks,
    push_log,
    push_runs,
    push_tokens,
)
from app.repos import users as users_repo
from app.services import email_notify, mastery, milestones, push, remind_later, streaks
from app.services.study_schedule import reminder_day, reminder_due, study_day

log = logging.getLogger("koda.tasks")

WEEKLY_SUMMARY = "learn.weekly_summary"

#: Sunday, in Python's Monday-is-zero numbering.
SUNDAY = 6

#: The hour, in the family's own evening, that a summary is sent.
#:
#: A constant rather than a preference because there is no screen that sets one
#: yet. When phase 4 adds the hour picker for reminders, a summary should read
#: the same row — the shape of this function does not change, only where the
#: number comes from.
SUMMARY_HOUR = 18

#: How many days a summary looks back over. Seven, ending on the evening it is
#: sent, so "this week" means the week the parent has just watched happen.
SUMMARY_DAYS = 7

#: Families examined per call. Small enough to finish inside a cold start's
#: budget, large enough that a deployment does not spend a hundred requests
#: getting through a hundred families.
FAMILY_PAGE = 200

#: What a job that an operator switched off says about itself.
JOB_OFF = "switched off in Notification Settings → Events"


def _local(at: datetime, offset_minutes: int) -> datetime:
    """The same instant, read off the family's own clock."""
    return at + timedelta(minutes=offset_minutes)


def _next_summary_evening(
    local: datetime, offset_minutes: int, weekday: int = SUNDAY, hour: int = SUMMARY_HOUR
) -> datetime:
    """When this family's summary is actually due, from where they are now.

    For a preview to say something an operator can check: "Sunday" is not a
    date until you know whose Sunday, and the answer is different for a family
    in Phnom Penh and one in Lisbon.

    The offset is reattached rather than inherited. `_local` shifts a UTC
    instant by the family's offset and leaves it labelled UTC, which is right
    for the comparisons above — they only ever read the wall clock — and wrong
    the moment the value is *shown* to somebody: "18:00+00:00" for a family two
    hours east is a time that does not exist anywhere.
    """
    ahead = (weekday - local.weekday()) % 7
    due = (local + timedelta(days=ahead)).replace(hour=hour, minute=0, second=0, microsecond=0)
    if due < local:
        due += timedelta(days=7)
    return due.replace(tzinfo=timezone(timedelta(minutes=offset_minutes)))


def _hours_since_summary_evening(
    local: datetime, weekday: int = SUNDAY, hour: int = SUMMARY_HOUR
) -> int:
    """Whole hours since the most recent Sunday evening on this family's clock.

    0 at Sunday 18:00, 14 at Monday 08:00, and 160 on the Sunday morning before
    the next one. A summary is only ever sent within 24 hours of that evening,
    so this is the cheap filter that runs before anybody's schedule is read.
    """
    evening = (local - timedelta(days=(local.weekday() - weekday) % 7)).replace(
        hour=hour, minute=0, second=0, microsecond=0
    )
    if evening > local:
        evening -= timedelta(days=7)
    return int((local - evening).total_seconds() // 3600)


def _summary_delay(schedule: dict[str, Any], hour: int = SUMMARY_HOUR) -> int:
    """How many hours after Sunday evening this person's summary waits.

    0 for almost everybody. A person whose quiet hours cover six o'clock is
    held to the first hour after the window, which is §5's rule for every
    courtesy kind: held to the edge, never dropped. A window is at most 23
    hours, so there is always an open hour inside the day.
    """
    for delay in range(24):
        if not notify_schedule.is_quiet(schedule, (hour + delay) % 24):
            return delay
    return 0


def _day_keys(end: datetime, days: int) -> list[str]:
    """The `localDay` strings for the window ending on `end`'s day, inclusive.

    Built as strings because that is what a learning event stores: the client
    writes the child's own day, and comparing dates here would mean trusting a
    UTC timestamp to say which day a nine-o'clock round belonged to.
    """
    last = end.date()
    return [(last - timedelta(days=offset)).isoformat() for offset in range(days)]


async def _families_with_browsers(
    db: AsyncIOMotorDatabase, *, after: str | None, limit: int
) -> list[str]:
    """The only families a notification job has any business waking up for.

    Read off the token table rather than the family table, and that is the whole
    of the filter: a family with no live browser cannot be rung, so paging
    through the rest of the deployment to discover that is work with a known
    answer. It also keeps the job's cost proportional to the number of people
    who asked for notifications rather than to the number of accounts.

    Grouped and limited by Mongo rather than by this process. One household
    holds several tokens, so the rows are always more numerous than the answer,
    and reading them all back to keep the first two hundred distinct ids would
    make the page size decorative — the run would still have carried the whole
    table across the wire before it paged anything.
    """
    match: dict[str, Any] = {"disabledAt": None, "familyId": {"$ne": None}}
    if after is not None:
        match["familyId"] = {"$gt": after}
    pipeline = [
        {"$match": match},
        {"$group": {"_id": "$familyId"}},
        {"$sort": {"_id": 1}},
        {"$limit": limit},
    ]
    return [row["_id"] async for row in db.push_tokens.aggregate(pipeline)]


async def weekly_summary(
    db: AsyncIOMotorDatabase,
    *,
    at: datetime | None = None,
    cursor: str | None = None,
    limit: int = FAMILY_PAGE,
    preview: bool = False,
) -> dict[str, Any]:
    """Tell each parent how their children's week went, once, on Sunday evening.

    Called every hour. Almost every call does nothing, which is the design
    rather than waste: the filter that decides *whose* Sunday evening it is now
    costs one indexed lookup per family, and it is the only way one schedule can
    serve every timezone.

    `preview` answers the question an operator actually has on a Tuesday: *what
    would Sunday send?* It reports the same wording a parent would read, claims
    nothing and sends nothing — and it drops the day-and-hour filter, because a
    preview that is empty six days out of seven answers nothing. What it does
    *not* drop is the operator ceiling or a family's own preference: a preview
    that shows a summary somebody has switched off would be a preview of a
    different product.
    """
    at = at or utc_now()
    report: dict[str, Any] = {
        "job": "weekly-summary",
        "preview": preview,
        "families": 0,
        "due": 0,
        # What the run *decided* to send, and what actually left the process.
        # Two numbers rather than one, because they part company legitimately:
        # a parent who has switched summaries off is still a summary the job
        # composed and claimed, and the console driver sends nothing at all.
        "summaries": 0,
        "sent": 0,
        "cursor": None,
        # When the earliest family this run passed over is next due. Present
        # only when something was passed over, so "nothing happened" can say
        # *when* instead of only *no*.
        "nextDue": None,
    }

    # When "Sunday evening" is on this deployment, and whether the job runs at
    # all. Both are an operator's, from Notification Settings → Events; the
    # defaults are the Sunday 18:00 this job always had.
    job = await notify_jobs.get(db, "weekly-summary")
    if not preview and not job["enabled"]:
        report["skipped"] = JOB_OFF
        return report
    weekday, hour = job["weekday"], job["hour"]

    # The operator's ceiling, asked once for the whole run rather than once per
    # family. A deployment with the switch off should cost one query, not one
    # per household.
    emailing = await email_notify.deployment_allows(db, WEEKLY_SUMMARY)
    if not emailing and not await push.deployment_allows(db, WEEKLY_SUMMARY):
        report["skipped"] = "the deployment does not send weekly summaries"
        return report
    report["emailed"] = 0

    program = await city_program.published(db)
    school = await city_program.school_hours(db)
    # Every family, not only the ones with a browser: the summary also goes by
    # email and into the bell, and a family that never turned push on is still
    # a family that wants to know how the week went.
    families = await _every_family(db, after=cursor, limit=limit)
    report["families"] = len(families)
    if len(families) == limit:
        # More to do. Reported rather than continued: the caller decides whether
        # there is budget left in this run's five minutes.
        report["cursor"] = families[-1]

    for family_id in families:
        offset = await events_repo.latest_tz_offset(db, family_id)
        if offset is None:
            # Nobody here has ever finished a round, so there is no week to
            # summarise and no clock to read.
            continue

        local = _local(at, offset)
        since = _hours_since_summary_evening(local, weekday, hour)
        if not preview and since >= 24:
            # Not their evening. Remember when it *will* be, soonest first.
            #
            # Only ever a report. An hourly tick throws this away, and it costs
            # arithmetic on a value already in hand — but it is the difference
            # between an operator pressing "run now" on a Tuesday and being told
            # "nothing", and being told when the thing they pressed will happen.
            due_at = _next_summary_evening(local, offset, weekday, hour)
            soonest = report.get("nextDue")
            if soonest is None or due_at.isoformat() < soonest:
                report["nextDue"] = due_at.isoformat()
            continue

        # Whose summary is due this hour. Sunday evening for everybody, except a
        # person whose quiet hours cover it — theirs waits for the window to end.
        # Per person, because two parents on one account may keep different
        # evenings, and one of them being asleep is no reason to wake the other
        # late or to tell them early.
        people = await push.adults_of(db, family_id)
        schedules = await notify_schedule.for_users(db, people)
        due_people = (
            people
            if preview
            else [user_id for user_id in people if _summary_delay(schedules[user_id], hour) == since]
        )
        if not due_people:
            continue
        report["due"] += 1

        # The week ends on Sunday even when quiet hours hold its summary until
        # Monday morning — otherwise Monday's rounds would join "this week".
        days = _day_keys(local if preview else local - timedelta(hours=since), SUMMARY_DAYS)
        date_key = days[0]
        # A line per child who practised, for the one email each parent gets.
        lines: list[str] = []
        reported: list[str] = []
        language = await notify_i18n.language_of_family(db, family_id)

        for learner in await learners_repo.for_family(db, family_id):
            learner_id = learner["_id"]
            practised = await events_repo.days_practised(db, family_id, learner_id, days)
            if practised == 0:
                # A summary of a week with nothing in it is not a summary, it is
                # a nag — and §1 is explicit that this must not become one. The
                # child who did not practise is exactly the child whose parent
                # should not be told so by a phone on a Sunday evening.
                continue

            rounds, spent_ms = await events_repo.rounds_and_time(db, family_id, learner_id, days)
            practice = notify_i18n.phrase(language, "days", practised)
            child = learner.get("displayName") or notify_i18n.phrase(language, "yourChild")
            reported.append(learner_id)
            lines.append(
                notify_i18n.phrase(
                    language,
                    "summaryLine",
                    learner=child,
                    practice=practice,
                    rounds=_rounds_text(rounds, language),
                    time=_time_text(spent_ms, language),
                )
                + await _progress_suffix(db, family_id, learner_id, days, next_up=True, language=language)
            )
            title, body = await push.wording(
                db,
                WEEKLY_SUMMARY,
                {
                    "learner": child,
                    # The noun travels with the number: see `push_defaults`.
                    "practice": practice,
                    "news": await _weekly_news(db, family_id, learner_id, days, language),
                    "rounds_done": _rounds_text(rounds, language),
                    "time": _time_text(spent_ms, language),
                    # The placeholder the shipped wording used before it learned
                    # to say "1 day". Supplied so that wording an operator saved
                    # against the old body still fills — `fill` leaves an
                    # unknown placeholder standing, so dropping this would put a
                    # literal "{days}" on somebody's lock screen.
                    "days": practised,
                },
            )
            settings = await db.docs.find_one({
                "familyId": family_id, "key": learner_id, "kind": "childSettings", "deleted": {"$ne": True},
            })
            ahead = city_program.week_ahead(program, local.date(), (settings or {}).get("body") or {}, language, school)
            lines[-1] += ahead
            if preview:
                report["summaries"] += 1
                # `was_claimed` and never `claim`: a preview must not take the
                # right to send the thing it is describing, or looking would
                # stop Sunday from happening.
                already = all(
                    [
                        await push_runs.was_claimed(
                            db,
                            kind=WEEKLY_SUMMARY,
                            recipient_id=f"{learner_id}:{user_id}",
                            date_key=date_key,
                        )
                        for user_id in due_people
                    ]
                )
                # What a parent would read, and whether they already have. No
                # token, no device id, nothing that is not already on the
                # operator's own admin screens.
                report.setdefault("would_send", []).append(
                    {
                        "familyId": family_id,
                        "learnerId": learner_id,
                        "learner": learner.get("displayName"),
                        "days": practised,
                        "title": title,
                        "body": body,
                        "alreadySent": already,
                        "theirSundayEvening": _next_summary_evening(
                            local, offset, weekday, hour
                        ).isoformat(),
                    }
                )
                continue

            for user_id in due_people:
                # Claimed per child *and* per parent: a parent held until
                # Monday morning must not find Sunday's claim already taken
                # by the one who was told on time.
                if not await push_runs.claim(
                    db,
                    kind=WEEKLY_SUMMARY,
                    recipient_id=f"{learner_id}:{user_id}",
                    date_key=date_key,
                ):
                    continue
                report["summaries"] += 1
                # One tag per child: the collapse key in §5 is
                # `weekly:{learnerId}` precisely so that a family with three
                # children reads three summaries rather than the last one.
                report["sent"] += await push.send(
                    db,
                    to=push.Recipient(family_id=family_id, user_id=user_id),
                    kind=WEEKLY_SUMMARY,
                    title=title,
                    body=body,
                    # The child the summary is about, so the tap lands on their
                    # record rather than on the home screen. `landing.ts` maps
                    # it; the path names a screen and is never trusted to grant one.
                    path=f"/children/{learner_id}",
                    tag=f"weekly:{learner_id}",
                )

        # One email per parent for the whole family, claimed on its own so a
        # retry never sends it twice and a push claim never stops it.
        if emailing and lines and not preview:
            summary = "\n".join(lines)
            for user_id in due_people:
                if not await push_runs.claim(
                    db, kind=f"{WEEKLY_SUMMARY}:email", recipient_id=user_id, date_key=date_key
                ):
                    continue
                report["emailed"] += await email_notify.send(
                    db,
                    kind=WEEKLY_SUMMARY,
                    values={"summary": summary},
                    family_id=family_id,
                    user_ids=[user_id],
                    # One child: their report card. More: the page with every child on it.
                    path=f"/children/{reported[0]}" if len(reported) == 1 else "/children",
                )

    return report


SKILL_PUBLISHED = "learn.skill_published"

#: How far back a run will look for something to announce.
#:
#: Two weeks: the news goes out once a week, so a family who missed one message,
#: or added a child after it, still hears in the next. The claim ledger is what
#: stops the same item being announced twice.
ANNOUNCE_WINDOW = timedelta(days=14)

#: Names in one news message: these fit, and "and 4 more" counts the rest.
NEWS_ITEMS = 3


async def _recently_published(db: AsyncIOMotorDatabase, since: datetime) -> list[dict[str, Any]]:
    """Everything published inside the window — skills, books, Rebus releases — oldest first.

    Each comes back as `{"key", "name", "at"}`. `key` is what the claim ledger
    remembers: a skill's bare id (the key every earlier run used, so nothing
    already announced is announced again), `book:<id>` and `rebus:<release>`.
    A book is announced once, however often it is edited and republished, and
    a Rebus release is one piece of news however many puzzles are in it.

    Oldest first so that a deployment releasing three at once announces them in
    the order they were published rather than in whatever order Mongo returns —
    a family reading three notifications should read them as a sequence.

    **`since` goes in as a datetime, not as its ISO text.** `publishedAt` is
    written as `now()` and stored as a BSON date, and Mongo compares across
    types by type order rather than by value: a date is never `$gte` a string,
    whatever the two of them say. Passing `since.isoformat()` here did not
    narrow the window, it emptied it — every run reported "nothing has been
    published recently" and no family was ever told about a new skill.
    """
    items: list[dict[str, Any]] = []
    async for row in db.skill_registry.find(
        {"status": "published", "deletedAt": None, "isEnabled": {"$ne": False}, "publishedAt": {"$gte": since}}
    ):
        if row.get("id"):
            items.append(
                {
                    "key": row["id"],
                    "name": row.get("title") or row["id"],
                    "at": row["publishedAt"],
                    "ages": (row.get("audience") or {}).get("ages"),
                }
            )
    async for row in db.library_books.find(
        {"deletedAt": None, "published": {"$ne": None}, "publishedAt": {"$gte": since}},
        {"id": 1, "publishedAt": 1, "published.title": 1, "published.ages": 1},
    ):
        book = row.get("published") or {}
        if row.get("id") and book.get("title"):
            items.append(
                {"key": f"book:{row['id']}", "name": book["title"], "at": row["publishedAt"], "ages": book.get("ages")}
            )
    async for row in db.rebus_releases.find({"rolledBack": False, "at": {"$gte": since}}):
        count = len(row.get("puzzleIds") or [])
        if count:
            # No ages: a release spans every grade the game has. No name
            # either: "140 new Rebus puzzles" is worded in each family's
            # language when it is sent.
            items.append(
                {"key": f"rebus:{row['number']}", "name": None, "count": count, "at": row["at"], "ages": None}
            )
    items.sort(key=lambda item: item["at"])
    return items


def _for_family(ages: Any, children: list[int | None]) -> bool:
    """Whether a family has a child this item is for.

    No age range on the item means everyone. A child with no birth year could
    be any age, so they count as a match rather than never hearing about
    anything. A family with no children is told only about items for everyone.
    """
    if not (isinstance(ages, list) and len(ages) == 2):
        return True
    return any(age is None or ages[0] <= age <= ages[1] for age in children)


async def _children_ages(db: AsyncIOMotorDatabase, family_id: str, year: int) -> list[int | None]:
    return [
        year - int(row["birthYear"]) if row.get("birthYear") else None
        for row in await learners_repo.for_family(db, family_id)
    ]


async def skill_announcements(
    db: AsyncIOMotorDatabase,
    *,
    at: datetime | None = None,
    cursor: str | None = None,
    limit: int = FAMILY_PAGE,
    preview: bool = False,
) -> dict[str, Any]:
    """The week's new skills, books and Rebus releases, as one message a family.

    **One a week, however much was published.** The operator picks the day and
    hour (Wednesday 18:00 as shipped), read on each family's own clock. A family
    inside quiet hours is reached on the first tick after them, within the day.

    **Once, and provably.** One claim for the week, so a family never gets two,
    and one per item, so nothing is news twice. What is published just after the
    message went waits for the next one.
    """
    at = at or utc_now()
    report: dict[str, Any] = {
        "job": "skill-announcements",
        "preview": preview,
        "families": 0,
        "skills": 0,
        "announcements": 0,
        "sent": 0,
        "cursor": None,
    }

    job = await notify_jobs.get(db, "skill-announcements")
    if not preview and not job["enabled"]:
        report["skipped"] = JOB_OFF
        return report

    if not await push.deployment_allows(db, SKILL_PUBLISHED) and not await email_notify.deployment_allows(
        db, SKILL_PUBLISHED
    ):
        report["skipped"] = "the deployment does not announce new skills"
        return report

    published = await _recently_published(db, at - ANNOUNCE_WINDOW)
    report["skills"] = len(published)
    if not published:
        # Said rather than left as a row of zeroes: "nothing was published
        # this week" and "nobody was reachable" are different answers to
        # an operator pressing Run now, and only one of them is a problem.
        report["skipped"] = "nothing has been published recently"
        return report

    # Every family, so a parent who asked for new-skill emails is reached
    # whether or not a browser here was ever registered.
    families = await _every_family(db, after=cursor, limit=limit)
    report["families"] = len(families)
    if len(families) == limit:
        report["cursor"] = families[-1]

    for family_id in families:
        people = await push.adults_of(db, family_id)
        if not people:
            continue
        schedules = await notify_schedule.for_users(db, people)

        offset = next(
            (s["tzOffsetMinutes"] for s in schedules.values() if s["tzOffsetMinutes"] is not None),
            None,
        )
        if offset is None:
            offset = await events_repo.latest_tz_offset(db, family_id)
        if offset is None:
            # Nobody has told us what hour it is where they are, and news is
            # never worth guessing that with.
            continue

        local = _local(at, offset)
        since = _hours_since_summary_evening(local, job["weekday"], job["hour"])
        if not preview and since >= 24:
            continue
        # One person outside their own night is enough. `push.send` decides who
        # in the household actually wants this kind; what this settles is
        # whether *now* is a time to ring the house at all.
        awake = [
            user_id
            for user_id in people
            if not notify_schedule.is_quiet(schedules[user_id], local.hour)
        ]
        if not preview and not awake:
            continue

        children = await _children_ages(db, family_id, at.year)
        language = await notify_i18n.language_of_family(db, family_id)
        news: list[dict[str, Any]] = []
        for item in published:
            if not _for_family(item["ages"], children):
                continue
            told = await push_runs.was_claimed(
                db, kind=SKILL_PUBLISHED, recipient_id=family_id, date_key=item["key"]
            )
            if preview or not told:
                news.append({**item, "told": told})
        if not news:
            continue

        week = (local - timedelta(hours=since)).date().isoformat()
        if not preview and not await push_runs.claim(
            db, kind=f"{SKILL_PUBLISHED}:week", recipient_id=family_id, date_key=week
        ):
            continue

        names = [
            item["name"] or notify_i18n.phrase(language, "rebusRelease", count=item["count"]) for item in news
        ]
        rest = len(names) - NEWS_ITEMS
        listed = (
            notify_i18n.phrase(language, "andMore", names=", ".join(names[:NEWS_ITEMS]), count=rest)
            if rest > 0
            else notify_i18n.join_names(names, language)
        )
        title, body = await push.wording(db, SKILL_PUBLISHED, {"skill": listed}, family_id=family_id)
        report["announcements"] += 1

        if preview:
            report.setdefault("would_send", []).append(
                {
                    "familyId": family_id,
                    "skillId": news[0]["key"],
                    "skill": listed,
                    "title": title,
                    "body": body,
                    "alreadySent": all(item["told"] for item in news),
                    "theirLocalHour": local.hour,
                }
            )
            continue

        for item in news:
            await push_runs.claim(db, kind=SKILL_PUBLISHED, recipient_id=family_id, date_key=item["key"])
        report["sent"] += await push.send(
            db,
            to=push.Recipient(family_id=family_id),
            kind=SKILL_PUBLISHED,
            title=title,
            body=body,
            # The catalogue, where the thing being announced actually is.
            path="/learn",
            tag="news",
        )
        report["emailed"] = report.get("emailed", 0) + await email_notify.send(
            db, kind=SKILL_PUBLISHED, values={"skill": listed}, family_id=family_id, path="/learn"
        )

    return report


ANNOUNCEMENT = "system.announcement"

#: Who an announcement may be addressed to. An audience, never a person: the
#: route that sends one takes no recipient, like every other route here.
AUDIENCES = ("families", "staff", "everyone")


async def _every_family(db: AsyncIOMotorDatabase, *, after: str | None, limit: int) -> list[str]:
    """Family ids, a page at a time — all of them, browser or not.

    The jobs above read the token table because a family nobody can ring is not
    worth waking for. An announcement is also a record under the bell, and a
    family who never turned push on should still find it there.
    """
    query: dict[str, Any] = {} if after is None else {"_id": {"$gt": after}}
    rows = db.families.find(query, {"_id": 1}).sort("_id", 1).limit(limit)
    return [row["_id"] async for row in rows]


async def announcement(
    db: AsyncIOMotorDatabase,
    *,
    title: str,
    message: str,
    audience: str,
    preview: bool = False,
    sent_by: str | None = None,
    email: bool = False,
) -> dict[str, Any]:
    """An operator's own words, sent now, to the audience they picked.

    No clock and no ledger, unlike every other job here: pressing Send is the
    schedule, and each press is a new announcement. Quiet hours are not asked
    either — the operator chose the moment. Everything `push.send` enforces
    still applies: the master switch, `push.announcements`, a parent who has
    switched announcements off, and §9's unopened run.

    `preview` addresses nobody and reports who a real send would reach, with the
    live browsers among them, so the screen can say how many people Send means.

    Run inside the request rather than handed to `BackgroundTasks`. Cloud Run
    throttles an instance once it has answered, and an announcement has no
    hourly tick behind it to finish what a throttled run left — the operator
    waits a few seconds and is told what actually happened.
    """
    report: dict[str, Any] = {
        "job": "announcement",
        "preview": preview,
        "audience": audience,
        "families": 0,
        "staff": 0,
        "people": 0,
        "sent": 0,
    }
    if audience not in AUDIENCES:
        report["skipped"] = f"there is no audience called '{audience}'"
        return report
    if not await push.deployment_allows(db, ANNOUNCEMENT):
        report["skipped"] = "push notifications or announcements are switched off on this deployment"
        return report

    # The operator's own words, kept apart from the push wording built from
    # them: the email has its own subject and body around the same two values.
    raw = {"title": title or "Koda", "message": message}
    title, body = await push.wording(db, ANNOUNCEMENT, raw)
    report["title"], report["body"] = title, body
    emailing = email and await email_notify.deployment_allows(db, ANNOUNCEMENT)
    if email:
        report["emailed"] = 0
        if not emailing:
            report["emailSkipped"] = "notification or announcement emails are switched off on this deployment"
    # One tag per announcement, so two sent an hour apart sit side by side on a
    # lock screen rather than the second silently replacing the first.
    tag = f"announcement:{uuid4().hex[:12]}"
    reached: set[str] = set()

    if audience in ("families", "everyone"):
        cursor: str | None = None
        while True:
            page = await _every_family(db, after=cursor, limit=FAMILY_PAGE)
            for family_id in page:
                people = await push.adults_of(db, family_id)
                if not people:
                    continue
                report["families"] += 1
                reached.update(people)
                if not preview:
                    report["sent"] += await push.send(
                        db,
                        to=push.Recipient(family_id=family_id),
                        kind=ANNOUNCEMENT,
                        title=title,
                        body=body,
                        tag=tag,
                    )
                    if emailing:
                        report["emailed"] += await email_notify.send(
                            db, kind=ANNOUNCEMENT, values=raw, family_id=family_id
                        )
            if len(page) < FAMILY_PAGE:
                break
            cursor = page[-1]

    if audience in ("staff", "everyone"):
        for user_id in await users_repo.staff_ids(db):
            # A member of staff who is also a parent heard it with their family.
            if user_id in reached:
                continue
            reached.add(user_id)
            report["staff"] += 1
            if not preview:
                report["sent"] += await push.send_to_account(
                    db, user_id=user_id, kind=ANNOUNCEMENT, title=title, body=body, tag=tag
                )
                if emailing:
                    report["emailed"] += await email_notify.send(
                        db, kind=ANNOUNCEMENT, values=raw, user_ids=[user_id]
                    )

    report["people"] = len(reached)
    if preview:
        report["devices"] = await db.push_tokens.count_documents(
            {"disabledAt": None, "userId": {"$in": sorted(reached)}}
        )
        if emailing:
            # Verified addresses among them. A parent who switched announcement
            # emails off is still counted here, the way a muted browser is.
            report["emails"] = await db.users.count_documents(
                {
                    "_id": {"$in": sorted(reached)},
                    "email": {"$nin": [None, ""]},
                    "emailVerifiedAt": {"$ne": None},
                }
            )
    else:
        log.info(
            "announcement by %s to %s: %s people, %s delivered",
            sent_by, audience, report["people"], report["sent"],
        )
    return report


ABSENCE = "learn.absence"
DAILY_DIGEST = "learn.daily_digest"


def _rounds_text(rounds: int, language: str = notify_i18n.BASE) -> str:
    return notify_i18n.phrase(language, "rounds", rounds)


def _time_text(duration_ms: int, language: str = notify_i18n.BASE) -> str:
    """Minutes, with the noun attached — and honest about a very short session."""
    minutes = round(duration_ms / 60_000)
    if minutes < 1:
        return notify_i18n.phrase(language, "underAMinute")
    return notify_i18n.phrase(language, "minutes", minutes)


async def _progress_suffix(
    db: AsyncIOMotorDatabase,
    family_id: str,
    learner_id: str,
    days: list[str],
    *,
    next_up: bool,
    language: str = notify_i18n.BASE,
) -> str:
    """What changed in these days, for a summary or digest line: mastered, finding
    tricky, the daily time spent — and, for the week, the lesson to do next."""
    marks = await progress_marks.for_days(db, family_id, learner_id, days)
    parts: list[str] = []
    # Think, Read and Write, when it was more than lessons: "4 lessons, 1 book and 2 writing items".
    mix = await events_repo.rounds_by_category(db, family_id, learner_id, days)
    if mix["read"] or mix["write"]:
        counted = [
            notify_i18n.phrase(language, key, mix[part])
            for part, key in (("think", "lessonsCount"), ("read", "booksCount"), ("write", "writingCount"))
            if mix[part]
        ]
        parts.append(notify_i18n.join_names(counted, language))
    mastered = notify_i18n.join_names(
        [mastery.lesson_name(m["conceptKey"]) for m in marks if m["kind"] == "mastered" and m.get("conceptKey")],
        language,
    )
    if mastered:
        parts.append(notify_i18n.phrase(language, "mastered", lessons=mastered))
    tricky = notify_i18n.join_names(
        [mastery.lesson_name(m["conceptKey"]) for m in marks if m["kind"] == "stuck" and m.get("conceptKey")],
        language,
    )
    for key, draw in (("canWrite", False), ("canDraw", True)):
        learned = notify_i18n.join_names(
            [
                str(m["detail"].get("title"))
                for m in marks
                if m["kind"] == "can_write" and m.get("detail", {}).get("title") and bool(m["detail"].get("draw")) is draw
            ],
            language,
        )
        if learned:
            parts.append(notify_i18n.phrase(language, key, items=learned))
    books = notify_i18n.join_names(
        [str(m["detail"].get("title")) for m in marks if m["kind"] == "book_finished" and m.get("detail", {}).get("title")],
        language,
    )
    if books:
        parts.append(notify_i18n.phrase(language, "readBooks", books=books))
    if tricky:
        parts.append(notify_i18n.phrase(language, "tricky", lessons=tricky))
    if any(m["kind"] == "time_limit" for m in marks):
        parts.append(notify_i18n.phrase(language, "fullTime"))
    if next_up:
        upcoming = await mastery.next_step(db, family_id, learner_id)
        if upcoming:
            parts.append(notify_i18n.phrase(language, "nextUp", lesson=upcoming))
    separator = notify_i18n.phrase(language, "partSeparator")
    return "".join(f"{separator}{part}" for part in parts)


#: Names in the weekly push's news: two fit on a lock screen, the report card has the rest.
NEWS_NAMES = 2


async def _weekly_news(
    db: AsyncIOMotorDatabase, family_id: str, learner_id: str, days: list[str], language: str
) -> str:
    """The best thing that happened in the week, as one short sentence, or "".

    A skill mastered, else something the child can now write, else a book read.
    Never what went badly: that is for the report card, with its advice beside it.
    """
    marks = await progress_marks.for_days(db, family_id, learner_id, days)

    def titles(kind: str) -> list[str]:
        return [str(m["detail"]["title"]) for m in marks if m["kind"] == kind and (m.get("detail") or {}).get("title")]

    mastered = [mastery.lesson_name(m["conceptKey"]) for m in marks if m["kind"] == "mastered" and m.get("conceptKey")]
    for key, names in (
        ("newsMastered", mastered),
        ("newsCanWrite", titles("can_write")),
        ("newsReadBooks", titles("book_finished")),
    ):
        if names:
            newest = list(dict.fromkeys(reversed(names)))[:NEWS_NAMES]
            return notify_i18n.phrase(language, key, items=notify_i18n.join_names(newest, language))
    return ""


async def _family_clock(
    db: AsyncIOMotorDatabase, family_id: str, schedules: dict[str, dict[str, Any]]
) -> int | None:
    """The family's offset: a browser's own report first, the learning log second."""
    offset = next(
        (s["tzOffsetMinutes"] for s in schedules.values() if s["tzOffsetMinutes"] is not None),
        None,
    )
    if offset is None:
        offset = await events_repo.latest_tz_offset(db, family_id)
    return offset


async def absence_check(
    db: AsyncIOMotorDatabase,
    *,
    at: datetime | None = None,
    cursor: str | None = None,
    limit: int = FAMILY_PAGE,
    preview: bool = False,
) -> dict[str, Any]:
    """Tell a parent once when a child has been away longer than the threshold.

    **Once per gap, and provably.** The claim is keyed on the child's last day
    of practice, so every hourly tick after the first finds it taken, and a new
    gap — which can only begin after a new day of practice — has a new key.

    At the parent's own reminder hour and outside their quiet hours, like a
    reminder: this is news about an evening, not about an account. A child who
    has never practised is not "away", and is left to the practice reminder.
    """
    at = at or utc_now()
    report: dict[str, Any] = {
        "job": "absence-check",
        "preview": preview,
        "families": 0,
        "due": 0,
        "absences": 0,
        "sent": 0,
        "emailed": 0,
        "cursor": None,
    }

    job = await notify_jobs.get(db, "absence-check")
    if not preview and not job["enabled"]:
        report["skipped"] = JOB_OFF
        return report
    if not (
        await push.deployment_allows(db, ABSENCE) or await email_notify.deployment_allows(db, ABSENCE)
    ):
        report["skipped"] = "the deployment does not send absence messages"
        return report
    threshold = job["days"]

    families = await _every_family(db, after=cursor, limit=limit)
    report["families"] = len(families)
    if len(families) == limit:
        report["cursor"] = families[-1]

    for family_id in families:
        people = await push.adults_of(db, family_id)
        if not people:
            continue
        schedules = await notify_schedule.for_users(db, people)
        offset = await _family_clock(db, family_id, schedules)
        if offset is None:
            continue

        local = _local(at, offset)
        today = local.date().isoformat()
        due_now = (
            people
            if preview
            else [
                user_id
                for user_id in people
                if schedules[user_id]["reminderHour"] == local.hour
                and not notify_schedule.is_quiet(schedules[user_id], local.hour)
            ]
        )
        if not due_now:
            continue
        report["due"] += 1

        for learner in await learners_repo.for_family(db, family_id):
            learner_id = learner["_id"]
            days = await events_repo.practice_days(db, family_id, learner_id)
            away = streaks.days_away(days, today=today)
            if away is None or away < threshold:
                continue

            language = await notify_i18n.language_of_family(db, family_id)
            name = learner.get("displayName") or notify_i18n.phrase(language, "yourChild")
            values = {"learner": name, "away": _how_long(away, language)}
            title, body = await push.wording(db, ABSENCE, values, language=language)
            gap = days[0]
            report["absences"] += 1

            if preview:
                report.setdefault("would_send", []).append(
                    {
                        "familyId": family_id,
                        "learnerId": learner_id,
                        "learner": name,
                        "title": title,
                        "body": body,
                        "away": away,
                        "alreadySent": await push_runs.was_claimed(
                            db, kind=ABSENCE, recipient_id=f"{learner_id}:{due_now[0]}", date_key=gap
                        ),
                    }
                )
                continue

            path = f"/children/{learner_id}"
            for user_id in due_now:
                # Per child *and* per parent, like a reminder: two parents with
                # two hours each hear it at their own.
                if not await push_runs.claim(
                    db, kind=ABSENCE, recipient_id=f"{learner_id}:{user_id}", date_key=gap
                ):
                    continue
                report["sent"] += await push.send(
                    db,
                    to=push.Recipient(family_id=family_id, user_id=user_id),
                    kind=ABSENCE,
                    title=title,
                    body=body,
                    path=path,
                    tag=f"absence:{learner_id}",
                )
                report["emailed"] += await email_notify.send(
                    db, kind=ABSENCE, values=values, family_id=family_id, user_ids=[user_id], path=path
                )

    return report


async def daily_digest(
    db: AsyncIOMotorDatabase,
    *,
    at: datetime | None = None,
    cursor: str | None = None,
    limit: int = FAMILY_PAGE,
    preview: bool = False,
) -> dict[str, Any]:
    """The progress report for a parent who chose it daily, by phone and email.

    At the digest hour each parent chose, and only on a day with something in it: a digest that says nobody practised is the nag §1 rules
    out, and the absence message is already the one that speaks to a gap.
    """
    at = at or utc_now()
    report: dict[str, Any] = {
        "job": "daily-digest",
        "preview": preview,
        "families": 0,
        "due": 0,
        "digests": 0,
        "sent": 0,
        "emailed": 0,
        "cursor": None,
    }

    if not preview and not (await notify_jobs.get(db, "daily-digest"))["enabled"]:
        report["skipped"] = JOB_OFF
        return report
    emailing = await email_notify.deployment_allows(db, DAILY_DIGEST)
    pushing = await push.deployment_allows(db, DAILY_DIGEST)
    if not (emailing or pushing):
        report["skipped"] = "the deployment does not send a daily digest"
        return report

    families = await _every_family(db, after=cursor, limit=limit)
    report["families"] = len(families)
    if len(families) == limit:
        report["cursor"] = families[-1]

    for family_id in families:
        people = await push.adults_of(db, family_id)
        if not people:
            continue
        by_email = await notify_prefs.for_users(db, people, channel=email_notify.CHANNEL)
        by_push = await notify_prefs.for_users(db, people)
        wanting = [
            user_id
            for user_id in people
            if (emailing and email_notify.wanted_by(DAILY_DIGEST, by_email.get(user_id)))
            or (pushing and push.wanted_by(DAILY_DIGEST, by_push.get(user_id)))
        ]
        if not wanting:
            continue
        schedules = await notify_schedule.for_users(db, wanting)
        offset = await _family_clock(db, family_id, schedules)
        if offset is None:
            continue

        local = _local(at, offset)
        today = local.date().isoformat()
        due_now = (
            wanting
            if preview
            else [user_id for user_id in wanting if schedules[user_id]["digestHour"] == local.hour]
        )
        if not due_now:
            continue
        report["due"] += 1

        lines: list[str] = []
        # A lock screen shows about two lines, so the phone gets the count and
        # the time, and the email adds what changed.
        short: list[str] = []
        language = await notify_i18n.language_of_family(db, family_id)
        for learner in await learners_repo.for_family(db, family_id):
            rounds, spent_ms = await events_repo.rounds_and_time(db, family_id, learner["_id"], [today])
            if not rounds:
                continue
            line = notify_i18n.phrase(
                language,
                "digestLine",
                learner=learner.get("displayName") or notify_i18n.phrase(language, "yourChild"),
                rounds=_rounds_text(rounds, language),
                time=_time_text(spent_ms, language),
            )
            short.append(line)
            if rounds >= await milestones.goal_for(db, family_id, learner["_id"]):
                line += notify_i18n.phrase(language, "goalMetToday")
            line += await _progress_suffix(
                db, family_id, learner["_id"], [today], next_up=False, language=language
            )
            lines.append(line)
        if not lines:
            continue

        summary = "\n".join(lines)
        report["digests"] += 1
        if preview:
            report.setdefault("would_send", []).append(
                {"familyId": family_id, "title": "Daily digest", "body": summary, "people": len(due_now)}
            )
            continue

        for user_id in due_now:
            if not await push_runs.claim(db, kind=DAILY_DIGEST, recipient_id=user_id, date_key=today):
                continue
            title, body = await push.wording(
                db, DAILY_DIGEST, {"summary": "\n".join(short)}, language=language
            )
            if pushing and not notify_schedule.is_quiet(schedules[user_id], local.hour):
                report["sent"] += await push.send(
                    db,
                    to=push.Recipient(family_id=family_id, user_id=user_id),
                    kind=DAILY_DIGEST,
                    title=title,
                    body=body,
                    path="/children",
                )
            report["emailed"] += await email_notify.send(
                db, kind=DAILY_DIGEST, values={"summary": summary}, family_id=family_id, user_ids=[user_id]
            )

    return report


async def run_to_end(job: Any, db: AsyncIOMotorDatabase, *, at: datetime | None = None) -> dict[str, Any]:
    """Page a family job through every family, adding up what it did. Never raises.

    For the jobs that ride another job's hourly call: there is no scheduler
    retry of their own to finish a run cut short, so this one does not stop at
    the first page, and a failure part way is logged and left to the next tick —
    which the ledger makes safe to repeat.
    """
    total: dict[str, Any] = {}
    cursor: str | None = None
    try:
        while True:
            report = await job(db, at=at, cursor=cursor)
            for key, value in report.items():
                if key not in total:
                    total[key] = value
                elif isinstance(value, int) and not isinstance(value, bool):
                    total[key] += value
            cursor = report.get("cursor")
            if not cursor or report.get("skipped"):
                break
    except Exception:  # noqa: BLE001 — the next hourly tick continues it
        log.exception("%s failed part way; the next tick continues it", getattr(job, "__name__", job))
        total["failed"] = True
    total["cursor"] = None
    return total


async def token_sweep(db: AsyncIOMotorDatabase) -> dict[str, Any]:
    """The nightly tidy, for the three collections push leaves behind.

    All four are unbounded without it, and each grows for a different reason: a
    token nobody refreshed, a notification nobody will ever scroll back to, a
    claim no job could still repeat, a send nobody will ask about again. None is
    urgent, which is why they share one job at three in the morning rather than
    each getting a timer.
    """
    if not (await notify_jobs.get(db, "token-sweep"))["enabled"]:
        return {"job": "token-sweep", "skipped": JOB_OFF}

    report = {
        "job": "token-sweep",
        "tokens": await push_tokens.sweep(db),
        "notifications": await notifications.sweep(db),
        "runs": await push_runs.sweep(db),
        "log": await push_log.sweep(db),
    }
    log.info("token sweep: %s", report)
    return report


PRACTICE_REMINDER = "learn.practice_reminder"
STREAK_ENDING = "learn.streak_ending"


def _how_long(away: int | None, language: str = notify_i18n.BASE) -> str:
    """How long it has been, as the reminder says it out loud.

    The noun travels with the number, for the reason the weekly summary already
    gives: a body reading "It's been 1 days" is the sort of thing a nine-year-old
    reads aloud to their parent.

    `None` — a child who has never finished anything — becomes "a while" rather
    than a count. It is the one case where the sentence cannot be precise, and
    the alternative is a second kind and a second operator switch to say one
    extra thing on the evening somebody first gets round to starting.
    """
    if away is None:
        return notify_i18n.phrase(language, "aWhile")
    return notify_i18n.phrase(language, "aDay") if away <= 1 else notify_i18n.phrase(language, "days", away)

#: How late a streak warning may go out.
#:
#: Sent with the reminder rather than on its own schedule: a family who hears
#: "time to practise" at five and "the streak ends today" at eight has been
#: notified twice about one evening, which is how a courtesy becomes a nag. One
#: tick, and the streak line replaces the reminder when there is a streak at
#: stake — it is the same sentence with more reason behind it.
async def daily_reminders(
    db: AsyncIOMotorDatabase,
    *,
    at: datetime | None = None,
    cursor: str | None = None,
    limit: int = FAMILY_PAGE,
    preview: bool = False,
) -> dict[str, Any]:
    """Remind whoever asked to be reminded, at the hour they chose.

    Hourly, and the filter is per *person* rather than per family: two parents
    on one account may have picked different hours, and one of them having
    already been reminded is not a reason the other has been.

    Three gates before anything is composed, in the order that costs least:
    the deployment's switch, then whether it is that person's hour, then
    whether the child has already practised — because the last is a query and
    the first two are arithmetic.

    Quiet hours are checked even though the chosen hour is the person's own: a
    parent who picks 22:00 and has quiet hours from 21:00 has contradicted
    themselves, and the window is the one that says "not now" out loud.
    """
    at = at or utc_now()
    report: dict[str, Any] = {
        "job": "daily-reminders",
        "preview": preview,
        "families": 0,
        "due": 0,
        "reminders": 0,
        "streaks": 0,
        "sent": 0,
        "cursor": None,
    }

    if not preview and not (await notify_jobs.get(db, "daily-reminders"))["enabled"]:
        report["skipped"] = JOB_OFF
        return report

    allows_reminder = await push.deployment_allows(db, PRACTICE_REMINDER)
    allows_streak = await push.deployment_allows(db, STREAK_ENDING)
    if not (allows_reminder or allows_streak):
        report["skipped"] = "the deployment does not send reminders"
        return report

    families = await _families_with_browsers(db, after=cursor, limit=limit)
    report["families"] = len(families)
    if len(families) == limit:
        report["cursor"] = families[-1]

    for family_id in families:
        # Who in this family wants either kind, and at what hour.
        people = await push.adults_of(db, family_id)
        if not people:
            continue
        prefs = await notify_prefs.for_users(db, people)
        schedules = await notify_schedule.for_users(db, people)

        # The browser's own report first, the learning log second.
        #
        # The order matters here and nowhere else. A reminder is *for* a child
        # who has not practised, and one who never has leaves no event to read a
        # timezone from — so reading the log first would have worked for every
        # family except exactly the ones this kind exists for.
        offset = next(
            (s["tzOffsetMinutes"] for s in schedules.values() if s["tzOffsetMinutes"] is not None),
            None,
        )
        if offset is None:
            offset = await events_repo.latest_tz_offset(db, family_id)
        if offset is None:
            # Nobody has told us what hour it is where they are, and guessing
            # would ring somebody in the middle of their night.
            continue

        local = _local(at, offset)
        today = local.date().isoformat()
        language = await notify_i18n.language_of_family(db, family_id)

        eligible = [
            user_id
            for user_id in people
            if not notify_schedule.is_quiet(schedules[user_id], local.hour)
            and (
                (allows_reminder and push.wanted_by(PRACTICE_REMINDER, prefs.get(user_id)))
                or (allows_streak and push.wanted_by(STREAK_ENDING, prefs.get(user_id)))
            )
        ]
        if not preview and not eligible:
            continue
        again = await remind_later.due(db, eligible, day=today, hour=local.hour)
        settings_of = {
            doc["key"]: doc.get("body") or {}
            async for doc in db.docs.find(
                {"familyId": family_id, "kind": "childSettings", "deletedAt": None},
                {"key": 1, "body": 1},
            )
        }
        counted_family = False
        for learner in await learners_repo.for_family(db, family_id):
            learner_id = learner["_id"]
            body = settings_of.get(learner_id, {})
            rule = study_day(body, local.date())
            asked = {user_id for user_id in eligible if (user_id, learner_id) in again}
            due_now = [
                user_id for user_id in eligible
                if user_id in asked
                or (
                    reminder_day(body, local.date())
                    and reminder_due(rule, schedules[user_id]["reminderHour"], local.hour)
                )
            ]
            if not preview and not due_now:
                continue
            if not counted_family:
                report["due"] += 1
                counted_family = True
            name = learner.get("displayName") or notify_i18n.phrase(language, "yourChild")

            if await events_repo.practised_on(db, family_id, learner_id, today):
                # The whole point of the kind. A child who has already had a go
                # is a child nobody needs telling about.
                continue

            # A streak at stake outranks a plain reminder: same evening, better
            # reason, and never both. Both figures come back from one read — see
            # `streaks.for_reminder`.
            at_stake, away = await streaks.for_reminder(db, family_id, learner_id, today=today)
            kind = STREAK_ENDING if at_stake and allows_streak else PRACTICE_REMINDER
            if kind == PRACTICE_REMINDER and not allows_reminder:
                continue

            values = {"learner": name, "days": at_stake, "away": _how_long(away, language)}
            title, body = await push.wording(db, kind, values, language=language)

            if preview:
                report.setdefault("would_send", []).append(
                    {
                        "familyId": family_id,
                        "learnerId": learner_id,
                        "learner": name,
                        "kind": kind,
                        "title": title,
                        "body": body,
                        "streak": at_stake,
                        "people": len(due_now),
                    }
                )
                continue

            # Only the parents whose hour this is. A family send here rang every
            # adult who wanted reminders at the *first* parent's hour, and the
            # claim then stopped the second parent's own hour sending anything.
            for user_id in due_now:
                if not push.wanted_by(kind, prefs.get(user_id)):
                    continue
                # "In 1 hour" is a second reminder the parent asked for, so it
                # has a claim of its own.
                date_key = f"{today}:later" if user_id in asked else today
                if not await push_runs.claim(
                    db, kind=kind, recipient_id=f"{learner_id}:{user_id}", date_key=date_key
                ):
                    continue

                report["streaks" if kind == STREAK_ENDING else "reminders"] += 1
                report["sent"] += await push.send(
                    db,
                    to=push.Recipient(family_id=family_id, user_id=user_id),
                    kind=kind,
                    title=title,
                    body=body,
                    # The page with the button that hands the device to the child.
                    path="/children",
                    tag=f"{'streak' if kind == STREAK_ENDING else 'remind'}:{learner_id}",
                    later=None if user_id in asked else remind_later.token(user_id, learner_id, offset),
                )

    return report
