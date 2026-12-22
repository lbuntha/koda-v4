"""SC10-05 · Koda City holidays and events, edited on the admin Events page.

Stored as the `world.events` system setting, so every device gets it with the
other settings and keeps a copy for offline use. An empty value means "use the
table the app ships with". The shape mirrors `kit/world3d/time/events.ts`.
"""
from typing import Annotated, Literal

from pydantic import Field, field_validator, model_validator

from app.models.common import Model
from app.models.content_languages import texts_of

DAY = r"^\d{4}-\d{2}-\d{2}$"


class FixedDate(Model):
    kind: Literal["fixed"]
    month: int = Field(ge=1, le=12)
    day: int = Field(ge=1, le=31)


class EasterDate(Model):
    kind: Literal["easter"]
    offset: int | None = Field(default=None, ge=-60, le=60)


class NthWeekdayDate(Model):
    kind: Literal["nthWeekday"]
    month: int = Field(ge=1, le=12)
    weekday: int = Field(ge=0, le=6)
    n: int = Field(ge=-1, le=5)

    @field_validator("n")
    @classmethod
    def not_zero(cls, value: int) -> int:
        if value == 0:
            raise ValueError("Use 1 to 5, or -1 for the last one.")
        return value


class YearlyDate(Model):
    kind: Literal["yearly"]
    #: Year → first day, for lunar and other moving days.
    starts: dict[Annotated[str, Field(pattern=r"^\d{4}$")], Annotated[str, Field(pattern=DAY)]] = Field(max_length=50)


class OnceDate(Model):
    kind: Literal["once"]
    start: str = Field(pattern=DAY)
    end: str = Field(pattern=DAY)

    @model_validator(mode="after")
    def in_order(self):
        if self.end < self.start:
            raise ValueError("A one-time event ends on or after it starts.")
        return self


#: One text per language code (SC12a): `{"en": "…", "km": "…", "th": "…"}`. Which ones are
#: needed comes from the `content.languages` setting, checked in the settings route.
Words = texts_of(300)


class CityEvent(Model):
    id: str = Field(pattern=r"^[a-z0-9][a-z0-9-]{0,63}$")
    country: str = Field(pattern=r"^([A-Z]{2}|all)$")
    name: Words
    date: Annotated[FixedDate | EasterDate | NthWeekdayDate | YearlyDate | OnceDate, Field(discriminator="kind")]
    days: int = Field(ge=1, le=31)
    look: str = Field(pattern=r"^[a-z][a-z0-9-]{0,39}$")
    activity: str | None = Field(default=None, max_length=40)
    fact: Words | None = None
    on: bool


class CityEvents(Model):
    events: list[CityEvent] = Field(max_length=200)

    @model_validator(mode="after")
    def unique_ids(self):
        ids = [e.id for e in self.events]
        if len(ids) != len(set(ids)):
            raise ValueError("Each event needs its own id.")
        return self
