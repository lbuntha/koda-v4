"""How one child appears to another: never the real name.

Two faces. Friends, whom both families chose, see the name a parent picked
once there is one. Anyone else sees a made-up name and a Koda character.
"""

from dataclasses import dataclass

from motor.motor_asyncio import AsyncIOMotorDatabase

from app import rebus_room
from app.repos import leaderboard_privacy, learners
from app.services import sharing


@dataclass(frozen=True)
class Identity:
    name: str
    avatar_seed: str | None
    shares_stars: bool = False

    @property
    def avatar(self) -> str:
        return self.avatar_seed or ""


async def for_friends(db: AsyncIOMotorDatabase, family_id: str, learner_id: str) -> Identity:
    """What a child's friends may see."""
    privacy = await leaderboard_privacy.get(db, family_id, learner_id)
    shares_stars = bool(privacy and privacy.get("sharingEnabled") is True)
    if not leaderboard_privacy.shows_name(privacy):
        return Identity(sharing.made_up_name(learner_id), None, shares_stars)
    peer = await learners.by_id(db, learner_id, family_id)
    return Identity(privacy["nickname"], (peer or {}).get("avatarSeed"), shares_stars)


def for_anyone(subject_id: str, avatar_seed: str | None = None) -> Identity:
    """What a player nobody introduced may see: a made-up name, and a Koda character or an animal."""
    if avatar_seed and avatar_seed.startswith("koda:"):
        return Identity(sharing.made_up_name(subject_id), avatar_seed)
    animals = rebus_room.AVATARS
    return Identity(sharing.made_up_name(subject_id), animals[sum(subject_id.encode()) % len(animals)])
