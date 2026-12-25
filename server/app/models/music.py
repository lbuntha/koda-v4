"""SC14 · Learning music: what a track is, and which mood plays in each place.

A place names a mood, never a track, so the owner can add songs without a new
app version. `src/lib/music/scenes.ts` is the client side of the same lists.
"""

from __future__ import annotations

from typing import Any, Literal, get_args

from pydantic import ConfigDict, Field, ValidationError

from app.models.common import Model
from app.models.content_languages import texts_of

#: The system setting Music Studio's "Where it plays" edits: `{"city": "happy", ...}`.
SETTING = "music.scenes"

Mood = Literal["calm", "focus", "happy", "adventure"]
SceneMood = Literal["calm", "focus", "happy", "adventure", "off"]
#: Where the right to use a track comes from. `koda`: composed for Koda (the sample songs).
Licence = Literal["koda", "own", "bought", "free"]
Status = Literal["draft", "published", "off"]

MOODS: tuple[str, ...] = get_args(Mood)
Name = texts_of(80)


class MusicScenes(Model):
    """The mood of each place. A place left out keeps the app's own default."""

    model_config = ConfigDict(extra="forbid")

    city: SceneMood | None = None
    home: SceneMood | None = None
    library: SceneMood | None = None
    shop: SceneMood | None = None
    reading: SceneMood | None = None
    lesson: SceneMood | None = None
    practice: SceneMood | None = None
    games: SceneMood | None = None
    drawing: SceneMood | None = None


class TrackPatch(Model):
    name: Name | None = None
    mood: Mood | None = None
    licence: Licence | None = None
    #: Who made or owns it, as the licence asks to be named.
    owner: str | None = Field(default=None, max_length=160)


class TrackStatusIn(Model):
    status: Status
    #: The owner's yes: "Koda may use this song". Needed each time it goes live.
    rights: bool = False


def clean_scenes(value: Any) -> str:
    """The setting's stored form; raises `ValueError` for anything that is not one."""
    if not isinstance(value, str) or len(value) > 2_000:
        raise ValueError("not a scene list")
    if not value.strip():
        return ""
    try:
        return MusicScenes.model_validate_json(value).model_dump_json(exclude_none=True)
    except ValidationError as exc:
        raise ValueError("not a scene list") from exc
