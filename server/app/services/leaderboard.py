"""Weekly star board over private, append-only learning events.

The client reports outcomes, not rewards. Stars are worked out here from the
answers, with the same star rule the app uses, so a device cannot claim its way
up the board. A lesson counts once a day, at its best: learning more moves a
child up, repeating one easy lesson does not.
"""

import math
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase


@dataclass(frozen=True)
class ScoringRules:
    three_star_at: float = 0.9
    two_star_at: float = 0.6


DEFAULT_RULES = ScoringRules()


def _number(value: Any, fallback: float) -> float:
    if isinstance(value, bool):
        return fallback
    try:
        number = float(value)
    except (TypeError, ValueError):
        return fallback
    return number if math.isfinite(number) else fallback


def _clamp(value: float, low: float, high: float) -> float:
    return min(high, max(low, value))


def sanitise_rules(raw: dict[str, Any] | None) -> ScoringRules:
    """Mirror the browser's scoring bounds while failing safely on bad data."""
    value = raw or {}
    two_star_at = _clamp(
        _number(value.get("twoStarAt"), DEFAULT_RULES.two_star_at), 0, 1
    )
    three_star_at = _clamp(
        _number(value.get("threeStarAt"), DEFAULT_RULES.three_star_at),
        two_star_at,
        1,
    )
    return ScoringRules(three_star_at=three_star_at, two_star_at=two_star_at)


def week_bounds(at: datetime, tz_offset_minutes: int) -> tuple[date, date]:
    """The Monday-to-Sunday week containing ``at`` in the requested offset."""
    if at.tzinfo is None:
        at = at.replace(tzinfo=UTC)
    local_day = (at.astimezone(UTC) + timedelta(minutes=tz_offset_minutes)).date()
    start = local_day - timedelta(days=local_day.weekday())
    return start, start + timedelta(days=6)


def _finite(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)


def stars_for_event(event: dict[str, Any], rules: ScoringRules) -> int:
    """The stars one finished lesson earned: 1 to 3, or 0 when nothing was answered or won."""
    questions, correct = event.get("questionsAnswered"), event.get("correctFirstTry")
    if not _finite(questions) or not _finite(correct) or int(questions) <= 0:
        return 0
    accuracy = min(int(questions), max(0, int(correct))) / int(questions)
    stars = 3 if accuracy >= rules.three_star_at else 2 if accuracy >= rules.two_star_at else 1
    # The app may know a round was worth less (a word not found). It can never claim more.
    claimed = event.get("stars")
    return min(stars, max(0, int(claimed))) if _finite(claimed) else stars


async def weekly_stars(
    db: AsyncIOMotorDatabase,
    subjects: list[tuple[str, str]],
    start: date,
    end: date,
) -> dict[tuple[str, str], int]:
    """Stars earned in the week, keyed by ``(family id, learner id)`` for exact subjects."""
    if not subjects:
        return {}
    scoring = await db.defaults.find_one({"_id": "scoring"}, {"value": 1})
    rules = sanitise_rules(scoring.get("value") if scoring else None)
    fields = (
        "familyId", "learnerId", "localDay", "skillId", "lessonId",
        "questionsAnswered", "correctFirstTry", "stars",
    )
    best: dict[tuple[str, str], dict[tuple[Any, ...], int]] = {subject: {} for subject in subjects}
    # Public boards can contain many learners. Chunk the exact tenant/learner
    # pairs so one large public opt-in set never creates an oversized Mongo
    # query document.
    for offset in range(0, len(subjects), 200):
        query = {
            "type": "lesson_completed",
            "entry": {"$ne": "preview"},
            "localDay": {"$gte": start.isoformat(), "$lte": end.isoformat()},
            "$or": [
                {"familyId": family_id, "learnerId": learner_id}
                for family_id, learner_id in subjects[offset : offset + 200]
            ],
        }
        async for event in db.events.find(query, dict.fromkeys(fields, 1)):
            lessons = best.get((event.get("familyId"), event.get("learnerId")))
            if lessons is None:
                continue
            lesson = (event.get("localDay"), event.get("skillId"), event.get("lessonId"))
            lessons[lesson] = max(lessons.get(lesson, 0), stars_for_event(event, rules))
    return {subject: sum(lessons.values()) for subject, lessons in best.items()}
