""" "In 1 hour" on a study reminder.

The button is pressed on a lock screen, in a service worker that is signed in
to nothing, so what authorises it is a signed link naming one parent and one
child, good for the evening it was sent. It moves that one reminder and can do
nothing else. The hourly `daily-reminders` run reads the note this leaves.
"""

from datetime import UTC, datetime, timedelta

import jwt
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.common import now
from app.settings import settings

AUDIENCE = "koda-remind-later"
TTL = timedelta(hours=6)


def token(user_id: str, learner_id: str, offset_minutes: int) -> str:
    cfg = settings()
    issued = datetime.now(UTC)
    claims = {
        "sub": user_id,
        "learner": learner_id,
        "offset": offset_minutes,
        "aud": AUDIENCE,
        "iat": issued,
        "exp": issued + TTL,
    }
    return jwt.encode(claims, cfg.jwt_secret, algorithm=cfg.jwt_algorithm)


async def snooze(db: AsyncIOMotorDatabase, raw: str, *, at: datetime | None = None) -> bool:
    """Ask again on the hourly run nearest to an hour from now. False for a link that says nothing."""
    cfg = settings()
    try:
        claims = jwt.decode(raw, cfg.jwt_secret, algorithms=[cfg.jwt_algorithm], audience=AUDIENCE)
    except jwt.InvalidTokenError:
        return False
    user_id, learner_id, offset = claims.get("sub"), claims.get("learner"), claims.get("offset")
    if not isinstance(user_id, str) or not isinstance(learner_id, str) or not isinstance(offset, int):
        return False
    due = (at or now()) + timedelta(minutes=offset, hours=1)
    await db.notify_later.update_one(
        {"_id": f"{user_id}:{learner_id}"},
        {"$set": {"userId": user_id, "learnerId": learner_id, "day": due.date().isoformat(), "hour": due.hour, "at": now()}},
        upsert=True,
    )
    return True


async def due(db: AsyncIOMotorDatabase, user_ids: list[str], *, day: str, hour: int) -> set[tuple[str, str]]:
    """(parent, child) pairs who asked to be reminded again at this hour."""
    rows = db.notify_later.find({"userId": {"$in": user_ids}, "day": day, "hour": hour})
    return {(row["userId"], row["learnerId"]) async for row in rows}
