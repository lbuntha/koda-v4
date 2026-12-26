"""What a child's app may send to play with a friend: a game, never a word."""

from typing import Literal

from pydantic import Field

from app.models.common import Model


class GameIn(Model):
    skill: str = Field(min_length=2, max_length=40, pattern=r"^[a-z0-9-]+$")
    lesson: str = Field(min_length=2, max_length=80, pattern=r"^[a-z0-9-]+$")
    language: Literal["en", "km"] = "en"


class AskFriendIn(GameIn):
    #: The friendship's own id, as the Friends list gives it.
    friend: str = Field(min_length=4, max_length=60)


class AgainIn(Model):
    #: Another game with the same friend; absent plays the same one again.
    game: GameIn | None = None
