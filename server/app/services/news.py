"""News an operator writes: to families, in their language, now or at a set time.

A row in `notify_news` is the whole state. The hourly run sends what is due, and
"now" is the same send without the wait. Each family is claimed as it is told,
so a run cut short is finished by the next one and nobody hears it twice.
"""

import logging
from datetime import datetime, timedelta
from typing import Any
from uuid import uuid4

from motor.motor_asyncio import AsyncIOMotorDatabase

from app import notify_i18n
from app.models.common import now
from app.repos import learners as learners_repo
from app.repos import push_runs
from app.services import email_notify, push

log = logging.getLogger("koda.news")

KIND = "system.announcement"

#: A send still "sending" after this long was cut short, and may be picked up again.
STALLED = timedelta(minutes=30)


def _in_grades(grades: list[int] | None, children: list[tuple[int | None, int | None]]) -> bool:
    """Whether a child is in one of these grades: Pre-K is -1, Kindergarten 0.

    A parent's own choice of grade first; else by age, where grade 2 is seven or
    eight. A child nobody gave an age counts, rather than never hearing news.
    """
    if grades is None:
        return True
    for grade, age in children:
        if grade is not None:
            if grade in grades:
                return True
        elif age is None or any(g + 5 <= age <= g + 6 for g in grades):
            return True
    return False


async def _children(db: AsyncIOMotorDatabase, family_id: str, year: int) -> list[tuple[int | None, int | None]]:
    grades: dict[str, int] = {}
    async for doc in db.docs.find({"familyId": family_id, "kind": "childSettings", "deletedAt": None}, {"key": 1, "body.schoolGrade": 1}):
        grade = (doc.get("body") or {}).get("schoolGrade")
        if isinstance(grade, int):
            grades[doc["key"]] = grade
    return [
        (grades.get(row["_id"]), year - int(row["birthYear"]) if row.get("birthYear") else None)
        for row in await learners_repo.for_family(db, family_id)
    ]


def _words(item: dict[str, Any], language: str) -> dict[str, str]:
    """This item in a family's language, else in English."""
    local = item.get("km") if language == "km" else None
    return {
        "title": (local or {}).get("title") or item["title"],
        "message": (local or {}).get("message") or item["message"],
    }


async def _audience(db: AsyncIOMotorDatabase, item: dict[str, Any]):
    """Each family this is for, with its adults."""
    async for row in db.families.find({}, {"_id": 1}).sort("_id", 1):
        family_id = row["_id"]
        people = await push.adults_of(db, family_id)
        if people and _in_grades(item.get("grades"), await _children(db, family_id, now().year)):
            yield family_id, people


async def reach(db: AsyncIOMotorDatabase, item: dict[str, Any]) -> dict[str, int]:
    """Who a send would reach. Sends nothing."""
    families, adults = 0, set()
    async for _, people in _audience(db, item):
        families += 1
        adults.update(people)
    return {"families": families, "people": len(adults)}


async def create(db: AsyncIOMotorDatabase, item: dict[str, Any], *, by: str | None) -> dict[str, Any]:
    row = {**item, "_id": f"news_{uuid4().hex[:16]}", "status": "scheduled", "by": by, "at": now()}
    await db.notify_news.insert_one(row)
    return row


async def deliver(db: AsyncIOMotorDatabase, news_id: str) -> dict[str, Any] | None:
    """Send one item, once per family. None when another run already has it."""
    moment = now()
    item = await db.notify_news.find_one_and_update(
        {
            "_id": news_id,
            "$or": [{"status": "scheduled"}, {"status": "sending", "startedAt": {"$lt": moment - STALLED}}],
        },
        {"$set": {"status": "sending", "startedAt": moment}},
    )
    if item is None:
        return None
    async for family_id, people in _audience(db, item):
        if not await push_runs.claim(db, kind=KIND, recipient_id=family_id, date_key=news_id):
            continue
        language = await notify_i18n.language_of_family(db, family_id)
        words = _words(item, language)
        title, body = await push.wording(db, KIND, words, language=language)
        rang = await push.send(db, to=push.Recipient(family_id=family_id), kind=KIND, title=title, body=body, path="/learn", tag=news_id)
        mailed = await email_notify.send(db, kind=KIND, values=words, family_id=family_id, path="/learn", image=item.get("image"))
        # Counted as it goes, so a run cut short still adds up when it is finished.
        await db.notify_news.update_one(
            {"_id": news_id},
            {"$inc": {"families": 1, "people": len(people), "rang": rang, "mailed": mailed}},
        )
    await db.notify_news.update_one({"_id": news_id}, {"$set": {"status": "sent", "sentAt": now()}})
    return await db.notify_news.find_one({"_id": news_id})


async def send_due(db: AsyncIOMotorDatabase, *, at: datetime | None = None) -> dict[str, Any]:
    """The hourly run: everything whose time has come. Never raises."""
    moment = at or now()
    sent = 0
    due = await db.notify_news.find(
        {
            "$or": [
                {"status": "scheduled", "sendAt": {"$lte": moment}},
                {"status": "sending", "startedAt": {"$lt": moment - STALLED}},
            ]
        },
        {"_id": 1},
    ).to_list(length=50)
    for row in due:
        try:
            sent += await deliver(db, row["_id"]) is not None
        except Exception:  # noqa: BLE001 — the next hourly run finishes it
            log.exception("news %s was cut short", row["_id"])
    return {"job": "news", "sent": sent}


async def test(db: AsyncIOMotorDatabase, item: dict[str, Any], user_id: str, language: str) -> dict[str, int]:
    """The same words to the operator's own devices and address, and nobody else's."""
    words = _words(item, language)
    title, body = await push.wording(db, KIND, words, language=language)
    rang = await push.send_to_account(db, user_id=user_id, kind=KIND, title=title, body=body, path="/learn")
    mailed = await email_notify.send(db, kind=KIND, values=words, user_ids=[user_id], path="/learn", image=item.get("image"))
    return {"rang": rang, "mailed": mailed}
