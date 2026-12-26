"""Group rooms for Rebus Rush: short-lived, and every change atomic.

Every write that two players could race (joining the last seat, answering the
same puzzle) is one conditional update, so the database decides who got there
first rather than two requests reading, thinking and writing over each other.
"""

from __future__ import annotations

from typing import Any
from uuid import uuid4

from motor.motor_asyncio import AsyncIOMotorDatabase
from pymongo.errors import DuplicateKeyError

from app import rebus_room as rules

COLLECTION = "rebus_rooms"
STATS = "rebus_group_stats"


def _col(db: AsyncIOMotorDatabase):
    return db[COLLECTION]


async def get(db: AsyncIOMotorDatabase, code: str) -> dict[str, Any] | None:
    return await _col(db).find_one({"_id": code})


def _player(*, name: str, avatar: str, user_id: str | None, token: str, now_ms: int) -> dict[str, Any]:
    return {
        "pid": f"p_{uuid4().hex[:10]}",
        "name": name,
        "avatar": avatar,
        "userId": user_id,
        "tokenHash": rules.hash_token(token),
        "joinedMs": now_ms,
        "seenMs": now_ms,
        "score": 0,
        "solved": 0,
        "doneMs": None,
    }


async def create(
    db: AsyncIOMotorDatabase,
    *,
    host_user_id: str,
    settings: dict[str, Any],
    name: str,
    avatar: str,
    now_ms: int,
    extra: dict[str, Any] | None = None,
) -> tuple[dict[str, Any], str]:
    """`extra` is what a room for two already knows about its other player (see `routers/play.py`)."""
    token = rules.new_token()
    host = _player(name=name, avatar=avatar, user_id=host_user_id, token=token, now_ms=now_ms)
    for _ in range(10):
        room = {
            "_id": rules.make_code(),
            "hostPid": host["pid"],
            "status": "lobby",
            "locked": False,
            "createdMs": now_ms,
            "expiresAt": _expires(now_ms),
            "settings": settings,
            "players": [host],
            "requests": [],
            "puzzles": [],
            "index": 0,
            "puzzleStartMs": 0,
            "endedMs": None,
            "results": [],
            "seed": uuid4().hex,
            **(extra or {}),
        }
        try:
            await _col(db).insert_one(room)
            return room, token
        except DuplicateKeyError:
            continue  # a code collision: draw another
    raise RuntimeError("Could not find a free room code.")


def _expires(now_ms: int):
    from datetime import UTC, datetime

    return datetime.fromtimestamp((now_ms + rules.ROOM_LIFETIME_MS) / 1000, tz=UTC)


#: Most people who may be waiting at the door of one room at once.
MAX_REQUESTS = 10
#: A request not heard from for this long is a child who closed the page, not someone waiting.
REQUEST_STALE_MS = rules.REQUEST_FRESH_MS


async def join(
    db: AsyncIOMotorDatabase, code: str, *, name: str, avatar: str, user_id: str | None, now_ms: int
) -> tuple[str, dict[str, Any] | None, str]:
    """Ask for a seat. The host decides: this only puts a request at the door.

    Returns (outcome, room, token): outcome is "ok" or why not. The token names
    the request now and the seat once the host accepts, so the same device
    carries on without joining a second time.
    """
    room = await get(db, code)
    if not room or room["status"] == "closed":
        return "not_found", None, ""
    token = rules.new_token()
    player = _player(name=name, avatar=avatar, user_id=user_id, token=token, now_ms=now_ms)
    fresh = now_ms - REQUEST_STALE_MS
    updated = await _col(db).find_one_and_update(
        {
            "_id": code,
            "status": "lobby",
            "locked": False,
            "players.name": {"$ne": name},
            "requests": {"$not": {"$elemMatch": {"name": name, "seenMs": {"$gte": fresh}}}},
            "$expr": {"$lt": [{"$size": {"$ifNull": ["$requests", []]}}, MAX_REQUESTS]},
        },
        {"$push": {"requests": player}},
        return_document=True,
    )
    if updated:
        return "ok", updated, token
    # Say why: the most useful refusal first.
    room = await get(db, code) or room
    if room["status"] != "lobby":
        return "started", room, ""
    if room["locked"]:
        return "locked", room, ""
    if any(p["name"] == name for p in room["players"]) or any(r["name"] == name and r["seenMs"] >= fresh for r in room.get("requests", [])):
        return "name_taken", room, ""
    return "full", room, ""


async def accept(db: AsyncIOMotorDatabase, code: str, pid: str) -> str:
    """Move a request into the players. Returns "ok", "gone" (no such request) or "full"."""
    room = await get(db, code)
    request = next((r for r in (room or {}).get("requests", []) if r["pid"] == pid), None)
    if not room or not request or room["status"] != "lobby":
        return "gone"
    limit = int(room["settings"]["maxPlayers"])
    done = await _col(db).update_one(
        {
            "_id": code,
            "status": "lobby",
            "requests.pid": pid,
            "players.name": {"$ne": request["name"]},
            "$expr": {"$lt": [{"$size": "$players"}, limit]},
        },
        {"$push": {"players": request}, "$pull": {"requests": {"pid": pid}}},
    )
    if done.modified_count:
        return "ok"
    room = await get(db, code) or room
    if not any(r["pid"] == pid for r in room.get("requests", [])):
        return "gone"
    return "full"


async def decline(db: AsyncIOMotorDatabase, code: str, pid: str) -> None:
    await _col(db).update_one({"_id": code}, {"$pull": {"requests": {"pid": pid}}})


def request_of(room: dict[str, Any], token: str | None) -> dict[str, Any] | None:
    """The request this token holds, while the host has not yet answered."""
    if not token:
        return None
    wanted = rules.hash_token(token)
    return next((r for r in room.get("requests", []) if r["tokenHash"] == wanted), None)


async def touch_request(db: AsyncIOMotorDatabase, code: str, pid: str, now_ms: int) -> None:
    await _col(db).update_one({"_id": code, "requests.pid": pid}, {"$set": {"requests.$.seenMs": now_ms}})


def seat_of(room: dict[str, Any], token: str | None) -> dict[str, Any] | None:
    if not token:
        return None
    wanted = rules.hash_token(token)
    return next((p for p in room["players"] if p["tokenHash"] == wanted), None)


async def touch(db: AsyncIOMotorDatabase, code: str, pid: str, now_ms: int) -> None:
    await _col(db).update_one({"_id": code, "players.pid": pid}, {"$set": {"players.$.seenMs": now_ms}})


async def settle(db: AsyncIOMotorDatabase, code: str, now_ms: int) -> dict[str, Any] | None:
    """Apply whatever time has done to the room, and return it."""
    await settle_lobby(db, code, now_ms)
    for _ in range(6):
        room = await get(db, code)
        if not room:
            return None
        change = rules.tick(room, now_ms)
        if change is None:
            return room
        # Guarded by where the room was, so two pollers cannot both record the same ending.
        done = await _col(db).update_one(
            {
                "_id": code,
                "status": "playing",
                "index": room["index"],
                "endedMs": room["endedMs"],
                "results": {"$size": len(room["results"])},
            },
            {"$set": change},
        )
        if done.modified_count and change["status"] == "finished":
            await count(db, now_ms, gamesFinished=1)
    return await get(db, code)


def _playing(now_ms: int, puzzles: list[dict[str, Any]]) -> dict[str, Any]:
    """What starting a game sets, however it was started."""
    return {
        "status": "playing",
        "locked": True,
        "requests": [],
        "puzzles": puzzles,
        "index": 0,
        "puzzleStartMs": now_ms + rules.COUNTDOWN_MS,
        "endedMs": None,
        "results": [],
    }


async def start(db: AsyncIOMotorDatabase, code: str, *, puzzles: list[dict[str, Any]], now_ms: int) -> dict[str, Any] | None:
    return await _col(db).find_one_and_update(
        {"_id": code, "status": "lobby"},
        {"$set": _playing(now_ms, puzzles)},
        return_document=True,
    )


async def sit_and_start(
    db: AsyncIOMotorDatabase, code: str, *, user_id: str, learner_id: str, name: str, avatar: str, now_ms: int
) -> tuple[dict[str, Any] | None, str]:
    """The second player of a room for two says yes: they sit down and the game begins, in one step."""
    token = rules.new_token()
    player = _player(name=name, avatar=avatar, user_id=user_id, token=token, now_ms=now_ms)
    room = await _col(db).find_one_and_update(
        {"_id": code, "status": "lobby", "players": {"$size": 1}},
        {"$push": {"players": player, "learners": learner_id}, "$set": _playing(now_ms, [])},
        return_document=True,
    )
    return room, token


async def answer_later(db: AsyncIOMotorDatabase, code: str) -> None:
    await _col(db).update_one({"_id": code, "status": "lobby"}, {"$set": {"asked.answer": "later"}})


async def propose(db: AsyncIOMotorDatabase, code: str, *, pid: str, settings: dict[str, Any]) -> dict[str, Any] | None:
    """One player would like another game. None when the other player asked first."""
    return await _col(db).find_one_and_update(
        {"_id": code, "status": "finished", "$or": [{"next": None}, {"next.pid": pid}]},
        {"$set": {"next": {"pid": pid, "settings": settings}}},
        return_document=True,
    )


async def play_next(db: AsyncIOMotorDatabase, code: str, *, pid: str, now_ms: int) -> dict[str, Any] | None:
    """The other player agrees: the proposed game begins with a clean score."""
    room = await get(db, code)
    proposed = (room or {}).get("next")
    if not proposed or proposed["pid"] == pid:
        return None
    return await _col(db).find_one_and_update(
        {"_id": code, "status": "finished", "next.pid": proposed["pid"], "players": {"$size": 2}},
        {
            "$set": {
                **_playing(now_ms, []),
                "settings": proposed["settings"],
                "next": None,
                "seed": uuid4().hex,
                "expiresAt": _expires(now_ms),
                "players.$[].score": 0,
                "players.$[].solved": 0,
                "players.$[].doneMs": None,
            }
        },
        return_document=True,
    )


async def claim(
    db: AsyncIOMotorDatabase, code: str, *, pid: str, index: int, hints: int, now_ms: int, points: int
) -> dict[str, Any] | None:
    """The first correct claim on the live puzzle wins it. Anyone later finds it already ended."""
    room = await get(db, code)
    if not room:
        return None
    return await _col(db).find_one_and_update(
        {
            "_id": code,
            "status": "playing",
            "index": index,
            "endedMs": None,
            "puzzleStartMs": {"$lte": now_ms},
            "players.pid": pid,
        },
        {
            "$set": {"endedMs": now_ms},
            "$push": {
                "results": {
                    "index": index,
                    "winnerPid": pid,
                    "points": points,
                    "hints": hints,
                    "atMs": max(0, now_ms - room["puzzleStartMs"]),
                }
            },
            "$inc": {"players.$[w].score": points, "players.$[w].solved": 1},
        },
        array_filters=[{"w.pid": pid}],
        return_document=True,
    )


async def set_locked(db: AsyncIOMotorDatabase, code: str, locked: bool) -> None:
    await _col(db).update_one({"_id": code, "status": "lobby"}, {"$set": {"locked": locked}})


async def remove_player(db: AsyncIOMotorDatabase, code: str, pid: str) -> None:
    await _col(db).update_one({"_id": code}, {"$pull": {"players": {"pid": pid}}})


async def set_host(db: AsyncIOMotorDatabase, code: str, pid: str) -> None:
    await _col(db).update_one({"_id": code}, {"$set": {"hostPid": pid}})


async def close(db: AsyncIOMotorDatabase, code: str, reason: str | None = None) -> None:
    await _col(db).update_one(
        {"_id": code}, {"$set": {"status": "closed", "players": [], "puzzles": [], "closedReason": reason}}
    )


async def settle_lobby(db: AsyncIOMotorDatabase, code: str, now_ms: int) -> None:
    """A host who closed the screen without pressing Leave: pass hosting on, or close the room.

    Guarded by who the host was, so two pollers cannot both act on the same departure.
    """
    room = await get(db, code)
    if not room:
        return
    change = rules.lobby_host_change(room, now_ms)
    if change is None:
        return
    what, pid = change
    guard = {"_id": code, "status": "lobby", "hostPid": room["hostPid"]}
    if what == "host":
        await _col(db).update_one(guard, {"$set": {"hostPid": pid}})
    else:
        await _col(db).update_one(
            guard, {"$set": {"status": "closed", "players": [], "puzzles": [], "closedReason": rules.HOST_LEFT}}
        )


async def rematch(db: AsyncIOMotorDatabase, code: str, *, now_ms: int) -> dict[str, Any] | None:
    """Back to the lobby with the same people, scores cleared and a new seed."""
    return await _col(db).find_one_and_update(
        {"_id": code, "status": "finished"},
        {
            "$set": {
                "status": "lobby",
                "locked": False,
                "puzzles": [],
                "index": 0,
                "endedMs": None,
                "results": [],
                "seed": uuid4().hex,
                "expiresAt": _expires(now_ms),
                "players.$[].score": 0,
                "players.$[].solved": 0,
                "players.$[].doneMs": None,
            }
        },
        return_document=True,
    )


async def progress(
    db: AsyncIOMotorDatabase, code: str, *, pid: str, answered: int, first_try: int, done: bool, total: int, now_ms: int
) -> dict[str, Any] | None:
    """Record how far a player has got in a skill race.

    Counts only move forward (`$max`), so a late or repeated report from a
    flaky connection cannot take a score back. Nothing is accepted before the
    countdown ends or after the race is over, and a count can never pass the
    round's length.
    """
    answered = min(answered, total)
    first_try = min(first_try, answered)
    update: dict[str, Any] = {"$max": {"players.$[w].solved": answered, "players.$[w].score": first_try}}
    if done or answered >= total:
        # The first report of being done sets the finishing time; later ones leave it.
        await _col(db).update_one(
            {"_id": code, "status": "playing", "puzzleStartMs": {"$lte": now_ms}},
            {"$set": {"players.$[w].doneMs": now_ms}},
            array_filters=[{"w.pid": pid, "w.doneMs": None}],
        )
    return await _col(db).find_one_and_update(
        {"_id": code, "status": "playing", "puzzleStartMs": {"$lte": now_ms}, "players.pid": pid},
        update,
        array_filters=[{"w.pid": pid}],
        return_document=True,
    )


# ---- Reporting: anonymous daily counters. A room is deleted after two hours, so
# ---- what the owner can learn about group play has to be counted as it happens.
# ---- Only numbers are kept: no names, codes, answers or anything about a person.

COUNTERS = (
    "roomsOpened",
    "requests",
    "seatsKoda",
    "seatsGuest",
    "gamesStarted",
    "playersStarted",
    "gamesFinished",
    "rematches",
    "askedGrownUp",
    "skillRoomsOpened",
    "skillGamesStarted",
)


def _day(now_ms: int) -> str:
    from datetime import UTC, datetime

    return datetime.fromtimestamp(now_ms / 1000, tz=UTC).strftime("%Y-%m-%d")


async def count(db: AsyncIOMotorDatabase, now_ms: int, **by: int) -> None:
    """Add to today's counters. Never raises: counting must not break a game."""
    known = {k: v for k, v in by.items() if k in COUNTERS and v}
    if not known:
        return
    try:
        await db[STATS].update_one({"_id": _day(now_ms)}, {"$inc": known}, upsert=True)
    except Exception:  # noqa: BLE001 - a lost count is better than a failed join
        return


async def report(db: AsyncIOMotorDatabase, now_ms: int, days: int) -> list[dict[str, Any]]:
    """One row per day, oldest first, with zeros for quiet days, for the last `days` days."""
    from datetime import UTC, datetime, timedelta

    today = datetime.fromtimestamp(now_ms / 1000, tz=UTC).date()
    wanted = [(today - timedelta(days=i)).isoformat() for i in range(days - 1, -1, -1)]
    found = {d["_id"]: d async for d in db[STATS].find({"_id": {"$in": wanted}})}
    return [{"day": day, **{c: int(found.get(day, {}).get(c, 0)) for c in COUNTERS}} for day in wanted]


async def mark_asked(db: AsyncIOMotorDatabase, code: str, pid: str) -> bool:
    """Note that this seat asked a grown-up to sign up, once. True the first time."""
    done = await _col(db).update_one(
        {"_id": code, "players": {"$elemMatch": {"pid": pid, "asked": {"$ne": True}}}},
        {"$set": {"players.$.asked": True}},
    )
    return done.modified_count > 0
