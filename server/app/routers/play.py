"""Play together, the easy way: tap a friend, pick a game, play.

A game here is an ordinary room for two, playing a lesson (`routers/group_rooms.py`)
or Rebus Rush (`routers/rebus_rooms.py`), that nobody has to describe: the names
come from who the children already are, the questions suit the younger one, and the friend is asked inside Koda instead of
being sent a code.

Who may play with whom:

* **A friend** — a pair both families said yes to.
* **Anyone of my age** — off until a parent turns it on for their child, and
  only with a child whose parent did too. Same age group, made-up names.
* **With a code** — a room as before, with a made-up name instead of choosing one.

There is no chat and no free text: a child can send a game, never a word.
"""

from __future__ import annotations

from typing import Annotated, Any
from uuid import uuid4

from fastapi import APIRouter, Header, Request

from app.deps import Db
from app.errors import AppError, Conflict, Forbidden, NotFound
from app.models.auth import Principal
from app.models.common import now
from app.models.play import AgainIn, AskFriendIn, GameIn
from app.repos import buddies, learners, play_asks
from app.repos import rebus_rooms as repo
from app.routers import group_rooms
from app.routers import rebus_rooms as rooms
from app.security.rate_limit import PLAY_ASK_PER_CHILD, limiter
from app.services import friend_identity, sharing

router = APIRouter(prefix="/play", tags=["play"])

#: The owner's switch for playing with someone new. A parent's own yes is needed as well.
MY_AGE_SWITCH = "group.myAge"
MY_AGE_RULE = "playMyAge"
#: Seconds between a child's checks for a friend asking: often with friends, rarely without.
CHECK_SECONDS = 10
CHECK_ALONE_SECONDS = 300
#: A child who asked is still there if their screen spoke within this long.
WAITING_MS = 30_000


async def _child(db: Db, p: Principal) -> dict[str, Any]:
    """The child playing. A grown-up's own session has no friends to ask."""
    row = await learners.by_id(db, p.learner_id, p.family_id) if p.learner_id and p.family_id else None
    if not row:
        raise Forbidden("Open a child's page to play with friends.", "child_only")
    return row


def _age(row: dict[str, Any] | None) -> int | None:
    year = (row or {}).get("birthYear")
    return now().year - year if isinstance(year, int) else None


def _youngest(*rows: dict[str, Any] | None) -> int | None:
    return min((age for row in rows if (age := _age(row)) is not None), default=None)


async def _friend(db: Db, learner_id: str, relationship_id: str) -> dict[str, str]:
    pair = await db.buddy_relationships.find_one(
        {"_id": relationship_id, "participants.learnerId": learner_id, "status": "accepted", "blockedBy": []}
    )
    if not pair:
        raise NotFound("That friend is not on your list any more.", "not_friends")
    return next(x for x in pair["participants"] if x["learnerId"] != learner_id)


async def _game(db: Db, p: Principal, game: GameIn, youngest: int | None) -> dict[str, Any]:
    """What a room for two needs to play this game, once it may be played at all."""
    if game.skill == rooms.REBUS:
        await rooms.check_switch(db, lesson=False)
        await rooms.check_parent(db, p)
        settings = {"game": rooms.REBUS, "skill": rooms.REBUS, **await rooms.rebus_settings(db, language=game.language, age=youngest)}
        # Said now, to the child who picks it, and not to the friend who says yes.
        await rooms.deal(db, settings, "")
    else:
        settings = await group_rooms.lesson_settings(
            db, p, skill_id=game.skill, lesson_id=game.lesson, language=game.language, youngest=youngest
        )
    return {**settings, "maxPlayers": 2}


async def _waiting_room(db: Db, code: str, now_ms: int) -> dict[str, Any] | None:
    """The room behind a note, while the child who asked is still looking at it."""
    room = await repo.get(db, code)
    if not room or room["status"] != "lobby" or not room["players"]:
        return None
    return room if now_ms - room["players"][0]["seenMs"] < WAITING_MS else None


async def _sit(db: Db, code: str, p: Principal, me: friend_identity.Identity) -> dict[str, Any] | None:
    waiting = await repo.get(db, code)
    if not waiting:
        return None
    lesson = rooms.rules.is_skill(waiting)
    await rooms.check_switch(db, lesson=lesson)
    now_ms = rooms._now_ms()
    room, token = await repo.sit_and_start(
        db, code, user_id=p.subject_id, learner_id=p.learner_id, name=me.name, avatar=me.avatar,
        puzzles=await rooms.deal(db, waiting["settings"], waiting["seed"]), now_ms=now_ms,
    )
    if not room:
        return None
    await repo.count(db, now_ms, seatsKoda=1, gamesStarted=1, skillGamesStarted=int(lesson), playersStarted=2)
    return {"playerToken": token, "room": rooms._view(room, room["players"][1], now_ms)}


@router.post("/ask", status_code=201)
async def ask_friend(body: AskFriendIn, db: Db, p: rooms.CanRead) -> dict[str, Any]:
    """Open a game and ask one friend to it."""
    mine = await _child(db, p)
    await limiter.hit(db, "play:ask", p.learner_id, PLAY_ASK_PER_CHILD)
    other = await _friend(db, p.learner_id, body.friend)
    me = await friend_identity.for_friends(db, p.family_id, p.learner_id)

    # They asked each other: that is already a yes.
    now_ms = rooms._now_ms()
    for ask in await play_asks.for_learner(db, p.learner_id):
        if ask["from"] == other["learnerId"] and await _waiting_room(db, ask["code"], now_ms):
            await rooms.check_parent(db, p)
            await play_asks.take(db, ask["_id"], to=p.learner_id)
            if seat := await _sit(db, ask["code"], p, me):
                return seat

    theirs = await learners.by_id(db, other["learnerId"], other["familyId"])
    settings = await _game(db, p, body, _youngest(mine, theirs))
    if await rooms.child_rule(db, other["familyId"], other["learnerId"], "groupPlayEnabled") is False:
        raise Conflict("Your friend cannot play with others right now.", "friend_off")
    friend = await friend_identity.for_friends(db, other["familyId"], other["learnerId"])
    seat = await group_rooms.open_game_room(
        db, p, settings, name=me.name, avatar=me.avatar,
        extra={
            "pair": "friend",
            "friendId": body.friend,
            "locked": True,
            "learners": [p.learner_id],
            "asked": {"name": friend.name, "avatar": friend.avatar, "answer": None},
        },
    )
    await play_asks.add(
        db, code=seat["room"]["code"], sender=p.learner_id, now_ms=now_ms, kind="friend", to=other["learnerId"],
        name=me.name, avatar=me.avatar, skill=settings["skill"],
    )
    return seat


@router.get("/asks")
async def waiting_for_me(db: Db, p: rooms.CanRead) -> dict[str, Any]:
    """Who is waiting for this child to play, and how soon to look again."""
    if not p.learner_id:
        return {"asks": [], "checkSeconds": CHECK_ALONE_SECONDS}
    now_ms = rooms._now_ms()
    found = await play_asks.for_learner(db, p.learner_id)
    if found and not await rooms._parent_allows(db, p):
        found = []
    asks = [
        {"id": x["_id"], "name": x["name"], "avatar": x["avatar"], "skill": x["skill"]}
        for x in found
        if await _waiting_room(db, x["code"], now_ms)
    ]
    has_friends = bool(asks) or await db.buddy_relationships.find_one(
        {"participants.learnerId": p.learner_id, "status": "accepted"}, {"_id": 1}
    )
    return {"asks": asks, "checkSeconds": CHECK_SECONDS if has_friends else CHECK_ALONE_SECONDS}


@router.post("/asks/{ask_id}/play")
async def say_yes(ask_id: str, db: Db, p: rooms.CanRead) -> dict[str, Any]:
    await _child(db, p)
    await rooms.check_parent(db, p)
    ask = await play_asks.take(db, ask_id, to=p.learner_id)
    me = await friend_identity.for_friends(db, p.family_id, p.learner_id)
    still_friends = ask and await buddies.relationship(db, ask["from"], p.learner_id)
    if ask and (still_friends or {}).get("status") == "accepted" and await _waiting_room(db, ask["code"], rooms._now_ms()):
        if seat := await _sit(db, ask["code"], p, me):
            return seat
    raise NotFound("Your friend has stopped waiting.", "ask_over")


@router.post("/asks/{ask_id}/later")
async def say_later(ask_id: str, db: Db, p: rooms.CanRead) -> dict[str, str]:
    ask = await play_asks.take(db, ask_id, to=p.learner_id) if p.learner_id else None
    if ask:
        await repo.answer_later(db, ask["code"])
    return {"status": "noted"}


async def _match(db: Db, p: Principal, mine: dict[str, Any], band: str, skill: str) -> dict[str, Any] | None:
    """The first child of this age group who is really waiting; the same game first."""
    waiting = await play_asks.waiting_in(db, band, p.learner_id)
    me = friend_identity.for_anyone(p.learner_id, mine.get("avatarSeed"))
    for ask in sorted(waiting, key=lambda x: x["skill"] != skill):
        known = await buddies.relationship(db, ask["from"], p.learner_id)
        if (known or {}).get("blockedBy") or not await _waiting_room(db, ask["code"], rooms._now_ms()):
            continue
        if await play_asks.take(db, ask["_id"]) and (seat := await _sit(db, ask["code"], p, me)):
            return seat
    return None


@router.post("/my-age", status_code=201)
async def play_my_age(body: GameIn, db: Db, p: rooms.CanRead) -> dict[str, Any]:
    """Play with another child of the same age group, or wait for one."""
    mine = await _child(db, p)
    if not await rooms._switch(db, MY_AGE_SWITCH):
        raise Forbidden("Playing with someone new is switched off.", "group_off")
    if await rooms.child_rule(db, p.family_id, p.learner_id, MY_AGE_RULE) is not True:
        raise Forbidden("A grown-up has not turned this on.", "my_age_off")
    ages = sharing.band_for(mine.get("birthYear"), now().year)
    if not ages:
        raise AppError(400, "age_unknown", "Ask a grown-up to add your birth year first.")
    await limiter.hit(db, "play:ask", p.learner_id, PLAY_ASK_PER_CHILD)
    settings = await _game(db, p, body, _age(mine))
    band = f"{ages[0]}-{ages[1]}"
    if seat := await _match(db, p, mine, band, body.skill):
        return seat
    me = friend_identity.for_anyone(p.learner_id, mine.get("avatarSeed"))
    seat = await group_rooms.open_game_room(
        db, p, settings, name=me.name, avatar=me.avatar,
        extra={"pair": "anyone", "locked": True, "learners": [p.learner_id]},
    )
    await play_asks.add(
        db, code=seat["room"]["code"], sender=p.learner_id, now_ms=rooms._now_ms(), kind="anyone", band=band,
        skill=settings["skill"],
    )
    return seat


@router.post("/open", status_code=201)
async def open_nearby(body: GameIn, db: Db, p: rooms.CanRead) -> dict[str, Any]:
    """A room to show to whoever is beside you: its code and picture to scan, and nothing to choose."""
    me, row = await _stranger(db, p)
    settings = await group_rooms.lesson_settings(
        db, p, skill_id=body.skill, lesson_id=body.lesson, language=body.language, youngest=_age(row)
    )
    return await group_rooms.open_game_room(db, p, settings, name=me.name, avatar=me.avatar)


async def _stranger(db: Db, p: Principal) -> tuple[friend_identity.Identity, dict[str, Any] | None]:
    """A signed-in player as people in a coded room see them."""
    row = await learners.by_id(db, p.learner_id, p.family_id) if p.learner_id and p.family_id else None
    return friend_identity.for_anyone(p.learner_id or p.subject_id, (row or {}).get("avatarSeed")), row


@router.post("/join/{code}")
async def join_nearby(code: str, db: Db, p: rooms.CanRead, request: Request) -> dict[str, Any]:
    """Knock at a coded room as yourself, with nothing to choose. The host still lets you in."""
    me, _ = await _stranger(db, p)
    for suffix in ("", " 2", " 3", " 4"):
        try:
            return await rooms.knock(code, me.name + suffix, me.avatar, db, request, p)
        except Conflict as taken:
            if taken.code != "name_taken":
                raise
    raise Conflict("Someone already has that name. Try again.", "name_taken")


@router.post("/rooms/{code}/again")
async def play_again(
    code: str, body: AgainIn, db: Db, p: rooms.CanRead, x_player_token: Annotated[str | None, Header()] = None
) -> dict[str, Any]:
    """Another game with the same friend. One of them proposes, the other's tap starts it."""
    now_ms = rooms._now_ms()
    room, me = await rooms._seat(db, code, x_player_token, now_ms)
    if not room.get("pair") or room["status"] != "finished":
        raise Conflict("The game is not over yet.", "not_finished")
    if len(room["players"]) < 2:
        raise Conflict("Your friend has left.", "friend_left")
    settings = room["settings"]
    if body.game:
        settings = await _game(db, p, body.game, await _youngest_in(db, room))
    else:
        await rooms.check_parent(db, p)

    def seen(fresh: dict[str, Any]) -> dict[str, Any]:
        return rooms._view(fresh, repo.seat_of(fresh, x_player_token) or me, now_ms)

    proposed = room.get("next")
    agrees = proposed and proposed["pid"] != me["pid"] and (not body.game or proposed["settings"]["skill"] == body.game.skill)
    if not agrees:
        if waiting := await repo.propose(db, room["_id"], pid=me["pid"], settings=settings):
            return seen(waiting)
        # The other one proposed first: theirs is played.
    latest = await repo.get(db, room["_id"]) or room
    proposed = latest.get("next")
    if proposed and proposed["pid"] != me["pid"]:
        seed = uuid4().hex
        puzzles = await rooms.deal(db, proposed["settings"], seed)
        if started := await repo.play_next(db, room["_id"], proposed=proposed, seed=seed, puzzles=puzzles, now_ms=now_ms):
            await repo.count(db, now_ms, rematches=1)
            return seen(started)
        latest = await repo.get(db, room["_id"]) or latest
    return seen(latest)


async def _youngest_in(db: Db, room: dict[str, Any]) -> int | None:
    """The younger of the two playing. The room keeps who they are for this alone, and never shows it."""
    rows = await db.learners.find({"_id": {"$in": room["learners"]}}, {"birthYear": 1}).to_list(length=2)
    return _youngest(*rows)
