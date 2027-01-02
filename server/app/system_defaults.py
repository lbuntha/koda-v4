"""The system settings a deployment ships with — the admin's switchboard.

Global, not per family. Everything else in this service is scoped to one
family; these are the deployment's own answers, and they are a **ceiling**: a
family may switch a thing off for themselves, but nothing they do can switch on
what the admin has switched off. That is why the client is told the effective
values on every load, and why the routes that matter check them again.

Kept in code rather than in the database, for the same reason the menu is: a
setting needs something behind it, which is a release, not a row. The database
holds the *values*; this holds what a value means.
"""

import json
from pathlib import Path

from app.models.rebus import DEFAULT_REBUS_SETTINGS

#: Types a setting's value may take.
#:
#: `bool` is the switchboard. `text` exists because "disable this" is not the
#: only thing an operator needs to say to everybody at once — see
#: `system.notice`. `secret` is the same row with one rule attached: its value
#: is never in a response a browser can ask for, only its hint. That rule is
#: what lets a credential live in this collection beside the switches instead of
#: in a second one.
SETTING_TYPES = ("bool", "text", "secret")

SCHOOL = json.loads((Path(__file__).with_name("school_hours.json")).read_text())
SCHOOL_CLOCKS = {
    "world.school.start": "School starts",
    "world.school.split": "Half-day split",
    "world.school.end": "School ends",
}


def _school_row(key: str, value: bool | str, order: int) -> dict:
    row = {
        "settingId": key, "group": "Koda World", "order": order, "value": value,
        "type": "text" if key in SCHOOL_CLOCKS else "bool",
        "label": SCHOOL_CLOCKS.get(key, "School on " + key.split(".")[-1].title()),
        "description": "City visits pause during school in the child's local time. The split separates morning and afternoon shifts.",
    }
    if key in SCHOOL_CLOCKS:
        row["options"] = [f"{h:02}:{m:02}" for h in range(24) for m in (0, 15, 30, 45)]
    return row


DEFAULT_SETTINGS: list[dict] = [
    *[_school_row(key, value, 132 + i) for i, (key, value) in enumerate(SCHOOL.items())],
    {
        "settingId": "learning.subjects",
        "group": "Learning",
        "label": "Subjects",
        "description": "Subjects and skill assignments used by the Learn library.",
        "type": "text",
        "value": (
            '{"subjects":[{"id":"math","name":"Math"},'
            '{"id":"english","name":"English","icon":"kit-letters","tone":"indigo"},'
            '{"id":"science","name":"Science","icon":"kit-hint","tone":"cyan"},'
            '{"id":"social-studies","name":"Social Studies","icon":"kit-globe","tone":"emerald"},'
            '{"id":"art","name":"Art","icon":"kit-palette","tone":"pink"},{"id":"thinking","name":"Thinking Games"}],'
            '"assignments":{"kindergarten-english":"english","kindergarten-science":"science","prek-math":"math","kindergarten-math":"math","grade1-math":"math","grade2-math":"math","grade3-math":"math","grade1-english":"english","grade2-english":"english","grade3-english":"english","grade1-science":"science","grade2-science":"science","grade3-science":"science","grade1-community":"social-studies","grade2-community":"social-studies","grade3-community":"social-studies",'
            '"prek-words":"english","prek-art":"art","measurement":"math","market-day":"math","reverse-math":"math","science":"science",'
            '"kindergarten-community":"social-studies","counting":"math","addition":"math",'
            '"subtraction":"math","multiplication":"math","division":"math","fractions":"math",'
            '"observation":"thinking","cube-play":"thinking","bottle-sort":"thinking","color-sweeper":"thinking",'
            '"category-sort":"thinking","sudoku":"thinking","dot-connect":"thinking","cross-math":"thinking",'
            '"number-merge":"thinking","tile-match":"thinking","box-split":"thinking","tangram":"thinking",'
            '"counting-adventure":"thinking"}}'
        ),
        "order": 1,
    },
    {
        "settingId": "learning.discovery",
        "group": "Learning",
        "label": "Discovery page",
        "description": "The order of the Discovery tiles, which are hidden, and their names and pictures.",
        "type": "text",
        "value": '{"items":[]}',
        "order": 2,
    },
    # ---- Ask Koda. The assistant, and the one credential it needs.
    # ----
    # ---- One master and four capabilities, rather than a single "AI" flag or
    # ---- four flags with nothing above them. The master is the question an
    # ---- operator actually asks — "is Koda running here at all" — and the
    # ---- four below it are what a deployment pays for separately, which is
    # ---- why they stayed separate. `KODA_CAPABILITIES` is what joins them.
    {
        "settingId": "ai.enabled",
        "group": "Ask Koda",
        "label": "Ask Koda",
        "description": (
            "The assistant itself. Off stops every kind of help below it, "
            "whatever those switches say and whatever a family has paid for."
        ),
        "type": "bool",
        "value": True,
        "order": 5,
    },
    {
        "settingId": "ai.chat",
        "group": "Ask Koda",
        "label": "Socratic chat",
        "description": "Koda's written replies while a learner works through a problem.",
        "type": "bool",
        "value": True,
        "order": 10,
    },
    {
        "settingId": "ai.speech",
        "group": "Ask Koda",
        "label": "Spoken guidance",
        "description": "Gemini text-to-speech. Off falls back to the browser's own voice.",
        "type": "bool",
        "value": True,
        "order": 20,
    },
    {
        "settingId": "ai.liveVoice",
        "group": "Ask Koda",
        "label": "Live voice coach",
        "description": "The real-time spoken conversation. The most expensive call in the app.",
        "type": "bool",
        "value": True,
        "order": 30,
    },
    {
        "settingId": "ai.voiceFirst",
        "group": "Ask Koda",
        "label": "A tap on Ask Koda opens the voice coach",
        "description": (
            "On, a tap opens the spoken conversation, which streams audio both ways and is"
            " the most expensive call in the app. Off, it opens the written panel and voice"
            " is one tap further in — the same help, paid for only when a child wants to"
            " talk. Off by default: most questions are typed."
        ),
        "type": "bool",
        "value": False,
        "order": 35,
    },
    {
        "settingId": "ai.whiteboard",
        "group": "Ask Koda",
        "label": "Whiteboard analysis",
        "description": "Reading a learner's drawing and responding to it.",
        "type": "bool",
        "value": True,
        "order": 40,
    },
    {
        # Appearance, not a capability. It is the character, not the AI: with
        # Ask Koda switched off the floating Koda can still stand on the page
        # as a friendly face, and this switch is what removes it too.
        "settingId": "ui.kodaMascot",
        "group": "Ask Koda",
        "label": "Koda mascot",
        "description": (
            "The floating Koda character, who says hello on a tap. "
            "Off, it is hidden everywhere."
        ),
        "type": "bool",
        "value": True,
        "order": 42,
    },
    # ---- Artwork. A different job with different keys: the Art page drawing
    # ---- an SVG has nothing to do with a child asking Koda a question, and
    # ---- putting them under one heading made both harder to find.
    {
        "settingId": "ai.artGeneration",
        "group": "Artwork",
        "label": "Draw artwork from a prompt",
        "description": "The Art page asking a model for an SVG. Off leaves pasting markup by hand, which is unaffected.",
        "type": "bool",
        "value": True,
        "order": 46,
    },
    # ---- Token prices, only for the Billing page's cost estimate. 0 = not set.
    {
        "settingId": "ai.cost.talkInPerM",
        "group": "Ask Koda",
        "label": "Koda talk — input price",
        "description": (
            "What Gemini charges for 1 million input tokens of Koda talk (voice), in US dollars. "
            "Only used to estimate cost on the Billing page; 0 means not set."
        ),
        "type": "text",
        "value": "0",
        "order": 49.1,
    },
    {
        "settingId": "ai.cost.talkOutPerM",
        "group": "Ask Koda",
        "label": "Koda talk — output price",
        "description": (
            "What Gemini charges for 1 million output tokens of Koda talk (voice), in US dollars. "
            "Only used to estimate cost on the Billing page; 0 means not set."
        ),
        "type": "text",
        "value": "0",
        "order": 49.2,
    },
    {
        "settingId": "ai.cost.writingInPerM",
        "group": "Ask Koda",
        "label": "Koda writing — input price",
        "description": (
            "What Gemini charges for 1 million input tokens of written questions, in US dollars. "
            "Only used to estimate cost on the Billing page; 0 means not set."
        ),
        "type": "text",
        "value": "0",
        "order": 49.3,
    },
    {
        "settingId": "ai.cost.writingOutPerM",
        "group": "Ask Koda",
        "label": "Koda writing — output price",
        "description": (
            "What Gemini charges for 1 million output tokens of written answers, in US dollars. "
            "Only used to estimate cost on the Billing page; 0 means not set."
        ),
        "type": "text",
        "value": "0",
        "order": 49.4,
    },
    # ---- AI providers. Every credential a model is called with, one per
    # ---- company, whatever feature spends it — the key behind Ask Koda is the
    # ---- same key that drafts a book's questions. Blank falls back to the
    # ---- deployment's environment variable, so a fresh deploy works before
    # ---- anybody opens this screen.
    {
        "settingId": "ai.geminiApiKey",
        "group": "AI providers",
        "label": "Gemini",
        "description": "Question drafts, pictures, artwork and read-aloud voices, for admins making content.",
        "type": "secret",
        "value": "",
        "env": "GEMINI_API_KEY",
        "order": 145,
    },
    {
        "settingId": "ai.openaiApiKey",
        "group": "AI providers",
        "label": "OpenAI (ChatGPT)",
        "description": "Question drafts, pictures, artwork and read-aloud voices, when OpenAI is chosen.",
        "type": "secret",
        "value": "",
        "env": "OPENAI_API_KEY",
        "order": 146,
    },
    {
        "settingId": "ai.anthropicApiKey",
        "group": "AI providers",
        "label": "Claude (Anthropic)",
        "description": "Question drafts and artwork, when Claude is chosen.",
        "type": "secret",
        "value": "",
        "env": "ANTHROPIC_API_KEY",
        "order": 147,
    },
    # ---- Which model does each job when nobody picks. An author's own pick
    # ---- still wins where a screen offers one.
    {
        "settingId": "ai.libraryProvider",
        "group": "AI defaults",
        "label": "Question drafts",
        "description": "Who drafts a library book's questions when the author does not choose.",
        "type": "text",
        "value": "gemini",
        "options": ["gemini", "openai", "claude"],
        "order": 150,
    },
    {
        "settingId": "ai.pictureProvider",
        "group": "AI defaults",
        "label": "Book pictures",
        "description": "Which model a book's Make with AI starts on. An author's own choice on their device wins.",
        "type": "text",
        "value": "gemini",
        "options": ["gemini", "openai"],
        "order": 151,
    },
    {
        "settingId": "ai.artProvider",
        "group": "AI defaults",
        "label": "Artwork",
        "description": "Which model draws on the Art page when “Default model” is left chosen.",
        "type": "text",
        "value": "gemini",
        "options": ["gemini", "openai", "claude"],
        "order": 152,
    },
    # ---- Account and sync. The levers an operator reaches for on a bad day.
    {
        "settingId": "account.signupOpen",
        "group": "Accounts & sync",
        "label": "Open signup",
        "description": "Whether a new family may create an account. Off does not affect anyone already signed in.",
        "type": "bool",
        "value": True,
        "order": 50,
    },
    {
        "settingId": "account.confirmEmailLater",
        "group": "Accounts & sync",
        "label": "Confirm email later",
        "description": (
            "On: a new parent starts at once and confirms their email when they can; Koda reminds them, "
            "and sends no progress email until they do. Off: they must open the link before signing in."
        ),
        "type": "bool",
        "value": True,
        "order": 51,
    },
    {
        "settingId": "sync.enabled",
        "group": "Accounts & sync",
        "label": "Sync",
        "description": "Devices uploading rounds and settings. Off leaves every app working offline — nothing is lost, it queues.",
        "type": "bool",
        "value": True,
        "order": 60,
    },
    {
        "settingId": "system.readOnly",
        "group": "Accounts & sync",
        "label": "Maintenance mode",
        "description": "Refuse every write while keeping the app readable. For a migration, not a punishment.",
        "type": "bool",
        "value": False,
        "order": 70,
    },
    # ---- Notifications. The catalog of kinds is `push_defaults.py`; these are
    # ---- the deployment's answers about them. A row that ships on is a
    # ---- permission, not a subscription: it says Koda is willing to send this
    # ---- here, and a family still chooses for itself underneath.
    {
        "settingId": "push.enabled",
        "group": "Notifications",
        "label": "Push notifications",
        "description": (
            "The master over every kind below. Off sends nothing at all, "
            "including the account notices, whatever a family has asked for."
        ),
        "type": "bool",
        "value": True,
        "order": 81,
    },
    {
        "settingId": "push.weeklySummary",
        "group": "Notifications",
        "label": "Weekly summary",
        "description": "A parent's Sunday note about the week a child had.",
        "type": "bool",
        "value": True,
        "order": 82,
    },
    {
        "settingId": "push.dailyDigest",
        "group": "Notifications",
        "label": "Daily report",
        "description": "The day's note for a parent who chose a daily report instead of the weekly one.",
        "type": "bool",
        "value": True,
        "order": 82,
    },
    {
        "settingId": "push.skillPublished",
        "group": "Notifications",
        "label": "New skill published",
        "description": (
            "Tells every family when a skill, a book or a Rebus release is published, once each. "
            "Off announces nothing, however much is released."
        ),
        "type": "bool",
        "value": True,
        "order": 83,
    },
    {
        "settingId": "push.goalMet",
        "group": "Notifications",
        "label": "Goal met",
        "description": "Sent when a child reaches the day's goal.",
        "type": "bool",
        "value": True,
        "order": 83,
    },
    {
        "settingId": "push.practiceReminder",
        "group": "Notifications",
        "label": "Practice reminder",
        "description": (
            "Allows the reminder a parent can switch on for themselves, at an hour they pick. "
            "Every family starts with it off."
        ),
        "type": "bool",
        "value": True,
        "order": 84,
    },
    {
        "settingId": "push.streakEnding",
        "group": "Notifications",
        "label": "Streak ending",
        "description": "Allows the warning that a streak is about to lapse. Every family starts with it off.",
        "type": "bool",
        "value": True,
        "order": 85,
    },
    {
        "settingId": "push.announcements",
        "group": "Notifications",
        "label": "Announcements",
        "description": (
            "Allows an operator to send their own message from Notification Settings → Announce. "
            "A parent can still switch announcements off for themselves."
        ),
        "type": "bool",
        "value": True,
        "order": 86,
    },
    {
        "settingId": "email.enabled",
        "group": "Notifications",
        "label": "Notification emails",
        "description": (
            "The master over every notification email, including account notices. "
            "Sign-in, verification and password emails are not affected."
        ),
        "type": "bool",
        "value": True,
        "order": 90,
    },
    {
        "settingId": "email.announcements",
        "group": "Notifications",
        "label": "Announcement emails",
        "description": (
            "Allows an operator to also send an announcement by email. "
            "A parent can still switch these off for themselves."
        ),
        "type": "bool",
        "value": True,
        "order": 91,
    },
    {
        "settingId": "push.absence",
        "group": "Notifications",
        "label": "Hasn't practised for a while",
        "description": "Tells a parent once when a child has been away longer than the threshold in Events.",
        "type": "bool",
        "value": True,
        "order": 87,
    },
    {
        "settingId": "push.timeLimit",
        "group": "Notifications",
        "label": "Daily time limit reached",
        "description": "Tells a parent when a child has used the day's time, once per child per day.",
        "type": "bool",
        "value": True,
        "order": 88,
    },
    {
        "settingId": "push.friendCheer",
        "group": "Notifications",
        "label": "A friend cheered",
        "description": "Tells a child, under their own bell, when a friend cheers something they finished.",
        "type": "bool",
        "value": True,
        "order": 88,
    },
    {
        "settingId": "push.mastered",
        "group": "Notifications",
        "label": "Mastered something",
        "description": "Tells a parent when a lesson becomes secure, at most once per child per day.",
        "type": "bool",
        "value": True,
        "order": 89,
    },
    {
        "settingId": "push.voiceNote",
        "group": "Notifications",
        "label": "Voice messages",
        "description": "Tells a parent when a child sends a recording of themselves reading.",
        "type": "bool",
        "value": True,
        "order": 89,
    },
    {
        "settingId": "push.rewardAsk",
        "group": "Notifications",
        "label": "Reward goals",
        "description": "Tells a parent when a child reaches a reward goal, so they can give a reward.",
        "type": "bool",
        "value": True,
        "order": 89,
    },
    {
        "settingId": "push.friendRequest",
        "group": "Notifications",
        "label": "Friend requests",
        "description": "Tells a parent when another family asks to be friends with their child.",
        "type": "bool",
        "value": True,
        "order": 89,
    },
    {
        "settingId": "push.stuck",
        "group": "Notifications",
        "label": "Stuck on something",
        "description": "Tells a parent when a lesson keeps going wrong, at most once per lesson per week.",
        "type": "bool",
        "value": True,
        "order": 89,
    },
    {
        "settingId": "email.stuck",
        "group": "Notifications",
        "label": "Stuck emails",
        "description": "Emails a parent a tip when a lesson keeps going wrong, at most once per lesson per week.",
        "type": "bool",
        "value": True,
        "order": 96,
    },
    {
        "settingId": "email.weeklySummary",
        "group": "Notifications",
        "label": "Weekly summary emails",
        "description": "One email per parent with the week of every child who practised.",
        "type": "bool",
        "value": True,
        "order": 92,
    },
    {
        "settingId": "email.absence",
        "group": "Notifications",
        "label": "Absence emails",
        "description": "Emails a parent once when a child has been away longer than the threshold.",
        "type": "bool",
        "value": True,
        "order": 93,
    },
    {
        "settingId": "email.dailyDigest",
        "group": "Notifications",
        "label": "Daily digest emails",
        "description": "Allows the daily digest a parent can ask for. Every family starts with it off.",
        "type": "bool",
        "value": True,
        "order": 94,
    },
    {
        "settingId": "email.skillPublished",
        "group": "Notifications",
        "label": "New skill emails",
        "description": "Allows an email when a skill, a book or a Rebus release is published. Every family starts with it on.",
        "type": "bool",
        "value": True,
        "order": 95,
    },
    # ---- Rebus Rush. One JSON row, validated by `RebusSettings` and edited
    # ---- on its own admin tab rather than as raw text on the generic list.
    {
        "settingId": "rebus.enabled",
        "group": "Rebus Rush",
        "label": "Rebus Rush",
        "description": "The picture-puzzle game on the Think shelf. Off hides it for every family.",
        "type": "bool",
        "value": True,
        "order": 115,
    },
    {
        "settingId": "rebus.group",
        "group": "Rebus Rush",
        "label": "Play in a group",
        "description": (
            "Lets a signed-in player open a room with an invitation code, and friends (with or without a Koda "
            "account) join and race. Off closes the door to new rooms."
        ),
        "type": "bool",
        "value": True,
        "order": 116,
    },
    {
        "settingId": "plan.freeMinutes",
        "group": "Plans",
        "label": "Free minutes a day",
        "description": (
            "On the Free plan, each child can use everything in Koda (every skill, book and course) for this many "
            "minutes a day, counted across all their devices. A lesson, book or race already open is finished first. "
            "Paid plans have no Koda limit; a grown-up's own daily limit still applies. Off means no limit on Free."
        ),
        "type": "text",
        "value": "15",
        "options": ["off", "5", "10", "15", "20", "30", "45", "60"],
        "order": 90,
    },
    {
        "settingId": "plan.freeOffer",
        "group": "Plans",
        "label": "Free offer",
        "description": "A paid plan given free for a time. Edited on the Billing page; empty means no offer.",
        "type": "text",
        "value": "",
        "order": 89,
    },
    {
        "settingId": "world.home3d",
        "group": "Koda World",
        "label": "Koda's room is the child's Home",
        "description": (
            "Children see Koda's 3D room as their Home: Koda suggests what to do next from Today's plan, their "
            "time and their interests, and the door leads to Koda City. A Plain view button goes back to the "
            "usual Home. Phones that cannot draw 3D, and parents, always get the usual Home."
        ),
        "type": "bool",
        "value": True,
        "order": 91,
    },
    {
        "settingId": "world.house",
        "group": "Koda World",
        "label": "The child's house (My house)",
        "description": (
            "Koda's Home becomes a whole house: it starts as one small bedroom and grows room by room with coins "
            "earned from lessons. Today's room is the bedroom inside it. Off keeps today's room; anything a child "
            "built is kept and is there again when this is on."
        ),
        "type": "bool",
        "value": False,
        "order": 90,
    },
    {
        "settingId": "world.houseVisits",
        "group": "Koda World",
        "label": "Friends can visit the house",
        "description": (
            "Approved buddies who both share activity can knock on each other's house while the other child is "
            "home. The child who lives there taps Come in or Not now each time. No chat: only waving and dancing."
        ),
        "type": "bool",
        "value": True,
        "order": 90,
    },
    {
        "settingId": "world.furniturePreview",
        "group": "Koda World",
        "label": "Preview furniture sets in Koda's room",
        "description": (
            "Adds 'Furniture sets (preview)' to the room's menu: the whole room changes to the Khmer house or "
            "Space look for a look, then back. Nothing is bought or saved. For checking the sets before they "
            "go in the Shop; turn it off after."
        ),
        "type": "bool",
        "value": False,
        "order": 92,
    },
    {
        "settingId": "presence.citySeconds",
        "group": "Koda World",
        "label": "Online friends: check every (in Koda City)",
        "description": (
            "How often a child's phone asks the server where their online buddies are while they walk in Koda "
            "City, in seconds. 1 makes friends move smoothly; higher numbers use less data and server time but "
            "friends jump between places."
        ),
        "type": "text",
        "value": "1",
        "options": ["1", "2", "3", "5"],
        "order": 93,
    },
    {
        "settingId": "presence.outsideSeconds",
        "group": "Koda World",
        "label": "Online friends: check every (outside the City)",
        "description": (
            "How often a child's phone asks who is online while they are anywhere else in Koda (Home, lessons, "
            "books), in seconds. Only the online label and Friends list need it, so it can be slow. Walking into "
            "the City checks at once."
        ),
        "type": "text",
        "value": "15",
        "options": ["5", "10", "15", "30", "60"],
        "order": 94,
    },
    {
        "settingId": "presence.sharingOffSeconds",
        "group": "Koda World",
        "label": "Online friends: re-check a child with sharing off every",
        "description": (
            "A child whose parent has not turned on online sharing asks again this often, in seconds, in case "
            "the parent turns it on from another phone. Turning it on from the same phone, or opening Koda "
            "again, checks at once. Most children have it off, so keep this slow."
        ),
        "type": "text",
        "value": "300",
        "options": ["5", "30", "60", "300", "900"],
        "order": 95,
    },
    {
        "settingId": "group.skills",
        "group": "Play together",
        "label": "Play lessons together",
        "description": (
            "Lets a signed-in player open a room for a skill lesson, and friends join with the code and race the "
            "same questions. Only skills that support it, and have it on in the Skill Manager, show the button. "
            "Off closes the door to new lesson rooms."
        ),
        "type": "bool",
        "value": True,
        "order": 117,
    },
    {
        "settingId": "group.myAge",
        "group": "Play together",
        "label": "Play with someone new",
        "description": (
            "Lets a child play one game with another child of the same age group, under a made-up name and with no "
            "chat. Each parent must also turn it on for their own child. Off hides it for everyone."
        ),
        "type": "bool",
        "value": True,
        "order": 118,
    },
    {
        "settingId": "ai.rebusDrafts",
        "group": "Rebus Rush",
        "label": "Draft puzzles with AI",
        "description": (
            "Lets Rebus Studio staff ask a model to draft batches of puzzles. "
            "Nothing it writes reaches a child without a person approving it."
        ),
        "type": "bool",
        "value": True,
        "order": 118,
    },
    {
        "settingId": "rebus.settings",
        "group": "Rebus Rush",
        "label": "Rebus Rush",
        "description": "Hint timing, puzzle time limit, the Machine's level and the rest of the picture-puzzle game's rules.",
        "type": "text",
        "value": DEFAULT_REBUS_SETTINGS.model_dump_json(),
        "order": 120,
    },
    {
        "settingId": "content.languages",
        "group": "Koda World",
        "label": "Content languages",
        "description": (
            "The languages City cards and holidays are written in, and which are needed to publish. "
            "Edited in City Studio; empty means English and Khmer."
        ),
        "type": "text",
        "value": "",
        "order": 124,
    },
    {
        "settingId": "world.events",
        "group": "Koda World",
        "label": "City events",
        "description": "Holidays and one-time events in Koda City, by country. Edited on the Events page; empty means the app's own list.",
        "type": "text",
        "value": "",
        "order": 125,
    },
    {
        "settingId": "world.library",
        "group": "Koda World",
        "label": "3D library",
        "description": "How the 3D library is set out. Edited in Library Studio; empty means the app's own design.",
        "type": "text",
        "value": "",
        "order": 126,
    },
    {
        "settingId": "world.city.thirstyDays",
        "group": "Koda World",
        "label": "City: days before a place looks thirsty",
        "description": (
            "After this many days with no learning at a place, its tree, garden, cart or station looks thirsty. "
            "It never loses a stage; one lesson there perks it up."
        ),
        "type": "text",
        "value": "3",
        "options": ["2", "3", "4", "5", "7", "10", "14"],
        "order": 143,
    },
    {
        "settingId": "world.city.sounds",
        "group": "Koda World",
        "label": "City sounds",
        "description": (
            "The starting sounds for everyone: on or off, style A or B, and how loud. Users can choose their own "
            "in Settings. A sound turned off here is hidden for them too. Empty means every sound on, style A, soft."
        ),
        "type": "text",
        "value": "",
        "order": 144,
    },
    {
        "settingId": "music.scenes",
        "group": "Koda World",
        "label": "Learning music",
        "description": "Which mood of music plays in each place. Edited in Music Studio; empty means Koda's own choice.",
        "type": "text",
        "value": "",
        "order": 145,
    },
    {
        "settingId": "world.time.morning",
        "group": "Koda World",
        "label": "City time: morning starts",
        "description": "When Koda City’s sky turns to morning, on each child’s phone clock. Night ends here.",
        "type": "text",
        "value": "5:00",
        "options": ["4:00", "4:30", "5:00", "5:30", "6:00", "6:30", "7:00", "7:30", "8:00"],
        "order": 126,
    },
    {
        "settingId": "world.time.day",
        "group": "Koda World",
        "label": "City time: day starts",
        "description": "When the City’s full daylight starts.",
        "type": "text",
        "value": "10:00",
        "options": ["8:00", "8:30", "9:00", "9:30", "10:00", "10:30", "11:00", "11:30", "12:00"],
        "order": 127,
    },
    {
        "settingId": "world.time.evening",
        "group": "Koda World",
        "label": "City time: evening starts",
        "description": "When the sky turns pink and the street lamps come on.",
        "type": "text",
        "value": "17:30",
        "options": ["16:00", "16:30", "17:00", "17:30", "18:00", "18:30", "19:00", "19:30"],
        "order": 128,
    },
    {
        "settingId": "world.time.night",
        "group": "Koda World",
        "label": "City time: night starts",
        "description": "When the City turns dark, stars come out and Koda says it is time to rest soon.",
        "type": "text",
        "value": "19:30",
        "options": ["18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00"],
        "order": 129,
    },
    {
        "settingId": "world.funPlaces.open",
        "group": "Koda World",
        "label": "Fun places open at",
        "description": "When the Shop, Fun Park and Sports Center open. Learning places never close.",
        "type": "text",
        "value": "7:00",
        "options": ["5:00", "5:30", "6:00", "6:30", "7:00", "7:30", "8:00", "8:30", "9:00", "9:30", "10:00"],
        "order": 130,
    },
    {
        "settingId": "world.funPlaces.close",
        "group": "Koda World",
        "label": "Fun places close at",
        "description": "When the Shop, Fun Park and Sports Center close for the day.",
        "type": "text",
        "value": "19:30",
        "options": ["17:00", "17:30", "18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00"],
        "order": 131,
    },
    {
        "settingId": "system.notice",
        "group": "Accounts & sync",
        "label": "Notice to everyone",
        "description": "Shown at the top of the app on every device. Blank shows nothing.",
        "type": "text",
        "value": "",
        "order": 80,
    },
]

#: `settingId` -> its definition, for validating a write without a database hit.
BY_ID = {item["settingId"]: item for item in DEFAULT_SETTINGS}

#: The switch that governs the assistant as a whole.
KODA_MASTER = "ai.enabled"

#: What it governs. Everything a child experiences as "Koda helping", and
#: nothing else — drawing artwork on the Art page is not Koda answering a child.
KODA_CAPABILITIES = frozenset({"ai.chat", "ai.speech", "ai.liveVoice", "ai.whiteboard"})


def with_master_applied(values: dict) -> dict:
    """The switchboard as it is actually enforced, master included.

    Composed here, once, rather than by each caller remembering to ask two
    questions. `GET /system` is the only thing every client and the tutor proxy
    both read, so applying it there means a capability can never read `true`
    anywhere while the assistant is off — the failure this is written to
    prevent, because it looks like a bug in the app rather than an operator's
    decision.

    The stored rows are untouched: switching Koda back on has to restore exactly
    the capabilities that were on before, so the master hides them, never
    overwrites them.
    """
    if values.get(KODA_MASTER, True) is not False:
        return values
    return {
        key: (False if key in KODA_CAPABILITIES else value) for key, value in values.items()
    }

#: Settings Koda no longer has. A database from before still holds the rows, and
#: a stored key among them must not come back onto a screen.
RETIRED_SETTINGS = ("ai.voxApiKey", "ai.voxApiUrl", "paint.photoCreditsPerMonth", "paint.photoModel", "push.shopShare")
