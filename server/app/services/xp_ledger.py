"""XP as a sum of per-device counters, so no device can cancel another's.

XP used to be one running total per learner, sent whole by every device and
merged with ``max()``. That keeps an old tablet from rolling a child back, but
it loses XP whenever two devices both earn before syncing: phone 1,000 → 1,050
offline, tablet 1,000 → 1,030, and ``max`` keeps 1,050 — the tablet's 30 is gone.

Now each device keeps its own grow-only counter for each learner
(``xpDevice``, key ``<learner>:<device>``, body ``{total, days}``). Only that
device writes its key, so merging two copies of it is simply the larger of each
figure, and resending one can never count twice. A learner's XP is

    baseline + Σ counters

where the baseline (``xpBaseline``, server-written) is the XP they had before
counters existed. The server writes that sum back into the learner's
``progress`` document, so every reader of ``progress.xp`` stays right and other
devices hear about it on their next pull.
"""

from datetime import UTC, datetime
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.repos import counters
from app.repos import docs as docs_repo

#: How many days of per-day XP a counter keeps. Enough for "today" and the
#: weekly board; older days only add weight to every sync.
DAYS_KEPT = 35


def num(value: Any) -> int:
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return 0
    return max(0, int(value))


def _days(body: dict[str, Any]) -> dict[str, int]:
    raw = body.get("days")
    if not isinstance(raw, dict):
        return {}
    return {str(day): num(xp) for day, xp in raw.items() if isinstance(day, str) and len(day) == 10}


def merge_counter(existing: dict[str, Any], incoming: dict[str, Any]) -> dict[str, Any]:
    """Two copies of one device's counter: each figure only ever grows."""
    days = _days(existing)
    for day, xp in _days(incoming).items():
        days[day] = max(days.get(day, 0), xp)
    # Old days only add weight to every sync; `total` keeps their XP.
    keep = sorted(days)[-DAYS_KEPT:]
    merged = {
        "total": max(num(existing.get("total")), num(incoming.get("total"))),
        "days": {day: days[day] for day in keep},
    }
    legacy = max(num(existing.get("legacyXp")), num(incoming.get("legacyXp")))
    if legacy or "legacyXp" in existing or "legacyXp" in incoming:
        merged["legacyXp"] = legacy
    return merged


def learner_of(key: str) -> str:
    """The learner a counter belongs to: ``<learner>:<device>`` → learner."""
    return key.rsplit(":", 1)[0] if ":" in key else key


async def counters_for(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> list[dict[str, Any]]:
    """Every device's counter for one learner (bodies)."""
    prefix = f"{learner}:"
    rows = db.docs.find(
        {"familyId": family_id, "kind": "xpDevice", "deletedAt": None},
        {"key": 1, "body": 1},
    )
    return [row.get("body") or {} async for row in rows if str(row.get("key", "")).startswith(prefix)]


async def baseline_of(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> dict[str, Any] | None:
    row = await docs_repo.get(db, family_id, "xpBaseline", learner)
    if not row or row.get("deletedAt"):
        return None
    return row


async def total_for(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> int | None:
    """``baseline + Σ counters``, or ``None`` for a learner still on the old total."""
    base = await baseline_of(db, family_id, learner)
    if base is None:
        return None
    body = base.get("body") or {}
    return num(body.get("xp")) + sum(num(c.get("total")) for c in await counters_for(db, family_id, learner))


async def _write(
    db: AsyncIOMotorDatabase,
    family_id: str,
    kind: str,
    key: str,
    learner_id: str | None,
    body: dict[str, Any],
    existing: dict[str, Any] | None,
) -> None:
    await docs_repo.put(
        db,
        family_id=family_id,
        kind=kind,
        key=key,
        learner_id=learner_id,
        body=body,
        rev=(existing.get("rev", 0) if existing else 0) + 1,
        server_seq=await counters.next_seq(db, family_id),
        device_id="server",
    )


async def ensure_baseline(
    db: AsyncIOMotorDatabase,
    family_id: str,
    learner: str,
    learner_id: str | None,
    legacy_hint: int,
    first_day: str | None,
) -> None:
    """Create the learner's baseline once, and lift it for a late legacy device.

    The baseline is the larger of the progress record's XP (what the old
    ``max()`` merge had settled on) and the device's ``legacyXp`` — the XP it
    held, frozen, the first time it used counters. A device that never synced
    its old total therefore still brings it along, and no child goes down.
    """
    existing = await baseline_of(db, family_id, learner)
    if existing is None:
        progress = await docs_repo.get(db, family_id, "progress", learner)
        progress_xp = num(((progress or {}).get("body") or {}).get("xp"))
        since = first_day or datetime.now(UTC).date().isoformat()
        await _write(
            db, family_id, "xpBaseline", learner, learner_id,
            {"xp": max(progress_xp, legacy_hint), "since": since}, None,
        )
        return
    # Raised only past the *total*: a device that pulled a recent total while
    # still on the old build froze other devices' counters into its legacyXp,
    # and adding that again would count them twice. Below the total it is old news.
    total = await total_for(db, family_id, learner) or 0
    if legacy_hint > total:
        body = existing.get("body") or {}
        await _write(
            db, family_id, "xpBaseline", learner, learner_id,
            {**body, "xp": num(body.get("xp")) + legacy_hint - total}, existing,
        )


async def publish_total(db: AsyncIOMotorDatabase, family_id: str, learner: str) -> None:
    """Write the learner's XP into their ``progress`` record, if it changed.

    Only an existing record is touched: a body holding nothing but ``xp`` would
    replace a device's streak and counts with blanks when it is pulled.
    """
    total = await total_for(db, family_id, learner)
    if total is None:
        return
    progress = await docs_repo.get(db, family_id, "progress", learner)
    if not progress or progress.get("deletedAt"):
        return
    body = progress.get("body") or {}
    if num(body.get("xp")) == total:
        return
    await _write(
        db, family_id, "progress", learner, progress.get("learnerId"), {**body, "xp": total}, progress
    )


async def settle_progress_xp(
    db: AsyncIOMotorDatabase, family_id: str, learner: str, body: dict[str, Any]
) -> dict[str, Any]:
    """The XP a progress body is stored with, once the learner has counters.

    A device that knows about counters marks its body ``xpLedger`` and its XP is
    only a display copy: the server's sum replaces it. An older build of the app
    (still cached on some tablet) sends a plain total; anything it holds above
    the sum is XP it earned and never sent as a counter, so the baseline takes
    the difference rather than letting it vanish.
    """
    total = await total_for(db, family_id, learner)
    if total is None:
        return body
    if not body.get("xpLedger"):
        incoming = num(body.get("xp"))
        if incoming > total:
            base = await baseline_of(db, family_id, learner)
            assert base is not None
            base_body = base.get("body") or {}
            await _write(
                db, family_id, "xpBaseline", learner, base.get("learnerId"),
                {**base_body, "xp": num(base_body.get("xp")) + incoming - total}, base,
            )
            total = incoming
    return {**body, "xp": total}


async def day_totals(
    db: AsyncIOMotorDatabase, family_id: str, learner: str
) -> tuple[str | None, dict[str, int]]:
    """``(since, {day: xp})`` summed over a learner's devices — for the weekly board."""
    base = await baseline_of(db, family_id, learner)
    if base is None:
        return None, {}
    days: dict[str, int] = {}
    for counter in await counters_for(db, family_id, learner):
        for day, xp in _days(counter).items():
            days[day] = days.get(day, 0) + xp
    return str((base.get("body") or {}).get("since") or ""), days
