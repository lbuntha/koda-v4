"""The Discovery page's tiles: the order, and what an owner changed on each."""
from typing import Literal

from pydantic import Field, field_validator, model_validator

from app.models.common import Model

# A tile id as the app names it: the two shelves, or a subject, course or game.
TILE_ID = r"^(books|trace|(subject|course|game):[A-Za-z0-9_.-]{1,64})$"
# An Art library id, or a photo uploaded through the shared image store.
PICTURE = r"^([a-z0-9-]{1,80}|photo-[A-Za-z0-9_.-]{1,200})$"


class DiscoveryItem(Model):
    id: str = Field(pattern=TILE_ID)
    hidden: bool = False
    # A name per language; a language with none keeps the app's own wording.
    labels: dict[str, str] = Field(default_factory=dict, max_length=10)
    picture: str | None = Field(default=None, pattern=PICTURE)
    tone: Literal["cyan", "indigo", "purple", "pink", "emerald"] | None = None

    @field_validator("labels")
    @classmethod
    def clean_labels(cls, value: dict[str, str]) -> dict[str, str]:
        cleaned = {}
        for language, label in value.items():
            if not (2 <= len(language) <= 8 and language.isalpha()):
                raise ValueError("A label's language is a code like 'en' or 'km'.")
            label = label.strip()
            if len(label) > 40:
                raise ValueError("Keep a tile's name to 40 characters.")
            if label:
                cleaned[language] = label
        return cleaned


class DiscoveryLayout(Model):
    items: list[DiscoveryItem] = Field(default_factory=list, max_length=200)

    @model_validator(mode="after")
    def unique(self):
        ids = [item.id for item in self.items]
        if len(set(ids)) != len(ids):
            raise ValueError("Each tile appears once.")
        return self
