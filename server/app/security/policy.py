"""The permission table — the only place a role is named.

Roles are checked nowhere else in the service: routers ask for a permission and
`deps.require()` looks it up here. That is what keeps `docs/BACKEND.md` §5 and
the running code the same thing.
"""

from typing import Literal

FamilyRole = Literal["owner", "parent", "caregiver", "child", "student"]
PlatformRole = str

# `learner` was the first name for `child`. Tokens and membership rows written
# before the rename still say it, and they stay valid — a rename must not sign
# anybody out.
ROLE_ALIASES = {"learner": "child"}

# Verb-on-resource. "own" restrictions — a child reading their own record — are
# tenancy rather than permission, and are enforced by the query filter in repos.
PERMISSIONS = {
    "family:read",
    "family:update",
    "family:delete",
    "family:transfer",
    "member:invite",
    "member:list",
    "member:role",
    "member:remove",
    "learner:create",
    "learner:read",
    "learner:update",
    "learner:delete",
    "learner_data:read",
    # Two different acts, and conflating them is what made a parent's own tablet
    # unable to record a round. `append` is a device adding events for a round
    # just played; `write` is rewriting a record that already exists — which
    # nobody holds, because an adult editing what a child answered would make
    # the record fiction.
    "learner_data:append",
    "learner_data:write",
    "settings:read",
    "settings:write",
    # Publishing a child's small leaderboard identity is a privacy decision,
    # not an ordinary profile edit. Only owners/parents and self-managed
    # students receive it below; managed child sessions never do.
    "leaderboard:consent",
    # Creating and accepting a connection is also an adult/self-managed
    # learner decision. Viewing an accepted list stays under `learner:read`.
    "buddy:manage",
    # Split out of `settings:write` because it is not the same risk. Changing a
    # skill's wording is content; changing the star rule changes what every
    # child's next round is worth. A parent may be given it, but is not handed it
    # with the role.
    #
    # The Gemini key used to sit beside this as `api_key:write`. It does not any
    # more: the key is the deployment's, not a family's, so it is governed by
    # `system:write` below and there is nothing here for a family to hold.
    "scoring:write",
    # Authoring the *shared* library — the SVG art every family draws from, and
    # anything else seeded for the whole deployment. Split out of
    # `settings:write` because the two are not the same act: a parent changing
    # `settings:write` changes their own family, while editing the art library
    # changes what every family on the service sees. That is an operator's job,
    # so this sits with the platform roles below and no family role holds it —
    # which is also why the Art entry vanished from a parent's sidebar.
    #
    # Reading is deliberately *not* split: every device has to load the art to
    # draw a lesson, so listing stays on `settings:read`.
    "content:write",
    # Making trace items and publishing trace collections (Koda Trace). Its own
    # right rather than part of `content:write`, so a Koda admin can let a
    # chosen adult — a teacher, a parent who makes worksheets — build and
    # publish collections without handing them the whole content library.
    # Granted only through a platform role; never by a family role, so a child
    # can never hold it.
    "trace:create",
    # Seeing and changing *everyone's* Studio content. Without it, a person who
    # can author (content:write, trace:create) works only on what they made:
    # their own books, quizzes, Trace items and art. Only the Koda owner role
    # (`core`) holds it. Platform-only, like the two above.
    "content:all",
    # Correcting the words every family reads and hears: the app's own labels and
    # the sentences a skill says. Apart from `content:all`, so an Admin can put a
    # wrong translation right without holding everyone's content. A Content
    # creator records the voice but does not change the words.
    "wording:write",
    # Studio AI on Koda's own API keys. Without it, a content maker's Studio AI
    # runs only on the key they saved in Settings → My AI keys. Koda owner only.
    "ai:shared",
    "device:list",
    "device:revoke",
    # Platform account lifecycle. Kept separate from family membership roles:
    # an owner manages a household, while an admin manages the deployment's
    # sign-in accounts.
    "user:manage",
    # Defines platform roles and their permission sets. Like user management,
    # this is never grantable through a family membership.
    "role:manage",
    # Sidebar/menu administration is a platform concern, never a family
    # setting. Keeping it separate from settings:write prevents parents from
    # changing the navigation shown to everyone.
    "menu:manage",
    # The deployment's own switchboard — see `system_defaults.py`. Not in any
    # family role's set and not grantable to one: an owner runs their family,
    # an operator runs the service, and this is the service.
    "system:write",
}

#: What a child's device may do. Reads family settings, writes only its own
#: record — which is why Skills, Art and Menu are parent-only on a kid's tablet.
_CHILD = {
    "family:read",
    "learner:read",
    "learner_data:read",
    "learner_data:append",
    "settings:read",
    "device:list",
    "device:revoke",
}

#: Rights over the whole service, never a family's. No family role holds one,
#: however senior: the family roles below are "everything minus a list", and a
#: staff right added to PERMISSIONS without being listed would otherwise reach
#: every parent. Subtracting this set once makes that impossible to forget.
STAFF_ONLY = {
    "system:write",
    "user:manage",
    "role:manage",
    "menu:manage",
    # The shared library belongs to the deployment, not to the most senior
    # adult in one household.
    "content:write",
    "content:all",
    "wording:write",
    "ai:shared",
    "trace:create",
}

ROLE_PERMISSIONS: dict[str, set[str]] = {
    # Signed up. Everything in the family — except rewriting a child's record,
    # and except the switchboard, which is not theirs however senior they are:
    # it governs every family on the deployment, not just this one.
    "owner": PERMISSIONS - STAFF_ONLY - {"learner_data:write"},
    # A second adult: everything except destroying or handing over the family,
    # and except the two the owner keeps — see `scoring:write` above. The Roles
    # page grants either to a particular parent when a family wants that.
    "parent": PERMISSIONS
    - {
        "family:delete",
        "family:transfer",
        "member:role",
        "member:remove",
        "learner_data:write",
        "scoring:write",
    }
    - STAFF_ONLY,
    # A grandparent or tutor: reads the children and their records, changes nothing.
    "caregiver": {
        "family:read",
        "member:list",
        "learner:read",
        "learner_data:read",
        "settings:read",
        "device:list",
    },
    "child": set(_CHILD),
    # An older learner with their own sign-in rather than a parent's device.
    # They own their own experience — settings, skills, their own record — but
    # nobody else's, and there are no children under them.
    "student": _CHILD
    | {
        "learner:update",
        "settings:write",
        "leaderboard:consent",
        "buddy:manage",
    },
}

PLATFORM_PERMISSIONS: dict[str, set[str]] = {
    "none": set(),
    # First line: account shape only. Enough to answer "can they sign in?".
    "support": {"family:read", "member:list", "device:list"},
    # Builds the product: skills, art, the menu, scoring. Content, never
    # children — a developer has no business in a learning record, and needing
    # one is what a grant is for.
    "developer": {
        "settings:read",
        "settings:write",
        "content:write",
        "trace:create",
        "scoring:write",
        "menu:manage",
    },
    # Makes Studio content — books, quizzes, Trace, art — and sees only their
    # own. No accounts, no settings, no deployment switches.
    "creator": {
        "settings:read",
        "content:write",
        "trace:create",
    },
    # Runs the service: account lifecycle, devices, deletion requests — and makes
    # content like a creator: their own, with their own AI key. Seeing everyone's
    # content and spending Koda's key are the Koda owner's (`core`, below).
    "admin": {
        "settings:read",
        "settings:write",
        "content:write",
        "trace:create",
        "scoring:write",
        "system:write",
        "family:read",
        "family:delete",
        "family:transfer",
        "member:list",
        "member:role",
        "member:remove",
        "learner:read",
        "learner:delete",
        "device:list",
        "device:revoke",
        "user:manage",
        "role:manage",
        "menu:manage",
        "wording:write",
    },
    # The one person who owns this Koda. Everything an Admin holds, plus the two
    # rights over everyone's work: seeing and moving all content (`content:all`,
    # which also releases skills, subjects and Rebus for every family)
    # and Studio AI on Koda's own keys (`ai:shared`). Only a Koda owner can make
    # or change another — see `security/owner_guard.py`.
    "core": set(),
}
PLATFORM_PERMISSIONS["core"] = PLATFORM_PERMISSIONS["admin"] | {"content:all", "ai:shared"}

#: Rights only a Koda owner holds, and only a Koda owner can hand out.
OWNER_ONLY = {"content:all", "ai:shared"}

# Staff never hold these, whatever their platform role says. Reaching a child's
# record takes a time-boxed grant (P2.5), never a role.
GRANT_ONLY = {"learner_data:read", "learner_data:append", "learner_data:write"}


def canonical_role(role: str) -> str:
    """The current name for a role, so an old token still resolves."""
    return ROLE_ALIASES.get(role, role)


def role_can(role: str, permission: str) -> bool:
    return permission in ROLE_PERMISSIONS.get(canonical_role(role), set())


def platform_can(platform_role: str, permission: str) -> bool:
    if permission in GRANT_ONLY:
        return False
    return permission in PLATFORM_PERMISSIONS.get(platform_role, set())


def effective_permissions(
    role: str,
    extra: list[str] | None = None,
    denied: list[str] | None = None,
) -> set[str]:
    """What one person may actually do.

    The role is the base and stays the thing you reason about; the two lists are
    exceptions for the case a role cannot express — "this grandparent may edit
    lesson wording", "this parent must not change scoring". Unknown names are
    dropped rather than trusted, so a stale client cannot invent a permission.
    """
    allowed = set(ROLE_PERMISSIONS.get(canonical_role(role), set()))
    allowed |= {p for p in (extra or []) if p in PERMISSIONS}
    allowed -= {p for p in (denied or []) if p in PERMISSIONS}
    # The ones no row may hand out: rewriting a child's record, the deployment's
    # switchboard, account and role administration, and the shared content
    # library. A family membership cannot reach any of them.
    allowed -= {
        "learner_data:write",
        "system:write",
        "user:manage",
        "role:manage",
        # The shared library is the deployment's, not a family's — see above.
        "content:write",
        # Publishing trace collections to everyone: a platform grant only.
        "trace:create",
    }
    return allowed
