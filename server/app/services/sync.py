"""Taking a batch from a device, and telling it what it missed.

Two halves with different rules, which is the whole design:

* **Events** are append-only and cannot conflict, so they are inserted and the
  rollup follows whatever was genuinely new.
* **Documents** are edited by people, so each one carries the revision it was
  edited against. If the server has moved on, the server wins and its copy goes
  back as a conflict — except for `progress`, where monotonic counters merge by
  taking the larger value, because two devices playing the same child must never
  subtract XP from each other.
"""

import logging
from datetime import date
from typing import Any

from fastapi import BackgroundTasks
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.errors import AppError, Forbidden
from app.models.auth import Principal
from app.models.city_program import CATALOG
from app.models.events import PushIn, PushOut, Rejected
from app.models.sync import (
    DAY_SCOPED_PROGRESS_FIELDS,
    DOC_KINDS,
    KIND_PERMISSIONS,
    LEARNER_OWNED_KINDS,
    MAX_ART_BYTES,
    MONOTONIC_PROGRESS_FIELDS,
    ChangesOut,
    Conflict,
    Mutation,
    SyncDoc,
)
from app.repos import counters, learners, rollups
from app.repos import docs as docs_repo
from app.repos import events as events_repo
from app.security.permissions import principal_can
from app.services import coin_ledger, dress_up, milestones, progress, rewards, xp_ledger
from app.services import shop as shop_service
from app.services.rollup import baseline_increments, increments_for
from app.topics import clean_topics

log = logging.getLogger("koda.sync")


def _as_sync_doc(row: dict[str, Any]) -> SyncDoc:
    return SyncDoc(
        kind=row["kind"],
        key=row["key"],
        learnerId=row.get("learnerId"),
        body=row.get("body") or {},
        rev=row.get("rev", 0),
        serverSeq=row.get("serverSeq", 0),
        deleted=row.get("deletedAt") is not None,
    )


def merge_trace_progress(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """Each trace item keeps whichever device's record of it is newer."""
    merged = dict(existing)
    for item_id, record in incoming.items():
        have = merged.get(item_id)
        if not isinstance(record, dict):
            continue
        if not isinstance(have, dict) or (record.get("updatedAt") or 0) >= (have.get("updatedAt") or 0):
            merged[item_id] = record
    return merged


def merge_khmer_path(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """Each letter's step stamps, the earlier kept: a step done stays done, on its first day."""
    merged = {k: dict(v) for k, v in existing.items() if isinstance(v, dict)}
    for letter, steps in incoming.items():
        if not isinstance(steps, dict):
            continue
        have = merged.setdefault(letter, {})
        for step, at in steps.items():
            if isinstance(at, (int, float)) and not isinstance(at, bool):
                if not isinstance(have.get(step), (int, float)) or at < have[step]:
                    have[step] = at
    return merged


REBUS_SEEN_CAP = 2000
REBUS_RESULTS_CAP = 3000


def merge_rebus_play(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """What two devices each know of a child's Rebus Rush, joined.

    `seen` is an oldest-first list: ids the incoming device has met go to the
    newest end, the rest keep their place, and the oldest fall off past the cap.
    `results` keeps, per puzzle, the record with more plays (the incoming one on
    a tie) so a device that played it more is never rolled back.
    """
    new_seen = [i for i in incoming.get("seen") or [] if isinstance(i, str)]
    taken = set(new_seen)
    old_seen = [i for i in existing.get("seen") or [] if isinstance(i, str) and i not in taken]
    seen = (old_seen + list(dict.fromkeys(new_seen)))[-REBUS_SEEN_CAP:]

    results: dict[str, Any] = {k: v for k, v in (existing.get("results") or {}).items() if isinstance(v, dict)}
    for puzzle_id, record in (incoming.get("results") or {}).items():
        if not isinstance(record, dict):
            continue
        have = results.get(puzzle_id)
        if not isinstance(have, dict) or (record.get("plays") or 0) >= (have.get("plays") or 0):
            results[puzzle_id] = record
    if len(results) > REBUS_RESULTS_CAP:
        results = dict(list(results.items())[-REBUS_RESULTS_CAP:])
    return {"seen": seen, "results": results}


REVIEW_FIXED_CAP = 200


def merge_play_time(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """Two copies of one child's study time today, joined.

    `{day, devices: {deviceId: seconds}}`. A later day wins whole; on the same
    day each device keeps its larger reading, as its seconds only grow. Mirrors
    `mergePlayTime` in `src/lib/playTimeMerge.ts`.
    """

    def devices_of(body: dict[str, Any]) -> dict[str, float]:
        raw = body.get("devices")
        if not isinstance(raw, dict):
            return {}
        return {
            k: v for k, v in raw.items()
            if isinstance(k, str) and isinstance(v, (int, float)) and not isinstance(v, bool) and v > 0
        }

    ed = existing.get("day") if isinstance(existing.get("day"), str) else ""
    idy = incoming.get("day") if isinstance(incoming.get("day"), str) else ""
    if ed != idy:
        return {"day": ed, "devices": devices_of(existing)} if ed > idy else {"day": idy, "devices": devices_of(incoming)}
    devices = devices_of(existing)
    for key, seconds in devices_of(incoming).items():
        devices[key] = max(devices.get(key, 0), seconds)
    return {"day": ed, "devices": devices}


def merge_city_growth(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, list[str]]:
    """First distinct learning nights per place, as in cityGrowth.ts."""
    result = {}
    for place, spec in CATALOG.items():
        days = set()
        for doc in (existing, incoming):
            values = doc.get(place)
            if not isinstance(values, list):
                continue
            for value in values:
                if isinstance(value, str) and len(value) == 10:
                    try:
                        if date.fromisoformat(value).isoformat() == value:
                            days.add(value)
                    except ValueError:
                        continue
        if days:
            result[place] = sorted(days)[: len(spec["stages"]) - 1]
    return result


def merge_today_plan(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """Two devices' Today plans for one child, joined.

    A later day wins whole. On the same day the plan made first wins (or, if
    the review switch differs, the newer one), so both devices show one plan;
    on equal start times the one with more steps. `done` is the union, the
    earlier time kept. Mirrors `mergeTodayPlans` in `src/lib/todayPlanMerge.ts`.
    """

    def is_plan(body: Any) -> bool:
        return (
            isinstance(body, dict)
            and isinstance(body.get("day"), str)
            and isinstance(body.get("createdAt"), str)
            and isinstance(body.get("steps"), list)
        )

    if not is_plan(incoming):
        return existing if is_plan(existing) else incoming
    if not is_plan(existing):
        return incoming
    if existing["day"] != incoming["day"]:
        return existing if existing["day"] > incoming["day"] else incoming

    ea, ia = existing["createdAt"], incoming["createdAt"]
    if existing.get("reviewOn") != incoming.get("reviewOn"):
        base = existing if ea >= ia else incoming
    elif ea != ia:
        base = existing if ea < ia else incoming
    else:
        base = existing if len(existing["steps"]) >= len(incoming["steps"]) else incoming

    def done_of(body: dict[str, Any]) -> dict[str, str]:
        raw = body.get("done")
        if not isinstance(raw, dict):
            return {}
        return {k: v for k, v in raw.items() if isinstance(k, str) and isinstance(v, str)}

    done = done_of(existing)
    for key, at in done_of(incoming).items():
        if key not in done or at < done[key]:
            done[key] = at
    merged = {k: v for k, v in base.items() if k != "done"}
    if done:
        merged["done"] = done
    return merged


def merge_review_progress(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """Two devices' review records for one child, joined.

    Each mistake and topic keeps the copy with the later `updatedAt` (the
    incoming one on a tie). `fixed` and `remembered` are unions of both lists. A mistake that
    either device has fixed since its last slip stays fixed rather than being
    brought back by the other device's older copy. Mirrors `mergeStores` in
    `src/lib/learning/review.ts`.
    """

    def entries(body: dict[str, Any], field: str) -> dict[str, dict[str, Any]]:
        raw = body.get(field) or {}
        return {k: v for k, v in raw.items() if isinstance(v, dict)} if isinstance(raw, dict) else {}

    def newer(a: dict[str, Any] | None, b: dict[str, Any] | None) -> dict[str, Any] | None:
        if a is None:
            return b
        if b is None:
            return a
        return b if (b.get("updatedAt") or 0) >= (a.get("updatedAt") or 0) else a

    seen: set[str] = set()
    fixed: list[dict[str, Any]] = []
    for item in [*(existing.get("fixed") or []), *(incoming.get("fixed") or [])]:
        if not isinstance(item, dict) or not isinstance(item.get("key"), str) or not isinstance(item.get("day"), str):
            continue
        ident = f"{item['key']}@{item['day']}"
        if ident in seen:
            continue
        seen.add(ident)
        fixed.append(item)
    fixed.sort(key=lambda f: f["day"])
    fixed = fixed[-REVIEW_FIXED_CAP:]

    old_m, new_m = entries(existing, "mistakes"), entries(incoming, "mistakes")
    mistakes: dict[str, Any] = {}
    for key in {*old_m, *new_m}:
        chosen = newer(old_m.get(key), new_m.get(key))
        if chosen is None:
            continue
        last_wrong = str(chosen.get("lastWrongDay") or "")
        if any(f["key"] == key and f["day"] >= last_wrong for f in fixed):
            continue
        mistakes[key] = chosen

    old_t, new_t = entries(existing, "topics"), entries(incoming, "topics")
    topics = {key: newer(old_t.get(key), new_t.get(key)) for key in {*old_t, *new_t}}

    # Reviews remembered on their due day (SC9): a union like `fixed`, one line
    # per topic and day. A store from before the list existed has none.
    once: set[str] = set()
    remembered: list[dict[str, Any]] = []
    for item in [*(existing.get("remembered") or []), *(incoming.get("remembered") or [])]:
        if not isinstance(item, dict) or not isinstance(item.get("conceptKey"), str) or not isinstance(item.get("day"), str):
            continue
        ident = f"{item['conceptKey']}@{item['day']}"
        if ident in once:
            continue
        once.add(ident)
        remembered.append(item)
    remembered.sort(key=lambda r: r["day"])
    remembered = remembered[-REVIEW_FIXED_CAP:]

    return {"version": 1, "mistakes": mistakes, "topics": topics, "fixed": fixed, "remembered": remembered}


def merge_progress(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """Last write wins, except where the later write is not the better answer.

    Two exceptions, and they prevent the regressions people actually notice: a
    tablet syncing yesterday's XP after today's session must not roll a child
    back, and neither must it roll back the streak that session extended. See
    `MONOTONIC_PROGRESS_FIELDS` and `DAY_SCOPED_PROGRESS_FIELDS` for which is
    which and why the two need different rules.
    """
    merged = {**existing, **incoming}

    for field in MONOTONIC_PROGRESS_FIELDS:
        if field in existing and field in incoming:
            try:
                merged[field] = max(existing[field], incoming[field])
            except TypeError:
                pass  # not a number after all — the later write stands

    for day_field, count_field in DAY_SCOPED_PROGRESS_FIELDS:
        was, now_ = existing.get(day_field), incoming.get(day_field)
        # Day keys are `YYYY-MM-DD`, so they sort as strings. Anything else is a
        # device writing nonsense into its own field, and the later write stands
        # rather than this deciding which nonsense is newer.
        if not isinstance(was, str) or not isinstance(now_, str):
            continue
        if was > now_:
            # The incoming body counted for an earlier day: it knows nothing
            # about what has happened since, so neither of its figures applies.
            merged[day_field] = was
            if count_field in existing:
                merged[count_field] = existing[count_field]
        elif was == now_ and count_field in existing and count_field in incoming:
            # The same day on two devices — a child who played on both. Neither
            # count includes the other's rounds, so the fuller one is the least
            # wrong answer available.
            try:
                merged[count_field] = max(existing[count_field], incoming[count_field])
            except TypeError:
                pass

    return merged


async def push(
    db: AsyncIOMotorDatabase,
    principal: Principal,
    body: PushIn,
    tasks: BackgroundTasks | None = None,
) -> PushOut:
    """Take a device's batch.

    `tasks` is where anything that is *about* the batch rather than part of it
    goes — today, noticing that a child has met their goal. Handed in rather
    than created here so the work runs after the response has been sent: a
    tablet finishing a round waits on the insert, and never on a notification.
    """
    family_id = principal.family_id
    assert family_id is not None  # the router's dependency guarantees it

    accepted = 0
    duplicates = 0
    conflicts: list[Conflict] = []

    if body.events:
        # A learner device may only write its own record. Not a permission —
        # that is `learner_data:append`; this is *whose* data it may append to.
        if principal.learner_id:
            for event in body.events:
                event.learner_id = principal.learner_id

        last_seq = await counters.next_seq(db, family_id, len(body.events))
        first_seq = last_seq - len(body.events) + 1

        documents = [
            events_repo.to_document(
                event,
                family_id=family_id,
                device_id=body.device_id or principal.device_id,
                server_seq=first_seq + index,
            )
            for index, event in enumerate(body.events)
        ]
        inserted, duplicates = await events_repo.insert_many(db, documents)
        accepted += len(inserted)

        inserted_ids = {doc["eventId"] for doc in inserted}
        increments = [
            increments_for(event, family_id=family_id)
            for event in body.events
            if event.id in inserted_ids
        ]
        # Each touched concept's status *before* these rounds count, so the task
        # below can tell a lesson that just became secure from one that already was.
        touched = {
            (event.learner_id, event.concept_key)
            for event in body.events
            if event.id in inserted_ids and event.learner_id and event.concept_key
        }
        before = await progress.snapshot(db, family_id, touched) if tasks is not None else {}
        await rollups.apply(db, [i for i in increments if i])

        # After the response, and only over what was actually new: a device
        # replaying its outbox on a bad connection must not congratulate the
        # same child twice. See `milestones.goals_reached`.
        if tasks is not None and inserted:
            tasks.add_task(milestones.goals_reached, db, family_id, inserted)
            tasks.add_task(progress.after_sync, db, family_id, inserted, before)

    # Parent rewards: the days a child's new rounds, plan ticks and play time fell on.
    touched_days: set[tuple[str, str]] = set()
    if body.events and inserted:
        touched_days |= {
            (event.learner_id, event.local_day)
            for event in body.events
            if event.id in inserted_ids and event.learner_id and event.local_day
        }
    rejected: list[Rejected] = []
    for mutation in body.mutations:
        try:
            outcome = await _apply_mutation(db, principal, mutation)
        except AppError as refused:
            # One record, not the push: a refusal raised for the whole batch kept a
            # phone's coins and progress off the server behind it, for good.
            if refused.status >= 500:
                raise
            log.warning("sync push: %s %s/%s refused (%s)", principal.learner_id or "adult", mutation.kind, mutation.key, refused.code)
            rejected.append(Rejected(opId=mutation.op_id, code=refused.code, message=refused.message))
            continue
        if outcome is None:
            accepted += 1
            day = mutation.body.get("day") if not mutation.deleted else None
            if mutation.kind in ("todayPlan", "playTime") and isinstance(day, str):
                touched_days.add((mutation.key, day))
        else:
            conflicts.append(outcome)
    if tasks is not None and touched_days:
        tasks.add_task(rewards.after_sync, db, family_id, touched_days)

    return PushOut(
        rejected=rejected,
        accepted=accepted,
        duplicates=duplicates,
        conflicts=conflicts,
        cursor=await counters.current(db, family_id),
    )



def _room_layout_ok(body: object) -> bool:
    """`{rooms: {room: {slot: piece}}}`: a few small rooms of short names, nothing else."""
    rooms = body.get("rooms") if isinstance(body, dict) else None
    if not isinstance(rooms, dict) or len(rooms) > 8:
        return False
    for room, places in rooms.items():
        if not isinstance(room, str) or len(room) > 40 or not isinstance(places, dict) or len(places) > 32:
            return False
        for slot, piece in places.items():
            if not isinstance(slot, str) or not isinstance(piece, str) or len(slot) > 40 or len(piece) > 60:
                return False
    return True


def _calm_sound_ok(body: object) -> bool:
    """`{sound, volume}`: a short name (any, so a newer phone's sound is kept) and 0 to 1."""
    if not isinstance(body, dict) or set(body) != {"sound", "volume"}:
        return False
    sound, volume = body["sound"], body["volume"]
    return isinstance(sound, str) and 0 < len(sound) <= 40 and type(volume) in (int, float) and 0 <= volume <= 1


def _city_sounds_ok(body: object) -> bool:
    """`{on, loudness, styles}`: a null loudness, or a sound with no style, follows Admin's choice."""
    if not isinstance(body, dict) or set(body) != {"on", "loudness", "styles"}:
        return False
    styles = body["styles"]
    return (
        isinstance(body["on"], bool)
        and body["loudness"] in (None, "soft", "medium", "loud")
        and isinstance(styles, dict)
        and len(styles) <= 40
        and all(len(name) <= 40 and style in ("A", "B") for name, style in styles.items())
    )


def _learning_music_ok(body: object) -> bool:
    """`{on, volume}`: the child's own switch, and 0 to 1."""
    if not isinstance(body, dict) or set(body) != {"on", "volume"}:
        return False
    return isinstance(body["on"], bool) and type(body["volume"]) in (int, float) and 0 <= body["volume"] <= 1


def _is_start(start: object) -> bool:
    """One skill's starting lesson: its course level, and when it was found (epoch ms)."""
    return (
        isinstance(start, dict)
        and set(start) == {"level", "at"}
        and all(type(value) is int and value > 0 for value in start.values())
    )


async def _apply_mutation(
    db: AsyncIOMotorDatabase, principal: Principal, mutation: Mutation
) -> Conflict | None:
    """Apply one document edit, or return the server's copy as a conflict."""
    family_id = principal.family_id
    assert family_id is not None

    if mutation.kind not in DOC_KINDS:
        # A client bug, not a document. Refusing it here keeps a typo from
        # creating a row nothing will ever read back — and says which kind it
        # was, because the alternative is a silent no-op nobody notices.
        raise AppError(400, "unknown_kind", f"Cannot store a document of kind '{mutation.kind}'.")

    needed = KIND_PERMISSIONS.get(mutation.kind)
    if needed and not principal_can(principal, needed):
        # A 403 rather than a conflict: a conflict means "your edit lost, here
        # is the truth", and there may be no truth yet to send back.
        raise Forbidden(f"This account cannot {needed.replace(':', ' ')}.")

    if (
        principal.learner_id
        and mutation.kind in LEARNER_OWNED_KINDS
        and mutation.key != principal.learner_id
    ):
        # Holding the right is not the same as it being your record — see
        # `LEARNER_OWNED_KINDS`.
        raise Forbidden("A learner may only change their own record.")

    if mutation.kind == "roomLayout" and not mutation.deleted and not _room_layout_ok(mutation.body):
        raise AppError(400, "invalid_room_layout", "A room layout is up to 8 rooms of place → piece names.")

    if mutation.kind == "calmSound" and not mutation.deleted and not _calm_sound_ok(mutation.body):
        raise AppError(400, "invalid_calm_sound", "A calm sound is a name and a loudness from 0 to 1.")

    if mutation.kind == "citySounds" and not mutation.deleted and not _city_sounds_ok(mutation.body):
        raise AppError(400, "invalid_city_sounds", "City sounds are on or off, a loudness, and a style for each.")

    if mutation.kind == "learningMusic" and not mutation.deleted and not _learning_music_ok(mutation.body):
        raise AppError(400, "invalid_learning_music", "Learning music is on or off, and a loudness from 0 to 1.")

    if mutation.kind == "companion":
        if principal.learner_id != mutation.key:
            raise Forbidden("Only the learner can choose their companion.")
        if (
            mutation.deleted
            or set(mutation.body) != {"avatar", "intro"}
            or mutation.body["avatar"] not in dress_up.MODELS
            or mutation.body["intro"] not in ("completed", "skipped", "returning")
        ):
            raise AppError(400, "invalid_companion", "Choose a companion and introduction status.")

        if not await dress_up.can_choose(db, family_id, mutation.key, mutation.body["avatar"]):
            raise Forbidden("Choose a companion you own.")

    if mutation.kind == "interests":
        if principal.learner_id != mutation.key:
            raise Forbidden("Only the learner can choose their interests.")
        topics = clean_topics(mutation.body.get("topics"))
        if not mutation.deleted and (topics is None or len(topics) > 5 or set(mutation.body) != {"topics"}):
            raise AppError(400, "invalid_interests", "Choose up to five interests.")

    if mutation.kind == "learningGrade":
        if not principal.learner_id:
            if not principal_can(principal, "learner:update") or not await learners.by_id(db, mutation.key, family_id):
                raise Forbidden("This account cannot change this learner's grade.")
        grade = mutation.body.get("grade")
        if grade is not None and (type(grade) is not int or not 1 <= grade <= 6):
            raise AppError(400, "invalid_learning_grade", "Choose a grade between 1 and 6.")

    if mutation.kind == "placement" and not mutation.deleted:
        if not principal.learner_id:
            if not principal_can(principal, "learner:update") or not await learners.by_id(db, mutation.key, family_id):
                raise Forbidden("This account cannot change where this learner starts.")
        if len(mutation.body) > 100 or not all(_is_start(start) for start in mutation.body.values()):
            raise AppError(400, "invalid_placement", "Choose a starting lesson for each skill.")

    if mutation.kind == "xpBaseline":
        # The server's own record of what a learner had before counters. A device
        # that could set it could give a child any XP it liked.
        raise Forbidden("XP baselines are kept by the server.")

    if mutation.kind == "coinDevice" and mutation.key.endswith(f":{shop_service.SHOP_DEVICE}"):
        # Purchases are the server's (`services/shop.py`): a device that could
        # write this record could buy without coins.
        raise Forbidden("Purchases are kept by the server.")

    if (
        principal.learner_id
        and mutation.kind in ("xpDevice", "coinDevice")
        and xp_ledger.learner_of(mutation.key) != principal.learner_id
    ):
        raise Forbidden("A learner may only change their own record.")

    if mutation.kind == "art" and not mutation.deleted:
        size = len(str(mutation.body.get("markup", "")).encode())
        if size > MAX_ART_BYTES:
            raise AppError(
                413,
                "art_too_large",
                f"That artwork is {size // 1024} KB; the limit is {MAX_ART_BYTES // 1024} KB.",
            )

    existing = await docs_repo.get(db, family_id, mutation.kind, mutation.key)
    current_rev = existing.get("rev", 0) if existing else 0

    body = mutation.body
    if mutation.kind == "cityGrowth" and not mutation.deleted:
        body = merge_city_growth((existing or {}).get("body") or {}, mutation.body)
    elif mutation.kind == "xpDevice" and not mutation.deleted:
        # One device's grow-only counter: always the larger of each figure, so a
        # resend, a stale revision or a crossed upload can never lose or double XP.
        body = xp_ledger.merge_counter((existing or {}).get("body") or {}, mutation.body)
    elif mutation.kind == "coinDevice" and not mutation.deleted:
        # Same idea for coins, with what one write may claim bounded.
        cap = await coin_ledger.daily_cap(db)
        body = coin_ledger.merge_counter((existing or {}).get("body") or {}, mutation.body, cap)
    elif existing and current_rev != mutation.base_rev:
        if mutation.kind == "progress" and not mutation.deleted:
            # Merged rather than refused: both devices are right about the child.
            body = merge_progress(existing.get("body") or {}, mutation.body)
        elif mutation.kind == "traceProgress" and not mutation.deleted:
            # Item by item: two tablets the same child uses each know some items best.
            body = merge_trace_progress(existing.get("body") or {}, mutation.body)
        elif mutation.kind == "khmerPath" and not mutation.deleted:
            body = merge_khmer_path(existing.get("body") or {}, mutation.body)
        elif mutation.kind == "rebusPlay" and not mutation.deleted:
            body = merge_rebus_play(existing.get("body") or {}, mutation.body)
        elif mutation.kind == "reviewProgress" and not mutation.deleted:
            body = merge_review_progress(existing.get("body") or {}, mutation.body)
        elif mutation.kind == "todayPlan" and not mutation.deleted:
            body = merge_today_plan(existing.get("body") or {}, mutation.body)
        elif mutation.kind == "playTime" and not mutation.deleted:
            body = merge_play_time(existing.get("body") or {}, mutation.body)
        else:
            return Conflict(opId=mutation.op_id, doc=_as_sync_doc(existing))

    keyed_by_learner = ("learningGrade", "interests", "companion", "placement")
    owner = mutation.key if mutation.kind in keyed_by_learner else mutation.learner_id or principal.learner_id
    if mutation.kind == "progress" and not mutation.deleted:
        # Once a learner has counters, their XP is the server's sum, not a device's copy.
        body = await xp_ledger.settle_progress_xp(db, family_id, mutation.key, body)

    server_seq = await counters.next_seq(db, family_id)
    saved = await docs_repo.put(
        db,
        family_id=family_id,
        kind=mutation.kind,
        key=mutation.key,
        learner_id=owner,
        body=body,
        rev=current_rev + 1,
        server_seq=server_seq,
        device_id=principal.device_id,
        deleted=mutation.deleted,
    )

    if mutation.kind == "companion":
        # The child's picture everywhere (friends, leaderboard, parent pages) is their character.
        await learners.wear_character(db, mutation.key, family_id, body["avatar"])

    if mutation.kind == "xpDevice" and not mutation.deleted:
        learner = xp_ledger.learner_of(mutation.key)
        days = sorted((body.get("days") or {}).keys())
        await xp_ledger.ensure_baseline(
            db, family_id, learner, owner,
            legacy_hint=xp_ledger.num(body.get("legacyXp")),
            first_day=days[0] if days else None,
        )
        await xp_ledger.publish_total(db, family_id, learner)

    if mutation.kind == "conceptBaseline" and not mutation.deleted and owner:
        # Stored *and* folded in. The document is kept because it is the record
        # of what this device could not send — the next one it writes is read
        # against it — and the fold is what puts that work in front of a parent
        # on another device. Applied here rather than on read so `concept_totals`
        # stays the one place a learner's evidence is counted.
        await rollups.apply(
            db,
            baseline_increments(
                existing.get("body") if existing else None,
                body,
                family_id=family_id,
                learner_id=owner,
            ),
        )

    return None if saved else None


async def changes(
    db: AsyncIOMotorDatabase,
    principal: Principal,
    cursor: int,
    limit: int,
    kinds: list[str] | None = None,
) -> ChangesOut:
    """Documents only.

    Events are never sent back down: the device that wrote them has them, and a
    device that has none needs the rollup, not forty thousand taps.
    """
    family_id = principal.family_id
    assert family_id is not None

    rows = await docs_repo.since(db, family_id, cursor, limit + 1, kinds)
    has_more = len(rows) > limit
    rows = rows[:limit]

    # A learner device sees family settings and its own record — not a sibling's.
    if principal.learner_id:
        rows = [
            row
            for row in rows
            if row.get("learnerId") in (None, principal.learner_id)
        ]

    latest = rows[-1]["serverSeq"] if rows else await counters.current(db, family_id)
    return ChangesOut(
        cursor=latest,
        docs=[_as_sync_doc(row) for row in rows],
        hasMore=has_more,
    )
