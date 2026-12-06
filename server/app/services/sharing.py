"""The safety rules for what children share with other children.

One place for the three rules every board, feed and cheer follows:

* **Age groups.** A seven-year-old and a seventeen-year-old never see each
  other outside their own buddies (people their parents connected).
* **Picked names.** What strangers see is a name made from two lists
  ("SunnyOtter"), never something typed — a typed name can be a real name or
  a phone number. Buddies, who are known people, may see a typed name.
* **Who may cheer.** A parent chooses: buddies (the default), everyone who can
  see the child, or nobody.
"""

from __future__ import annotations

import hashlib
from typing import Any, Literal

# --- Age groups -------------------------------------------------------------

BANDS: tuple[tuple[int, int], ...] = ((4, 7), (8, 10), (11, 14), (15, 18))


def band_for(birth_year: Any, year: int) -> tuple[int, int] | None:
    """The child's age group, or None when the birth year is unknown."""
    if isinstance(birth_year, bool) or not isinstance(birth_year, int):
        return None
    age = year - birth_year
    if age < BANDS[0][0]:
        return BANDS[0]
    for low, high in BANDS:
        if low <= age <= high:
            return (low, high)
    return BANDS[-1]


# --- Picked names -----------------------------------------------------------
# Mirrored in src/lib/nicknames.ts (a test keeps the two lists equal).

ADJECTIVES: tuple[str, ...] = (
    "Sunny", "Brave", "Happy", "Swift", "Bright", "Lucky", "Clever", "Jolly",
    "Mighty", "Gentle", "Bouncy", "Cosmic", "Starry", "Breezy", "Sparkly", "Cheerful",
    "Speedy", "Curious", "Cozy", "Bold",
)
ANIMALS: tuple[str, ...] = (
    "Fox", "Tiger", "Panda", "Otter", "Penguin", "Owl", "Bear", "Dolphin",
    "Koala", "Rabbit", "Turtle", "Eagle", "Lion", "Seal", "Frog", "Elephant",
    "Gecko", "Parrot", "Whale", "Kitten",
)


def is_picked(name: str | None) -> bool:
    """True for a name made of one adjective and one animal, as offered."""
    if not isinstance(name, str):
        return False
    return any(name == adjective + animal for adjective in ADJECTIVES for animal in ANIMALS)


def made_up_name(learner_id: str) -> str:
    """A steady picked name for a learner, from their id alone."""
    digest = hashlib.sha256(learner_id.encode()).digest()
    return ADJECTIVES[digest[0] % len(ADJECTIVES)] + ANIMALS[digest[1] % len(ANIMALS)]


def public_name(nickname: str | None, learner_id: str) -> str:
    """What a stranger sees: the picked name, or a made-up one in place of a typed name."""
    return nickname if is_picked(nickname) else made_up_name(learner_id)


def has_digit_run(name: str, run: int = 3) -> bool:
    """Three digits in a row look like a phone number or a birth year; no name needs them."""
    count = 0
    for char in name:
        count = count + 1 if char.isdigit() else 0
        if count >= run:
            return True
    return False


# --- Who may cheer ----------------------------------------------------------

CheersFrom = Literal["buddies", "everyone", "nobody"]
DEFAULT_CHEERS_FROM: CheersFrom = "buddies"


def cheers_from(privacy: dict | None) -> CheersFrom:
    value = (privacy or {}).get("cheersFrom")
    return value if value in ("buddies", "everyone", "nobody") else DEFAULT_CHEERS_FROM


def may_cheer(author_privacy: dict | None, is_buddy: bool) -> bool:
    """Whether a viewer may cheer this author's share, by the author's parent's choice."""
    choice = cheers_from(author_privacy)
    return choice == "everyone" or (choice == "buddies" and is_buddy)
