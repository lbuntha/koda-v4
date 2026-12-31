"""Sending a notification, behind one function and two drivers.

Deliberately the same shape as `mail.py`, for the same reasons: the test suite
and a fresh checkout need no Firebase project, and swapping the transport later
is a driver rather than a refactor. The differences from mail are the ones the
medium forces:

* **A send is per device, not per person.** One parent may hold three browsers,
  and each holds its own token.
* **The transport answers per token**, and half of what it says is about the
  token rather than the message — `UNREGISTERED` means the browser threw the
  subscription away, and the only correct response is to forget the row. That
  bookkeeping lives here, in `_handle`, because a caller should not have to know
  FCM's vocabulary to tell a parent their child met a goal.

Like `mail.send`, this never raises. Every caller is a route whose real work has
already succeeded or a scheduled job whose next run will do the same thing
again; a notification that could turn a completed lesson into a 500 is worse
than no notification at all.
"""

import asyncio
import logging
from dataclasses import dataclass
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app import notify_i18n
from app.notify_groups import BELL_ONLY
from app.push_defaults import (
    BODY_MAX,
    BY_KIND,
    CAPPED_KINDS,
    COUNTED_KINDS,
    DAILY_CAP,
    MASTER,
    SAMPLES,
    SENDS,
    TITLE_MAX,
)
from app.repos import memberships, notifications, notify_prefs, notify_schedule, push_log, push_templates, push_tokens
from app.repos import system as system_repo
from app.settings import settings

log = logging.getLogger("koda.push")

#: How many sends run at once. FCM's batch endpoint is retired, so this is one
#: request per token — bounded, because a family with a school's worth of
#: devices should not open a hundred sockets to say "well done".
CONCURRENCY = 10

#: Who counts as a person a notification is addressed to. Learner roles are
#: absent on purpose: a child's session cannot hold a token, so addressing one
#: would only ever write a record nobody can be shown.
ADULT_ROLES = {"owner", "parent", "caregiver"}


@dataclass(frozen=True)
class Recipient:
    """Who to ring, in the only terms this service can address.

    A family is always named, because every query in the service is scoped to
    one. `user_id` narrows it to one adult; `exclude_device_id` spares the
    device that caused the notification, which is what stops "a new device
    signed in" arriving on the device signing in.
    """

    family_id: str
    user_id: str | None = None
    exclude_device_id: str | None = None


async def deployment_allows(db: AsyncIOMotorDatabase, kind: str) -> bool:
    """The operator's half of the question, which is the same for everybody.

    Split from `allowed` because a family send asks it once and then asks each
    adult separately: two parents on one account may want different things, and
    a notification that consults only the first of them is not a preference.
    """
    definition = BY_KIND.get(kind)
    if definition is None:
        # A kind nobody declared is a bug in the caller, and sending it anyway
        # would put words in front of a parent that no review ever saw.
        log.error("refusing to send unknown notification kind %r", kind)
        return False

    if kind not in SENDS:
        # Declared in the catalog, with nothing behind it in this build. Louder
        # than returning False quietly: a caller that has just written a send
        # for a new kind needs to be told to add it to `SENDS`, not to watch
        # nothing happen.
        log.error("refusing to send %r: no call site is declared for it", kind)
        return False

    if not await system_repo.value_of(db, MASTER, True):
        return False

    setting_id = definition["settingId"]
    return not (setting_id and not await system_repo.value_of(db, setting_id, True))


async def _exhausted(db: AsyncIOMotorDatabase, kind: str, user_id: str) -> bool:
    """§9: a kind delivered eight times without a tap has stopped being read.

    "A reminder nobody opens is not a reminder, it is noise with our name on
    it." Per person and per kind, because one parent ignoring the weekly summary
    says nothing about another, and ignoring summaries says nothing about
    whether they want to know a new device signed in.

    Courtesy kinds only. An account kind cannot self-limit for the same reason
    it cannot be switched off: three a year, each about something that happened
    *to the account*, and a security notice that goes quiet because nobody
    happened to tap the last few is a worse thing than a noisy one.

    Nothing is stored when this trips. The run is read from the log, so a single
    tap on the next one a person does see — from the bell, from anywhere —
    starts it again; there is no flag to get stuck on and nothing for an
    operator to have to clear.
    """
    definition = BY_KIND.get(kind)
    if definition is None or definition["class"] != "courtesy":
        return False
    if await push_log.unopened_run(db, user_id, kind) < push_log.RUN_LIMIT:
        return False
    log.info("holding %s for %s: %s delivered unopened", kind, user_id, push_log.RUN_LIMIT)
    return True


def wanted_by(kind: str, prefs: dict[str, Any] | None) -> bool:
    """Whether one person wants this kind, given what they have chosen.

    Account kinds do not ask. They carry no preference by design: this is the
    push equivalent of a password-reset email, and being able to mute "a new
    device signed in" is not a feature.
    """
    definition = BY_KIND.get(kind)
    if definition is None:
        return False
    if definition["class"] == "account":
        return True
    return bool((prefs or {}).get(kind, definition["familyDefault"]))


async def allowed(db: AsyncIOMotorDatabase, kind: str, prefs: dict[str, Any] | None = None) -> bool:
    """Whether this deployment, and then this family, will carry this kind.

    Two gates, in that order, and the order is the point: the operator's row is
    a *ceiling*. A family may switch a thing off for itself; nothing a family
    does switches on what the operator switched off.

    Read at send time rather than cached, matching `repos/system.value_of` — an
    operator throwing a switch expects the next send to feel it, not the one
    after a cache expires.
    """
    return await deployment_allows(db, kind) and wanted_by(kind, prefs)


async def send(
    db: AsyncIOMotorDatabase,
    *,
    to: Recipient,
    kind: str,
    title: str,
    body: str,
    path: str = "/",
    tag: str | None = None,
    later: str | None = None,
) -> int:
    """Ring every live browser this recipient has. Returns how many went.

    `tag` is what a later notification of the same sort *replaces*, and it
    defaults to the kind because for most kinds that is right: a second "a new
    device signed in" should sit on the first rather than beside it.

    It has to be overridable for the kinds §5 collapses per learner. A weekly
    summary tagged only `learn.weekly_summary` means a family with three
    children reads one summary — the last to arrive — and never learns that two
    others were sent. Every per-child kind therefore passes `weekly:{learnerId}`
    and its neighbours.

    `later` is a signed link (`remind_later`) that gives a study reminder its
    "In 1 hour" button.

    Never raises.
    """
    try:
        if not await deployment_allows(db, kind):
            return 0

        # People first, browsers second — and in that order for a reason. The
        # record is what a person can go back and read; the push is a best-effort
        # tap on the shoulder. Somebody with no browser registered still gets the
        # history, which is the whole point of keeping one.
        people = await _people(db, to)
        prefs = await notify_prefs.for_users(db, people)
        people = [user_id for user_id in people if wanted_by(kind, prefs.get(user_id))]
        people = [user_id for user_id in people if not await _exhausted(db, kind, user_id)]
        if not people:
            return 0

        # The daily cap, for the bottom of the priority order only. A parent over
        # it still gets the record under the bell; their phone just stays quiet.
        capped: set[str] = set()
        if kind in CAPPED_KINDS:
            capped = {
                user_id
                for user_id in people
                if await push_log.rings_today(db, user_id, COUNTED_KINDS) >= DAILY_CAP
            }

        # Quiet hours, and only for a courtesy kind.
        #
        # §5's rule, which nothing implemented until phase 4: a courtesy
        # notification inside the window is *held to the edge of it*, and an
        # account kind ignores the window entirely. "A new device signed in" at
        # two in the morning is precisely when somebody wants to know.
        #
        # Held, not dropped, and the holding is the caller's job rather than
        # this one's: a job that knows it is running at 22:00 for somebody whose
        # window opens at 07:00 should not send now and should not queue a
        # thread for nine hours. It asks `held_for` first and comes back on the
        # tick that matters. What this does is refuse to be the thing that
        # ignored it.

        for user_id in people:
            await notifications.record(
                db, user_id=user_id, family_id=to.family_id, kind=kind, title=title, body=body, path=path
            )

        cfg = settings()
        rows = await push_tokens.live_for_family(
            db, to.family_id, user_id=to.user_id, exclude_device_id=to.exclude_device_id
        )
        wanted = set() if kind in BELL_ONLY else set(people) - capped
        rows = [row for row in rows if row.get("userId") in wanted]
        if not rows:
            # Nobody to ring is not nobody told: the records above stand, and
            # the app will show them next time somebody opens it.
            #
            # Logged all the same, and this is the row an operator most needs.
            # "Composed, recorded for two people, and no browser to ring" is a
            # different fact from "delivered", and leaving it out would make the
            # log agree with itself while the deployment sent nothing — which is
            # this feature's whole failure mode.
            await push_log.record(
                db, kind=kind, family_id=to.family_id, people=people, title=title, body=body,
                path=path, driver=cfg.push_driver, devices=0, delivered=0, outcomes={},
            )
            return 0

        message = {"title": title, "body": body, "path": path, "kind": kind, "tag": tag or kind}
        if later:
            message["later"] = later
            language = await notify_i18n.language_of_family(db, to.family_id)
            message["laterLabel"] = notify_i18n.phrase(language, "later")

        if cfg.push_driver == "console":
            # The whole message, so a developer can read it out of `make
            # logs-api` — the deal `mail_driver` already offers. Reported as
            # zero sent, because zero is what left the process.
            for row in rows:
                log.info(
                    "push (console driver)\nTo: %s (%s)\n%s\n%s\n→ %s",
                    row.get("userId"),
                    row.get("platform") or "unknown device",
                    title,
                    body,
                    path,
                )
            await push_log.record(
                db, kind=kind, family_id=to.family_id, people=people, title=title, body=body,
                path=path, driver="console", devices=len(rows), delivered=0, outcomes={},
            )
            return 0

        from app.services import fcm

        semaphore = asyncio.Semaphore(CONCURRENCY)
        # §8: "Stop the run. A retry storm is how a quota problem becomes an
        # outage." Set by the first token that is refused for quota, and read
        # before every further send — the ones already in flight finish, and nothing
        # new is started. A shared flag rather than cancelling the gather,
        # because a cancelled send is one we cannot say anything about, and the
        # log would then be less true than the outage.
        stop = False

        async def one(row: dict[str, Any]) -> Any:
            nonlocal stop
            async with semaphore:
                if stop:
                    return fcm.Outcome.QUOTA
                outcome = await _deliver_one(db, row, message)
                if outcome is fcm.Outcome.QUOTA:
                    stop = True
                return outcome

        # The outcomes rather than a tally of booleans. They were being computed
        # and thrown away, and they are the difference between "nothing arrived"
        # and "nothing arrived *because the deployment's credentials are wrong*"
        # — which is the whole question `push_log` exists to answer.
        results = await asyncio.gather(*(one(row) for row in rows))
        outcomes: dict[str, int] = {}
        for outcome in results:
            outcomes[outcome.value] = outcomes.get(outcome.value, 0) + 1
        delivered = outcomes.get("ok", 0)
        if stop:
            log.error(
                "FCM refused %s for quota; stopped the run after %s delivered",
                kind,
                delivered,
            )

        await push_log.record(
            db, kind=kind, family_id=to.family_id, people=people, title=title, body=body,
            path=path, driver="fcm", devices=len(rows), delivered=delivered, outcomes=outcomes,
        )
        return delivered
    except Exception:  # noqa: BLE001 — every failure here is the same failure
        log.exception("could not send %s notification", kind)
        return 0


async def adults_of(db: AsyncIOMotorDatabase, family_id: str) -> list[str]:
    """The accounts a family notification would reach.

    Public because a job has to ask *before* it composes anything: the reminder
    kinds are scheduled per person — two parents on one account may have picked
    different hours — so "is it anybody's hour here?" is a question that comes
    first, and reaching into `_people` from outside to answer it would be
    borrowing a private function for a load-bearing purpose.
    """
    return await _people(db, Recipient(family_id=family_id))


async def _people(db: AsyncIOMotorDatabase, to: Recipient) -> list[str]:
    """Who this notification is addressed to, as accounts rather than devices.

    A family send reaches the adults in it. Children are not addressed at all —
    a learner session cannot hold a token, so a record for one would be a note
    nobody can be shown.
    """
    if to.user_id:
        return [to.user_id]

    people = {
        member["userId"]
        for member in await memberships.for_family(db, to.family_id)
        if member.get("role") in ADULT_ROLES
    }

    # Plus anyone in this family who actually holds a browser.
    #
    # Membership is the right list, and a missing row is the wrong reason to
    # stop notifying somebody: a person whose registered browser says they
    # belong to this family should hear about it whatever the membership
    # collection has lost. It cannot over-reach — a token row carries the same
    # `familyId` the query is already scoped to.
    for row in await push_tokens.live_for_family(db, to.family_id):
        if row.get("userId"):
            people.add(row["userId"])

    return sorted(people)


async def _deliver_one(db: AsyncIOMotorDatabase, row: dict[str, Any], message: dict[str, str]) -> Any:
    """One token, one request, the bookkeeping its answer demands, and *why*.

    Reports FCM's own word for the failure rather than a boolean. That started
    as something only the operator test needed — "it did not work" is the answer
    preflight exists to improve on — and is now what every send records, because
    "nothing arrived" and "nothing arrived because the credentials are wrong"
    are the same row without it.
    """
    from app.services import fcm

    token = row["token"]
    outcome = await fcm.send_one(token, message)

    if outcome is fcm.Outcome.DEAD:
        # Not disabled — deleted. It will never work again, and a push table
        # that only grows is what eventually makes every run slow and every
        # number in it a lie.
        await push_tokens.delete(db, token)
    elif outcome is fcm.Outcome.SOFT:
        await push_tokens.note_failure(db, token)
    # CONFIG and QUOTA are about the deployment, not the token. Touching the row
    # would blame a parent's phone for an operator's missing IAM role.
    return outcome


#: What the test send says about itself. A notification a person cannot explain
#: is a support ticket, so it explains itself in its own body.
TEST_TITLE = "Test notification"
TEST_BODY = "You asked for this from Admin → Settings. Notifications are working."

#: The same check, asked by the person whose phone it is.
#:
#: Separate wording because the operator's names a screen a parent has never
#: seen: being told you asked for something from Admin → Settings, when you
#: pressed a button in your own Settings, is a notification explaining itself
#: incorrectly — which is the one thing a test notification must not do.
SELF_TITLE = "Notifications are on"
SELF_BODY = "This is how Koda will reach you on this device."


async def preflight(db: AsyncIOMotorDatabase) -> dict[str, Any]:
    """Prove the pipe without sending anything to anybody.

    Push is the one feature here an operator cannot verify by looking at it, and
    its failure mode is silence: nothing errors, parents simply never hear
    anything, and the deployment finds out weeks later. Every check below
    answers with a verdict and, when it fails, the sentence that fixes it —
    "preflight failed" is not a result anyone can act on.
    """
    cfg = settings()
    checks: list[dict[str, Any]] = []

    def note(name: str, ok: bool | None, detail: str, fix: str | None = None) -> bool:
        """Record one check. `ok=None` means *not checked*, which is not a failure.

        Three states rather than two, because two was a lie the screen told. The
        last check needs a real token to validate against, and on a deployment
        where nobody has turned notifications on yet there is not one — so it
        was reported `False` and drawn as a red FAIL, directly above a `detail`
        reading "not checked". An operator seeing that reasonably concludes push
        is broken, when the honest answer is that this half cannot be proved
        until somebody registers a browser.

        A skipped check keeps its `fix`, because "turn notifications on and come
        back" is exactly the next step. A *passing* one carries none: printing
        "here is how to fix it" beside a PASS is how a diagnostic screen teaches
        people to stop reading it.
        """
        checks.append({"check": name, "ok": ok, "detail": detail, "fix": None if ok else fix})
        return ok is True

    driver_ok = note(
        "driver",
        cfg.push_driver == "fcm",
        f"PUSH_DRIVER is '{cfg.push_driver}'",
        None if cfg.push_driver == "fcm" else "Set PUSH_DRIVER=fcm. Notifications are only being logged.",
    )
    project_ok = note(
        "project",
        bool(cfg.firebase_project_id),
        cfg.firebase_project_id or "unset",
        None if cfg.firebase_project_id else "Set FIREBASE_PROJECT_ID to the Firebase project that owns the tokens.",
    )

    if driver_ok and project_ok:
        ok, detail = await asyncio.to_thread(_credentials_check)
        note(
            "credential",
            ok,
            detail,
            None if ok else "Grant roles/firebasemessaging.admin to the service account this runs as.",
        )
    else:
        note("credential", None, "not checked", "Fix the driver and project first.")

    note(
        "master",
        bool(await system_repo.value_of(db, MASTER, True)),
        "push.enabled",
        "Everything is configured and switched off — turn on Push notifications in Admin → Settings.",
    )

    counts = await push_tokens.coverage(db)
    # Written out rather than "1 browser(s) across 0 family(ies)". This is a
    # line an operator reads at a glance to decide whether anything is wrong,
    # and a sentence that cannot be bothered to pluralise reads as a value
    # nobody checked.
    browsers = "no browsers" if not counts["tokens"] else f"{counts['tokens']} browser" + ("" if counts["tokens"] == 1 else "s")
    if not counts["families"]:
        families = "no families yet"
    else:
        families = f"{counts['families']} famil" + ("y" if counts["families"] == 1 else "ies")
    note("coverage", True, f"{browsers} registered, across {families}")

    # The last check needs a real token, and on a new deployment there is not
    # one yet. Absent is not a failure: it is the honest answer that this half
    # cannot be proved until somebody turns notifications on. Which of the two
    # reasons it was skipped for is stated rather than guessed at — "no live
    # token" printed while a token plainly exists is worse than saying nothing.
    if driver_ok and project_ok and counts["tokens"]:
        from app.services import fcm

        row = (await db.push_tokens.find_one({"disabledAt": None})) or {}
        outcome = await fcm.send_one(
            row["token"],
            {"title": TEST_TITLE, "body": TEST_BODY, "path": "/", "kind": "system.preflight"},
            validate_only=True,
        )
        note(
            "reachability",
            outcome is fcm.Outcome.OK,
            f"validateOnly send returned {outcome.value}",
            None if outcome is fcm.Outcome.OK else "FCM refused a message it was only asked to validate.",
        )
    elif not (driver_ok and project_ok):
        # Not a second failure. The driver and project checks above have already
        # said what is wrong; repeating it in red here only makes the screen
        # look twice as broken as the deployment is.
        note(
            "reachability",
            None,
            "not checked — the driver or project is not configured yet",
            "Fix the driver and project above, then check again.",
        )
    else:
        note(
            "reachability",
            None,
            "not checked — no browser has notifications turned on yet",
            "Turn notifications on in one browser (Settings → Notifications), then check again.",
        )

    # A check nobody could run does not make a deployment broken. `ok` is
    # therefore "nothing failed", not "everything passed" — and the screen shows
    # the skipped ones plainly, so the difference is never hidden.
    return {"ok": all(check["ok"] is not False for check in checks), "checks": checks}


def _credentials_check() -> tuple[bool, str]:
    from app.services import fcm

    return fcm.check_credentials()


async def send_test(
    db: AsyncIOMotorDatabase,
    user_id: str,
    kind: str | None = None,
    *,
    from_admin: bool = False,
    language: str | None = None,
) -> dict[str, Any]:
    """A real notification, to the caller's own browsers and nowhere else.

    **There is no recipient parameter, and there must never be one.** A test
    endpoint that accepts a target is an arbitrary-push primitive wearing an
    admin badge — the one thing in this design that could put words chosen by
    whoever holds a staff token onto a stranger's lock screen. The operator is
    holding a phone; that is the device the test is for.

    It ignores preferences, quiet hours *and* `push.enabled`: the moment you
    most need to test is before the master is switched on. The response says so
    rather than leaving an operator to wonder why a switched-off deployment
    rang.
    """
    cfg = settings()
    rows = await push_tokens.live_for_user(db, user_id)

    # Naming a kind previews *that kind's wording* — the operator's own words if
    # they have edited them — filled with sample values. Which is the only way
    # to answer "does my new copy read well on a lock screen?" without waiting
    # for the event itself to happen to somebody.
    #
    # A kind is not a recipient. This still rings the caller's own browsers and
    # nobody else's.
    if kind and kind in BY_KIND:
        lang = notify_i18n.known(language)
        title, body = await wording(db, kind, {**SAMPLES, **notify_i18n.samples(lang)}, language=lang)
    elif from_admin:
        title, body = TEST_TITLE, TEST_BODY
    else:
        title, body = SELF_TITLE, SELF_BODY

    message = {"title": title, "body": body, "path": "/", "kind": "system.test", "tag": "system.test"}

    if not rows:
        # Two very different situations wearing the same symptom, and saying the
        # wrong one sends an operator to re-do something that already worked.
        #
        # Nothing registered anywhere is a setup step. Browsers registered but
        # none of them *yours* is the test doing what it promises — it rings the
        # caller's own devices and nobody else's — and the usual cause is
        # turning notifications on while signed in as one account and testing
        # from another, which is normal here, because Admin needs a platform
        # account and a phone is usually signed in as a family one.
        counts = await push_tokens.coverage(db)
        if counts["tokens"]:
            note = (
                f"No browser is registered to this account, though {counts['tokens']} "
                f"{'is' if counts['tokens'] == 1 else 'are'} registered on this deployment. "
                "The test only ever rings your own devices. If you turned notifications on "
                "while signed in as a different account, sign in as that one and test there."
            )
        else:
            note = "No browser is registered anywhere yet. Turn notifications on in Settings first."
        return {"driver": cfg.push_driver, "sent": 0, "results": [], "note": note}

    if cfg.push_driver == "console":
        log.info("push test (console driver)\n%s\n%s", title, body)
        return {
            "driver": "console",
            "sent": 0,
            "results": [],
            "note": "The console driver logs and sends nothing, so nothing was delivered.",
            "message": message,
        }

    from app.services import fcm

    results = []
    for row in rows:
        outcome = await _deliver_one(db, row, message)
        results.append(
            {
                "device": row.get("platform") or row.get("ua") or "unknown browser",
                "ok": outcome is fcm.Outcome.OK,
                "error": None if outcome is fcm.Outcome.OK else outcome.value,
            }
        )

    return {
        "driver": "fcm",
        "sent": sum(1 for result in results if result["ok"]),
        "results": results,
        "note": "Sent whatever push.enabled says, because a test before the master is on is the point.",
    }


def fill(template: str, values: dict[str, Any]) -> str:
    """Substitute the placeholders a kind declares, and nothing else.

    Deliberately not `str.format`: an operator editing wording is not writing
    Python, and `{0}` or an unclosed brace should not be able to raise inside a
    send. A placeholder nobody supplied is left standing, so a typo shows up in
    the preview rather than disappearing silently on somebody's lock screen.
    """
    filled = template
    for key, value in values.items():
        filled = filled.replace("{" + key + "}", str(value))
    return filled


async def wording(
    db: AsyncIOMotorDatabase,
    kind: str,
    values: dict[str, Any] | None = None,
    *,
    family_id: str | None = None,
    language: str | None = None,
) -> tuple[str, str]:
    """What this kind says, in the family's language.

    `language` when the caller already knows it (a job composing for one family
    reads it once); otherwise `family_id`'s choice; otherwise English.

    For each of title and body: the operator's edit in that language, else the
    words shipped for that language, else the English — the operator's English
    edit if there is one, else ours. A language file that says nothing about a
    kind therefore sends English, never nothing.
    """
    lang = notify_i18n.known(language) if language else await notify_i18n.language_of_family(db, family_id)
    definition = BY_KIND.get(kind, {})
    english = await push_templates.get(db, kind) or {}
    local = await push_templates.get(db, kind, lang) or {} if lang != notify_i18n.BASE else {}
    shipped = notify_i18n.kind_text(lang, kind)
    title = (
        local.get("title")
        or shipped.get("title")
        or english.get("title")
        or definition.get("title", "Koda")
    )
    body = (
        local.get("body")
        or shipped.get("body")
        or english.get("body")
        or definition.get("body", "Open Koda to see what's new.")
    )
    return fill(title, values or {})[:TITLE_MAX], fill(body, values or {})[:BODY_MAX]


async def held_for(
    db: AsyncIOMotorDatabase, kind: str, user_id: str, *, local_hour: int
) -> bool:
    """Whether this person's quiet hours cover the moment a caller is in.

    Asked by the *caller*, before it composes anything, because holding a
    notification is a scheduling decision and this module does no scheduling. A
    job running hourly asks on each tick and simply does nothing until the hour
    the window opens — which is what "held to the edge of the window" means
    when the thing doing the holding runs every hour anyway.

    Account kinds are never held. That is the difference between the two
    classes, stated once here so no caller has to remember it.
    """
    definition = BY_KIND.get(kind)
    if definition is None or definition["class"] != "courtesy":
        return False
    schedule = await notify_schedule.for_user(db, user_id)
    return notify_schedule.is_quiet(schedule, local_hour)


async def send_to_account(
    db: AsyncIOMotorDatabase,
    *,
    user_id: str,
    kind: str,
    title: str,
    body: str,
    path: str = "/",
    tag: str | None = None,
) -> int:
    """Ring one account's browsers, whatever family it does or does not belong to.

    `send` is family-scoped, because every query in this service is — and staff
    belong to no family, so an operator broadcast addressed through `Recipient`
    would reach nobody. This is the same send with the tenancy filter replaced
    by the one thing that identifies a person without one: their own id.

    Deliberately not a general "send to anybody" door. It is reachable only from
    the broadcast route, which takes no recipient and reads its list from the
    platform roles — the rule that no route in this service names who to ring
    is kept by the *callers*, and this does not weaken it.

    Never raises, like everything else here.
    """
    try:
        if not await deployment_allows(db, kind):
            return 0

        await notifications.record(
            db, user_id=user_id, family_id=None, kind=kind, title=title, body=body, path=path
        )

        rows = await push_tokens.live_for_user(db, user_id)
        cfg = settings()
        if not rows or cfg.push_driver == "console":
            if rows:
                log.info(
                    "push (console driver)\nTo: %s (%s browsers)\n%s\n%s",
                    user_id, len(rows), title, body,
                )
            await push_log.record(
                db, kind=kind, family_id=None, people=[user_id], title=title, body=body,
                path=path, driver=cfg.push_driver, devices=len(rows), delivered=0, outcomes={},
            )
            return 0

        message = {"title": title, "body": body, "path": path, "kind": kind, "tag": tag or kind}
        semaphore = asyncio.Semaphore(CONCURRENCY)

        async def one(row: dict[str, Any]) -> Any:
            async with semaphore:
                return await _deliver_one(db, row, message)

        results = await asyncio.gather(*(one(row) for row in rows))
        outcomes: dict[str, int] = {}
        for outcome in results:
            outcomes[outcome.value] = outcomes.get(outcome.value, 0) + 1
        delivered = outcomes.get("ok", 0)
        await push_log.record(
            db, kind=kind, family_id=None, people=[user_id], title=title, body=body, path=path,
            driver="fcm", devices=len(rows), delivered=delivered, outcomes=outcomes,
        )
        return delivered
    except Exception:  # noqa: BLE001 — same rule as `send`
        log.exception("could not send %s to %s", kind, user_id)
        return 0


async def send_to_learner(
    db: AsyncIOMotorDatabase,
    *,
    family_id: str,
    learner_id: str,
    kind: str,
    title: str,
    body: str,
    path: str = "/",
) -> int:
    """A notice for a child, under the child's own bell.

    Recorded only: a learner session cannot hold a push token, so there is no
    browser to ring and nothing to log as delivered. The operator's switch for
    the kind still decides, as for every other kind. Never raises.
    """
    try:
        if not await deployment_allows(db, kind):
            return 0
        await notifications.record(
            db,
            user_id=notifications.learner_key(learner_id),
            family_id=family_id,
            kind=kind,
            title=title,
            body=body,
            path=path,
        )
        return 1
    except Exception:  # noqa: BLE001 — a notice must never break the request that caused it
        log.exception("could not record %s for a learner", kind)
        return 0
