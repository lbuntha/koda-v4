"""Content only. Growth and visit history belong to the learner."""
import json
from datetime import date, timedelta
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field

from app.models.city_cards import Place, Short, Text
from app.models.common import Model
from app.models.content_languages import missing
from app.models.daily_puzzle import PICTURE
from app.services.study_schedule import study_day
from app.system_defaults import SCHOOL, SCHOOL_CLOCKS

ROOT = Path(__file__).resolve().parents[1]
CATALOG = json.loads((ROOT / "city_growth.json").read_text())
DEFAULT = json.loads((ROOT / "city_program.json").read_text())


class Question(Model):
    prompt: Text
    choices: list[Short] = Field(min_length=2, max_length=4)
    answer: int = Field(ge=0, le=3, strict=True)


class Visit(Model):
    id: str = Field(pattern="^[a-z][a-z0-9-]{0,47}$")
    name: Short
    kind: Literal["visitor", "event"]
    place: Place
    firstDay: date
    repeatDays: int = Field(ge=1, le=365, strict=True)
    startMinute: int = Field(ge=0, lt=1440, strict=True)
    endMinute: int = Field(ge=1, le=1440, strict=True)
    questions: list[Question] = Field(min_length=2, max_length=5)


class Growth(Model):
    need: Text
    stages: list[Short] = Field(min_length=2, max_length=20)
    # Optional Art picture per stage ("" = use the 3D model). Shown on the My City card.
    pictures: list[Annotated[str, Field(max_length=80, pattern=PICTURE)]] = Field(
        default_factory=list, max_length=20
    )


class Program(Model):
    growth: dict[str, Growth]
    visits: list[Visit] = Field(min_length=1, max_length=80)

    def ready(self, codes: list[str]) -> bool:
        if self.growth.keys() != CATALOG.keys() or len({v.id for v in self.visits}) != len(self.visits):
            return False
        for place, growth in self.growth.items():
            if len(growth.stages) != len(CATALOG[place]["stages"]):
                return False
            if len(growth.pictures) > len(growth.stages):
                return False
            if any(missing(t, codes) for t in [growth.need, *growth.stages]):
                return False
        for visit in self.visits:
            if visit.place == "signs" or visit.startMinute >= visit.endMinute or missing(visit.name, codes):
                return False
            for q in visit.questions:
                if q.answer >= len(q.choices) or any(missing(t, codes) for t in [q.prompt, *q.choices]):
                    return False
                if any(len({c[code].strip() for c in q.choices}) < len(q.choices) for code in codes):
                    return False
        return True


def dump(program: Program) -> dict:
    """JSON for storage: a stage list with no pictures is left out, as before pictures existed."""
    data = program.model_dump(mode="json")
    for growth in data["growth"].values():
        if not any(growth.get("pictures") or []):
            growth.pop("pictures", None)
    return data


async def published(db):
    row = await db.city_program.find_one({"_id": "published"})
    return row["body"] if row else DEFAULT


async def school_hours(db) -> dict:
    rows = db.system_settings.find({"settingId": {"$in": list(SCHOOL)}})
    return {**SCHOOL, **{r["settingId"]: r["value"] async for r in rows}}


def scheduled(visit: dict, day: date, settings: dict, school: dict) -> bool:
    elapsed = (day - date.fromisoformat(visit["firstDay"])).days
    if elapsed < 0 or elapsed % visit["repeatDays"]:
        return False
    shift = settings.get("schoolShift")
    hours = study_day(settings, day).get("allowedHours")
    clocks = [int(school[k][:2]) * 60 + int(school[k][3:]) for k in SCHOOL_CLOCKS]
    start, split, end = clocks
    weekday = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")[day.weekday()]
    blocked = school["world.school." + weekday] and shift != "flexible"
    first = split if shift == "afternoon" else start
    last = split if shift == "morning" else end
    for hour in range(visit["startMinute"] // 60, (visit["endMinute"] + 59) // 60):
        left = max(visit["startMinute"], hour * 60)
        right = min(visit["endMinute"], (hour + 1) * 60)
        if blocked and first <= left and right <= last:
            continue
        if isinstance(hours, dict):
            a, b = hours.get("from"), hours.get("to")
            if type(a) is int and type(b) is int and a != b:
                if not (a <= hour < b if a < b else hour >= a or hour < b):
                    continue
        return True
    return False


def week_ahead(program: dict, today: date, settings: dict, language: str, school: dict | None = None) -> str:
    names = []
    for n in range(1, 8):
        day = today + timedelta(days=n)
        for visit in program["visits"]:
            name = visit["name"].get(language)
            if name and scheduled(visit, day, settings, school or SCHOOL):
                names.append(f"{day.day}/{day.month} {name}")
    if not names:
        return ""
    heading = {"en": "Next week in Koda City", "km": "សប្ដាហ៍ក្រោយនៅទីក្រុងកូដា"}.get(language, "")
    return "\n" + " · ".join([heading, *names])
