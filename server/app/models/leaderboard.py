"""Privacy choices for buddies-only and public leaderboards.

No score or buddy is part of this model. Phase 1 owns one question only:
which audience a learner has explicitly agreed may see the small leaderboard
identity. Missing state always means private.
"""

from datetime import date, datetime
from typing import Literal

from pydantic import Field, computed_field, field_validator, model_validator

from app.models.common import Model
from app.services.sharing import CheersFrom, has_digit_run, is_picked

LeaderboardVisibility = Literal["private", "buddies", "public"]


def _clean_nickname(value: str) -> str:
    nickname = " ".join(value.split())
    if "@" in nickname:
        raise ValueError("A leaderboard nickname cannot be an email address.")
    if any(ord(char) < 32 for char in nickname):
        raise ValueError("A leaderboard nickname cannot contain control characters.")
    if len(nickname) < 2:
        raise ValueError("A leaderboard nickname must contain at least two characters.")
    if has_digit_run(nickname):
        raise ValueError("A leaderboard nickname cannot contain a number like a phone number or a year.")
    return nickname


class LeaderboardPrivacyIn(Model):
    # A true legacy value always means buddies-only. Public must be named and
    # confirmed explicitly, so an old client can never broaden the audience.
    sharing_enabled: bool | None = Field(default=None, alias="sharingEnabled")
    visibility: LeaderboardVisibility | None = None
    nickname: str | None = Field(default=None, min_length=2, max_length=24)
    confirmed: bool = False
    public_confirmed: bool = Field(default=False, alias="publicConfirmed")
    # Who may cheer this child's shares. Omitted keeps what was chosen before.
    cheers_from: CheersFrom | None = Field(default=None, alias="cheersFrom")

    @field_validator("nickname")
    @classmethod
    def safe_nickname(cls, value: str | None) -> str | None:
        return None if value is None else _clean_nickname(value)

    @model_validator(mode="after")
    def explicit_opt_in(self):
        if self.visibility is None:
            self.visibility = "buddies" if self.sharing_enabled else "private"
        enabled = self.visibility != "private"
        if self.sharing_enabled is False and enabled:
            raise ValueError("Private sharing cannot name a wider visibility.")
        if enabled and not self.confirmed:
            raise ValueError("Confirm sharing before enabling the leaderboard.")
        if enabled and not self.nickname:
            raise ValueError("Choose a leaderboard nickname before sharing.")
        if self.visibility == "public" and not self.public_confirmed:
            raise ValueError("Confirm the public audience before joining the public leaderboard.")
        if self.visibility == "public" and not is_picked(self.nickname):
            # Strangers only ever see a picked name ("SunnyOtter"), never one typed.
            raise ValueError("Pick a nickname from the list to join the public leaderboard.")
        self.sharing_enabled = enabled
        return self


class LeaderboardPrivacyOut(Model):
    learner_id: str = Field(alias="learnerId")
    sharing_enabled: bool = Field(alias="sharingEnabled")
    visibility: LeaderboardVisibility = "private"
    nickname: str | None = None
    consented_at: str | None = Field(default=None, alias="consentedAt")
    revoked_at: str | None = Field(default=None, alias="revokedAt")
    cheers_from: CheersFrom = Field(default="buddies", alias="cheersFrom")
    # What friends see today: the chosen name, or a made-up one until a parent chooses.
    friend_name: str = Field(alias="friendName")


class FriendNameIn(Model):
    """The name a child's friends see."""

    nickname: str = Field(min_length=2, max_length=24)

    @field_validator("nickname")
    @classmethod
    def safe_nickname(cls, value: str) -> str:
        return _clean_nickname(value)


class BuddyCodeIn(Model):
    code: str = Field(
        min_length=11,
        max_length=11,
        pattern=r"(?i)^KODA-[A-HJ-NP-Z2-9]{6}$",
    )


class BuddyAcceptIn(BuddyCodeIn):
    learner_id: str = Field(min_length=3, max_length=80, alias="learnerId")


class BuddyInviteOut(Model):
    id: str
    expires_at: str = Field(alias="expiresAt")
    # Returned only once, when generated. Stored invitations contain its hash.
    code: str | None = None


class BuddyOut(Model):
    relationship_id: str = Field(alias="relationshipId")
    nickname: str | None = None
    avatar_seed: str | None = Field(default=None, alias="avatarSeed")
    sharing_enabled: bool = Field(alias="sharingEnabled")
    connected_at: str = Field(alias="connectedAt")
    # "waiting": the other family has not said yes yet.
    status: Literal["accepted", "waiting", "asking", "blocked"] = "accepted"


class BuddyInviterOut(Model):
    """Who a link is from, shown before a parent uses it."""

    nickname: str
    avatar_seed: str | None = Field(default=None, alias="avatarSeed")
    # Set only when the link belongs to a child of the family looking at it.
    own_learner_id: str | None = Field(default=None, alias="ownLearnerId")


class BuddiesOut(Model):
    buddies: list[BuddyOut]
    # For the people who manage friends only; a child sees accepted friends.
    asking: list[BuddyOut] = Field(default_factory=list)
    waiting: list[BuddyOut] = Field(default_factory=list)
    blocked: list[BuddyOut] = Field(default_factory=list)


class LeaderboardRow(Model):
    rank: int = Field(ge=1)
    is_you: bool = Field(alias="isYou")
    nickname: str
    avatar_seed: str | None = Field(default=None, alias="avatarSeed")
    weekly_stars: int = Field(ge=0, alias="weeklyStars")

    @computed_field(alias="weeklyXp")
    @property
    def weekly_xp(self) -> int:
        """The old name, for app versions still open from before the star board (2026-12-26)."""
        return self.weekly_stars


class LeaderboardOut(Model):
    scope: Literal["buddies", "public"] = "buddies"
    sharing_enabled: bool = Field(alias="sharingEnabled")
    week_start: date = Field(alias="weekStart")
    week_end: date = Field(alias="weekEnd")
    generated_at: datetime = Field(alias="generatedAt")
    rows: list[LeaderboardRow]
    # Everyone ranked, not only the rows sent (top 20 + the viewer): "#57 of 100".
    total: int = Field(default=0, ge=0)
