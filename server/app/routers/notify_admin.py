"""What goes out to families, as its owner runs it: four messages on a schedule,
the news they write, and what was sent lately."""

from collections.abc import Sequence
from datetime import datetime, timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import Field, model_validator

from app.deps import AUTHENTICATED, Db, require
from app.errors import AppError, NotFound
from app.models.auth import Principal
from app.models.common import Model, now
from app.notify_groups import GROUP_OF, GROUPS, JOBS, WEEKLY
from app.push_defaults import BODY_MAX, BY_KIND, TITLE_MAX
from app.repos import notify_jobs
from app.repos import system as system_repo
from app.security.rate_limit import PUSH_TEST_PER_ACCOUNT, limiter
from app.services import news as news_service

router = APIRouter(prefix="/system/notify", tags=["system"], dependencies=[AUTHENTICATED])

CanOperate = Annotated[Principal, Depends(require("system:write"))]


class GroupOut(Model):
    id: str
    on: bool
    #: Which ways it goes out, by the switches under Advanced.
    phone: bool
    email: bool
    #: Monday is 0. Only the weekly report and the news have a day.
    weekday: int | None = None
    #: The report's or the news' hour; for the reminder, the hour of a family that chose none.
    hour: int | None = None
    #: The daily report's hour.
    daily_hour: int | None = Field(default=None, alias="dailyHour")
    #: Days away before a parent is told.
    days: int | None = None


class GroupIn(Model):
    on: bool | None = None
    weekday: int | None = Field(default=None, ge=0, le=6)
    hour: int | None = Field(default=None, ge=0, le=23)
    daily_hour: int | None = Field(default=None, alias="dailyHour", ge=0, le=23)
    days: int | None = Field(default=None, ge=1, le=60)


#: The kind a row speaks for: the report's weekly one, the news' new skills.
MAIN = {"reminder": "learn.practice_reminder", "report": WEEKLY, "news": "learn.skill_published"}
#: Behind a row, but no longer on any screen: a row never switches it on.
RETIRED = "learn.streak_ending"


def _switches(kinds: Sequence[str]) -> tuple[list[str], list[str]]:
    """The settings that let these kinds out, by phone and by email."""
    phone = [BY_KIND[kind].get("settingId") for kind in kinds]
    email = [(BY_KIND[kind].get("email") or {}).get("settingId") for kind in kinds]
    return [s for s in phone if s], [s for s in email if s]


async def _any_on(db, settings: list[str]) -> bool:
    return any([await system_repo.value_of(db, setting, True) for setting in settings])


async def _groups(db) -> list[GroupOut]:
    jobs = {row["id"]: row for row in await notify_jobs.all_jobs(db)}
    rows = []
    for name in GROUPS:
        by_phone, by_email = _switches([MAIN[name]] if name in MAIN else GROUPS[name])
        phone, email = await _any_on(db, by_phone), await _any_on(db, by_email)
        if name == "needs":
            rows.append(GroupOut(id=name, on=phone or email, phone=phone, email=email, days=jobs["absence-check"]["days"]))
            continue
        main = jobs[JOBS[name][0]]
        rows.append(
            GroupOut(
                id=name,
                # The clock and the switch: with either one off, nothing goes.
                on=any(jobs[job]["enabled"] for job in JOBS[name]) and (phone or email),
                phone=phone,
                email=email,
                weekday=main["weekday"],
                hour=main["hour"],
                dailyHour=jobs["daily-digest"]["hour"] if name == "report" else None,
            )
        )
    return rows


@router.get("/groups")
async def groups(db: Db, p: CanOperate) -> list[GroupOut]:
    return await _groups(db)


@router.patch("/groups/{name}")
async def change_group(name: str, body: GroupIn, db: Db, p: CanOperate) -> list[GroupOut]:
    if name not in GROUPS:
        raise NotFound(f"There is no message called '{name}'.")
    # On opens every way out. Off stops the clock, and only "needs you" has none.
    if body.on or (name == "needs" and body.on is False):
        by_phone, by_email = _switches([kind for kind in GROUPS[name] if kind != RETIRED])
        for setting in by_phone + by_email:
            if await system_repo.value_of(db, setting, True) != body.on:
                await system_repo.set_value(db, setting, body.on, p.subject_id)
    if name == "needs":
        if body.days is not None:
            await notify_jobs.save(db, "absence-check", days=body.days, updated_by=p.subject_id)
        return await _groups(db)
    for index, job in enumerate(JOBS[name]):
        hour = body.hour if index == 0 else body.daily_hour
        if body.on is None and hour is None and body.weekday is None:
            continue
        await notify_jobs.save(db, job, enabled=body.on, weekday=body.weekday, hour=hour, updated_by=p.subject_id)
    return await _groups(db)


class SentOut(Model):
    """One message's day: how many people were told, and how many opened it."""

    group: str
    title: str
    at: str
    people: int
    opened: int


@router.get("/sent")
async def sent(db: Db, p: CanOperate, offset: Annotated[int, Query(ge=-840, le=840)] = 0) -> list[SentOut]:
    """The last fortnight, a line per message per day on the reader's own calendar."""
    zone = f"{'-' if offset < 0 else '+'}{abs(offset) // 60:02d}:{abs(offset) % 60:02d}"
    pipeline = [
        {"$match": {"at": {"$gte": now() - timedelta(days=14)}, "kind": {"$in": list(GROUP_OF)}}},
        {"$sort": {"at": -1}},
        {
            "$group": {
                "_id": {
                    "kind": "$kind",
                    "day": {"$dateToString": {"date": "$at", "format": "%Y-%m-%d", "timezone": zone}},
                    # Two pieces of news on one day are two lines.
                    "title": {"$cond": [{"$eq": ["$kind", "system.announcement"]}, "$title", None]},
                },
                "title": {"$first": "$title"},
                "at": {"$max": "$at"},
                "people": {"$push": "$people"},
                "opened": {"$sum": {"$cond": [{"$ifNull": ["$openedAt", False]}, 1, 0]}},
            }
        },
        {"$sort": {"at": -1}},
        {"$limit": 12},
    ]
    return [
        SentOut(
            group=GROUP_OF[row["_id"]["kind"]],
            title=row["title"] if row["_id"]["kind"] == "system.announcement" else "",
            at=row["at"].isoformat(),
            people=len({person for told in row["people"] for person in told}),
            opened=row["opened"],
        )
        async for row in db.push_log.aggregate(pipeline)
    ]


class Words(Model):
    title: str = Field(default="", max_length=TITLE_MAX)
    message: str = Field(default="", max_length=BODY_MAX)


class NewsIn(Model):
    title: str = Field(min_length=1, max_length=TITLE_MAX)
    message: str = Field(min_length=1, max_length=BODY_MAX)
    #: The same news for a family that reads Khmer. Left empty, they get the English.
    km: Words | None = None
    #: Pre-K is -1, Kindergarten 0. None is every family.
    grades: list[Annotated[int, Field(ge=-1, le=12)]] | None = Field(default=None, min_length=1, max_length=14)
    #: One of the app's own pictures, for the top of the email.
    image: str | None = Field(default=None, max_length=200, pattern=r"^/[A-Za-z0-9_\-/]+\.(webp|png|jpg)$")
    #: None sends it now.
    send_at: datetime | None = Field(default=None, alias="sendAt")

    @model_validator(mode="after")
    def tidy(self) -> "NewsIn":
        self.title, self.message = self.title.strip(), self.message.strip()
        if not self.title or not self.message:
            raise ValueError("Write a title and a message.")
        if self.send_at and self.send_at.tzinfo is None:
            raise ValueError("The time needs its timezone.")
        return self

    def row(self) -> dict[str, Any]:
        return {
            "title": self.title,
            "message": self.message,
            "km": self.km.model_dump() if self.km else None,
            "grades": self.grades,
            "image": self.image,
            "sendAt": self.send_at or now(),
        }


class NewsOut(Model):
    id: str
    title: str
    message: str
    grades: list[int] | None
    status: Literal["scheduled", "sending", "sent"]
    send_at: str = Field(alias="sendAt")
    families: int = 0
    people: int = 0


def _news_out(row: dict[str, Any]) -> NewsOut:
    return NewsOut(
        id=row["_id"],
        title=row["title"],
        message=row["message"],
        grades=row.get("grades"),
        status=row["status"],
        sendAt=row["sendAt"].isoformat(),
        families=row.get("families", 0),
        people=row.get("people", 0),
    )


@router.get("/news")
async def waiting(db: Db, p: CanOperate) -> list[NewsOut]:
    """News still to go, soonest first."""
    rows = db.notify_news.find({"status": {"$ne": "sent"}}).sort("sendAt", 1).limit(50)
    return [_news_out(row) async for row in rows]


@router.post("/news/reach")
async def news_reach(body: NewsIn, db: Db, p: CanOperate) -> dict[str, int]:
    return await news_service.reach(db, body.row())


@router.post("/news/test")
async def news_test(body: NewsIn, db: Db, p: CanOperate, language: Literal["en", "km"] = "en") -> dict[str, int]:
    await limiter.hit(db, "push:test", p.subject_id, PUSH_TEST_PER_ACCOUNT)
    return await news_service.test(db, body.row(), p.subject_id, language)


@router.post("/news", status_code=201)
async def write_news(body: NewsIn, db: Db, p: CanOperate) -> NewsOut:
    if body.send_at and not now() < body.send_at < now() + timedelta(days=90):
        raise AppError(400, "bad_time", "Pick a time in the next 90 days.")
    if not body.send_at:
        await limiter.hit(db, "push:announcement", p.subject_id, PUSH_TEST_PER_ACCOUNT)
    row = await news_service.create(db, body.row(), by=p.subject_id)
    if not body.send_at:
        row = await news_service.deliver(db, row["_id"]) or row
    return _news_out(row)


@router.delete("/news/{news_id}", status_code=204)
async def cancel_news(news_id: str, db: Db, p: CanOperate) -> None:
    gone = await db.notify_news.delete_one({"_id": news_id, "status": "scheduled"})
    if not gone.deleted_count:
        raise NotFound("This news has already gone, or was cancelled.")
