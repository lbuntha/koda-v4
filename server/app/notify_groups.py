"""The four messages a parent chooses between, and the kinds behind each.

A parent sees four rows: the study reminder, the progress report, "needs you"
and the news. The catalog in `push_defaults` stays as fine as it was, because a
sender still has to say exactly what it is sending; this only says which row
each kind answers to, on both channels at once.
"""

REMINDER = ("learn.practice_reminder", "learn.streak_ending")
WEEKLY = "learn.weekly_summary"
DAILY = "learn.daily_digest"
NEEDS = (
    "learn.stuck",
    "learn.time_limit",
    "learn.absence",
    "learn.voice_note",
    "family.reward_ask",
    "family.friend_request",
)
NEWS = ("learn.skill_published", "system.announcement")

GROUPS: dict[str, tuple[str, ...]] = {
    "reminder": REMINDER,
    "report": (WEEKLY, DAILY),
    "needs": NEEDS,
    "news": NEWS,
}

#: Good news that waits under the bell and in the report instead of ringing.
BELL_ONLY = frozenset({"learn.goal_met", "learn.mastered"})

GROUP_OF = {kind: group for group, kinds in GROUPS.items() for kind in kinds}

#: The jobs that send each row on a clock. "Needs you" goes as things happen.
JOBS: dict[str, tuple[str, ...]] = {
    "reminder": ("daily-reminders",),
    "report": ("weekly-summary", "daily-digest"),
    "news": ("skill-announcements",),
}
