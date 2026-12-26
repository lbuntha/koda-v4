"""Mutable documents: the settings half of sync.

Everything a person edits — skill toggles, lesson wording, scoring rates,
progress — is one small JSON blob under one key, which is exactly how the app
already stores it. One collection holds every kind, so a new setting needs no
backend change at all.
"""

from typing import Any

from pydantic import Field

from app.models.common import Model

# Kinds the server will accept. A closed list, because a typo in a client should
# not silently create a new kind that nothing ever reads back.
DOC_KINDS = {
    "skill",  # one per skill: enabled, features, settings, store listing
    "lessonContent",  # per skill/lesson wording overrides
    "progress",  # XP, level, streak — merged, not overwritten
    "levels",  # stars per completed level
    "interests",
    "companion",
    "placement",  # where one learner starts in each skill, found by the level check
    "learningGrade",  # one learner’s selected starting grade
    "goals",  # one learner's daily goal — set by a parent, or by a student
    "preferences",  # sound, voice, theme, language
    "nav",  # a family's sidebar, overriding the bundled default
    "art",  # a family's own SVG, layered over the bundled collection
    "childSettings",  # what a parent decides for one child: caps, help, cadence
    # What a device learned but could not send as events, as running per-concept
    # totals. Written when an outbox overflows or a pre-account history is too
    # long for the local ring; folded into `concept_totals` on arrival, so a
    # month offline costs the event detail and never the evidence.
    "conceptBaseline",
    # Koda Trace: where one child is on each trace item's writing steps (can
    # write, check-ups due, common mistakes). Merged item by item, not refused
    # — two tablets the same child uses are both right about different items.
    "traceProgress",
    # Khmer Path: when one child first did each step of each letter (meet, trace).
    # Merged stamp by stamp, the earlier kept: a stamp never moves or goes.
    "khmerPath",
    # Rebus Rush: which puzzles one child has met and how each went. Merged, not
    # refused: two tablets the same child plays on both know different puzzles.
    "rebusPlay",
    # Review: one child's mistakes still to fix, when each topic is due again,
    # and what has been fixed. Merged entry by entry, newer wins.
    "reviewProgress",
    "cityGrowth",  # Learning nights per place, merged across devices.
    # Today's plan for one child, so their phone and tablet show the same steps
    # and tick what either finished. Same day: the plan made first wins and the
    # `done` maps are joined. See `merge_today_plan`.
    "todayPlan",
    # Study time today for one child, one entry per device (seconds), so the
    # daily cap counts every device together. See `merge_play_time`.
    "playTime",
    # XP, as a grow-only counter per learner *per device*: key `<learner>:<device>`,
    # body `{total, days: {YYYY-MM-DD: xp}}`. Only that device writes its key, so
    # two devices can never cancel each other's XP; a learner's XP is the sum of
    # their devices' counters plus `xpBaseline`. See `app/services/xp_ledger.py`.
    "xpDevice",
    # What a learner had before counters existed — written by the server only.
    "xpBaseline",
    # Coins, one grow-only record per learner per device (key `<learner>:<device>`),
    # body `{earned, spent, days, paid, history}`. See `app/services/coin_ledger.py`.
    "coinDevice",
    # Where one child's furniture stands, per room: `{rooms: {home: {slot: piece}}}`,
    # key = the learner. The newest arrangement wins; it follows them to a new phone.
    "roomLayout",
    # One child's calm sound and loudness in the Reading Room: `{sound, volume}`,
    # key = the learner. The newest choice wins.
    "calmSound",
    # One user's Koda City sounds: `{on, loudness, styles}`, key = the learner.
    # The newest choice wins; what they never chose follows Admin's setting.
    "citySounds",
    # One child's learning music: `{on, volume}`, key = the learner. The newest choice wins.
    "learningMusic",
}

#: Kinds that take more than being signed in to write.
#:
#: Everything else here is a device recording what happened on it. Scoring is
#: not: re-pricing XP changes what every star already earned was worth, which is
#: why it is the owner's, and why the check is here as well as in the UI — a
#: hidden page is a hint, not a rule.
#: Kinds that take more than being signed in to write.
#:
#: Scoring, the streak rule and the badges used to be here. They are not family
#: documents any more — one operator sets them for every family, so they live in
#: the `defaults` collection behind `system:write` instead.
KIND_PERMISSIONS = {
    # A child's goal is set *for* them: `learner:update` is a parent's, and a
    # student's over their own record, but never a child's over their own.
    "goals": "learner:update",
    # Same right, and for the same reason, one step further: a time cap a child
    # could lift is not a cap. The child's device still *reads* this — it is
    # where every rule in it is enforced — but reading is the pull, not a write.
    "childSettings": "learner:update",
}

#: Kinds a signed-in learner may only write under their own key.
#:
#: `learner:update` says a student may set a goal; it does not say whose. Two
#: learners in one family — a student and their younger sibling — share a
#: permission but not a record, and the key is the only thing that distinguishes
#: them. An adult is unaffected: they have no learner id to be held to.
LEARNER_OWNED_KINDS = {
    "interests",
    "companion",
    "placement",
    "learningGrade",
    "goals",
    "childSettings",
    "traceProgress",
    "khmerPath",
    "rebusPlay",
    "reviewProgress",
    "cityGrowth",
    "todayPlan",
    "playTime",
    "roomLayout",
    "calmSound",
    "citySounds",
    "learningMusic",
}

#: Art bodies are markup rather than settings, so they need a ceiling the other
#: kinds do not. 64 KB is a generous illustration and a firm "that is a mistake"
#: for anything larger — the client sanitises before saving, and a file this big
#: is usually an embedded bitmap that should not be an SVG at all.
MAX_ART_BYTES = 64 * 1024

# Counters that only ever go up. On these, a conflict is resolved by taking the
# larger value rather than the later write: two devices playing the same child
# should never subtract XP from each other.
#
# `longestStreak` belongs here and not below, despite being about days: it is a
# best-ever figure, and a lapse never takes it away. It is also what the badge
# rules are measured against, so a rollback here does not just show a smaller
# number — it takes an earned badge off a child.
MONOTONIC_PROGRESS_FIELDS = ("xp", "level", "problemsSolved", "longestStreak")

# Day-scoped figures, and the field holding the day each was counted for.
#
# A streak breaks and a daily count rolls over at midnight, so `max()` is wrong
# here: it would make both permanent, and a child who stopped playing a
# fortnight ago would keep a fourteen-day flame forever.
#
# "The later write wins" was the first answer and is just as wrong, because the
# later *write* is not the later *day*. A tablet that has been shut since
# Tuesday pushes Tuesday's body on Friday and wins on arrival order alone,
# rolling the child back to a streak that has since grown. So each of these
# travels with its day key and is resolved by comparing those: the body that
# counted for the later day carries the figure, and two bodies counting for the
# same day take the larger.
DAY_SCOPED_PROGRESS_FIELDS = (
    ("lastStreakDay", "streakDays"),
    ("lastPracticeDay", "dailySolved"),
)


class Mutation(Model):
    """One document, as a device wants it to be."""

    op_id: str = Field(alias="opId")
    kind: str
    key: str
    learner_id: str | None = Field(default=None, alias="learnerId")
    body: dict[str, Any] = Field(default_factory=dict)
    # The revision this edit was made against. `0` means "I have never seen this
    # document" — a fresh install, which must not clobber an existing one.
    base_rev: int = Field(default=0, alias="baseRev")
    deleted: bool = False


class SyncDoc(Model):
    kind: str
    key: str
    learner_id: str | None = Field(default=None, alias="learnerId")
    body: dict[str, Any] = Field(default_factory=dict)
    rev: int
    server_seq: int = Field(alias="serverSeq")
    deleted: bool = False


class Conflict(Model):
    """The server's copy, when it was not what the device edited."""

    op_id: str = Field(alias="opId")
    doc: SyncDoc


class ChangesOut(Model):
    cursor: int
    docs: list[SyncDoc]
    has_more: bool = Field(default=False, alias="hasMore")
