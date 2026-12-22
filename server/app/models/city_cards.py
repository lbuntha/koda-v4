"""SC12a · City Studio cards on the wire.

A card belongs to one City place (or the street signs): a fact, a question
with 2 to 4 choices, or a small thing to try. Its words are one text per
language code; which languages are needed comes from `content.languages`.
Cards never pay coins, XP, minutes or a plan step (the SC4 credit rule).
"""

from __future__ import annotations

from typing import Literal

from pydantic import Field

from app.models.common import Model
from app.models.content_languages import texts_of
from app.models.daily_puzzle import PICTURE

Kind = Literal["fact", "question", "try"]
#: The street signs, then the City's places (src/world/city/places.ts). Same list as src/world/city/studio/cityCards.ts.
PLACES = (
    "signs",
    "home",
    "school",
    "library",
    "science",
    "art",
    "shop",
    "community",
    "cityhall",
    "funpark",
    "adventure",
    "cafe",
    "sports",
    "ai",
)
Place = Literal[PLACES]  # type: ignore[valid-type]

Text = texts_of(300)
Short = texts_of(80)


class Choice(Model):
    text: Short = Field(default_factory=dict)


class CityCardIn(Model):
    kind: Kind
    place: Place
    topics: list[str] = Field(default_factory=list, max_length=4)
    ages: list[int] | None = None
    text: Text = Field(default_factory=dict)
    #: A question's choices, 2 to 4; `answer` is the right one's index.
    choices: list[Choice] = Field(default_factory=list, max_length=4)
    answer: int | None = Field(default=None, ge=0, le=3)
    #: Shown after a right answer (a question) or after Done (a fact or a task). Optional.
    after: Text = Field(default_factory=dict)
    picture: str = Field(default="", max_length=80, pattern=PICTURE)


class CityCardPatch(Model):
    kind: Kind | None = None
    place: Place | None = None
    topics: list[str] | None = Field(default=None, max_length=4)
    ages: list[int] | None = None
    text: Text | None = None
    choices: list[Choice] | None = Field(default=None, max_length=4)
    answer: int | None = Field(default=None, ge=0, le=3)
    after: Text | None = None
    picture: str | None = Field(default=None, max_length=80, pattern=PICTURE)


class CardStatusIn(Model):
    status: Literal["draft", "published", "off"]
