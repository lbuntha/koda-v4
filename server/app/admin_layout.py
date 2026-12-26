"""Where each system setting lives in Admin: one tab, one place.

`system_defaults.py` says what a setting means; this says where the owner finds
it. Kept apart because the two change for different reasons, and because a
setting must have a home even when its row was written years before the tab was.

A setting's tab comes from its group. The exceptions are listed by id: the ones
folded under "More", and the ones changed on a screen of their own.
"""

from typing import Any, NamedTuple

#: The Admin tabs, in the order they are drawn.
TABS = ("learning", "rewards", "plans", "world", "system")

#: Not a tab of Admin: these are changed on the Notifications page.
NOTIFICATIONS = "notifications"

TAB_OF_GROUP = {
    "Learning": "learning",
    "Play together": "learning",
    "Rebus Rush": "learning",
    "Artwork": "learning",
    "Plans": "plans",
    "Koda World": "world",
    "Ask Koda": "system",
    "AI providers": "system",
    "AI defaults": "system",
    "Accounts & sync": "system",
    "Notifications": NOTIFICATIONS,
}

#: The one place a setting is changed, when that is not a plain row in its tab.
SCREENS = {
    "learning.subjects": "subjects",
    "learning.discovery": "discovery",
    "rebus.settings": "rebus",
    "plan.freeOffer": "billing",
    "world.events": "events",
    "world.library": "city-studio",
    "content.languages": "city-studio",
    "music.scenes": "music-studio",
}
SCREEN_OF_GROUP = {"AI providers": "keys", "AI defaults": "keys", "Notifications": "notifications"}

#: Families have no AI helper, so nobody is asked about these. The app still reads them.
UNUSED_PREFIXES = ("ai.enabled", "ai.chat", "ai.speech", "ai.liveVoice", "ai.voiceFirst", "ai.whiteboard", "ai.cost.")

#: Right as shipped for almost everybody, so folded under "More".
MORE_PREFIXES = (
    "account.confirmEmailLater",
    "ai.artGeneration",
    "ai.rebusDrafts",
    "presence.",
    "world.city.thirstyDays",
    "world.funPlaces.",
    "world.furniturePreview",
    "world.school.",
    "world.time.",
)


class Place(NamedTuple):
    tab: str
    #: Folded under "More".
    more: bool
    #: Changed on this screen instead of as a row; `"none"` when nowhere.
    screen: str | None


def place_of(setting: dict[str, Any]) -> Place:
    setting_id, group = setting["settingId"], setting["group"]
    screen = "none" if setting_id.startswith(UNUSED_PREFIXES) else SCREENS.get(setting_id) or SCREEN_OF_GROUP.get(group)
    # Koda on the pages is part of their world, not of the AI helper it was filed beside.
    tab = "world" if setting_id == "ui.kodaMascot" else TAB_OF_GROUP[group]
    return Place(tab, setting_id.startswith(MORE_PREFIXES), screen)
