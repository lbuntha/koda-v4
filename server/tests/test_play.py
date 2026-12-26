"""Playing with a friend: asked inside Koda, no code, and only where both families agreed."""

import time

import pytest

from app import rebus_room as rules
from app.repos import buddies
from app.repos import rebus as puzzles_repo
from app.repos import skills as skills_repo
from app.routers import rebus_rooms
from app.skill_defaults import load_defaults
from tests.test_group_rooms import seat
from tests.test_rebus_rooms import SEED as REBUS_SEED
from tests.test_rebus_rooms import admin  # noqa: F401 - a fixture

GAME = {"skill": "number-merge", "lesson": "friends-of-ten"}
YEAR = time.gmtime().tm_year


@pytest.fixture
def clock(monkeypatch):
    now = {"ms": int(time.time() * 1000)}
    monkeypatch.setattr(rebus_rooms, "_now_ms", lambda: now["ms"])
    return now


@pytest.fixture
async def games(db, clock):
    for manifest in load_defaults():
        if manifest["id"] in ("number-merge", "sudoku", "addition"):
            await skills_repo.seed_default(db, manifest)
    await db.skill_registry.update_many({}, {"$set": {"status": "published"}})


async def child(client, signup_body, name, age=8):
    parent = (await client.post("/auth/signup", json=signup_body(f"{name.lower()}@example.com"))).json()
    grown = {"Authorization": f"Bearer {parent['accessToken']}"}
    row = (await client.post("/learners", headers=grown, json={"displayName": f"{name} Real", "birthYear": YEAR - age})).json()
    await client.patch(f"/leaderboard/friend-name/{row['id']}", headers=grown, json={"nickname": name})
    own = (await client.post(f"/auth/switch/{row['id']}", headers=grown)).json()
    return {"id": row["id"], "family": parent["familyId"], "headers": {"Authorization": f"Bearer {own['accessToken']}"}}


@pytest.fixture
async def kids(client, signup_body, games):
    return await child(client, signup_body, "Sokha"), await child(client, signup_body, "Rith")


async def befriend(db, one, two):
    pair = await buddies.ask(
        db, first={"learnerId": one["id"], "familyId": one["family"]},
        second={"learnerId": two["id"], "familyId": two["family"]}, invite_id="i", requested_by=None,
    )
    return pair["_id"]


async def rule(db, kid, **body):
    await db.docs.update_one(
        {"familyId": kid["family"], "kind": "childSettings", "key": kid["id"]}, {"$set": {"body": body}}, upsert=True
    )


async def ask(client, kid, friend, **over):
    return await client.post("/play/ask", headers=kid["headers"], json={**GAME, "friend": friend, **over})


async def asks(client, kid):
    return (await client.get("/play/asks", headers=kid["headers"])).json()


def code_of(res):
    return res.json()["error"]["code"]


async def test_a_friend_is_asked_and_one_tap_starts_the_game(client, db, kids):
    sokha, rith = kids
    friend = await befriend(db, sokha, rith)
    asked = await ask(client, sokha, friend)
    assert asked.status_code == 201, asked.text
    mine = asked.json()
    room = mine["room"]
    assert room["asked"]["name"] == "Rith" and room["asked"]["answer"] is None
    assert room["pair"] == "friend" and room["friendId"] == friend and room["players"][0]["name"] == "Sokha"

    waiting = (await asks(client, rith))["asks"]
    assert [(x["name"], x["skill"]) for x in waiting] == [("Sokha", "number-merge")]
    yes = await client.post(f"/play/asks/{waiting[0]['id']}/play", headers=rith["headers"])
    assert yes.status_code == 200, yes.text
    theirs = yes.json()["room"]
    assert theirs["status"] == "playing" and [p["name"] for p in theirs["players"]] == ["Sokha", "Rith"]
    # Nothing tells either phone who the other child really is.
    assert "Real" not in yes.text and sokha["id"] not in yes.text and rith["id"] not in yes.text
    assert (await asks(client, rith))["asks"] == []
    seen = (await client.get(f"/group/rooms/{room['code']}", headers=seat(mine["playerToken"]))).json()
    assert seen["status"] == "playing" and seen["seed"] == theirs["seed"]


async def test_later_is_told_kindly_and_a_child_who_left_is_not_joined(client, db, kids, clock):
    sokha, rith = kids
    friend = await befriend(db, sokha, rith)
    mine = (await ask(client, sokha, friend)).json()
    note = (await asks(client, rith))["asks"][0]
    await client.post(f"/play/asks/{note['id']}/later", headers=rith["headers"])
    seen = (await client.get(f"/group/rooms/{mine['room']['code']}", headers=seat(mine["playerToken"]))).json()
    assert seen["asked"]["answer"] == "later" and (await asks(client, rith))["asks"] == []

    await ask(client, sokha, friend)
    note = (await asks(client, rith))["asks"][0]
    clock["ms"] += 40_000
    assert (await asks(client, rith))["asks"] == []
    over = await client.post(f"/play/asks/{note['id']}/play", headers=rith["headers"])
    assert over.status_code == 404 and code_of(over) == "ask_over"


async def test_two_friends_who_ask_each_other_are_playing(client, db, kids):
    sokha, rith = kids
    friend = await befriend(db, sokha, rith)
    first = (await ask(client, sokha, friend)).json()
    second = (await ask(client, rith, friend)).json()
    assert second["room"]["code"] == first["room"]["code"] and second["room"]["status"] == "playing"


async def test_only_friends_both_families_and_both_parents_allow(client, db, kids):
    sokha, rith = kids
    friend = buddies.pair_id(sokha["id"], rith["id"])
    assert code_of(await ask(client, sokha, friend)) == "not_friends"
    await befriend(db, sokha, rith)
    assert code_of(await ask(client, sokha, friend, skill="addition", lesson="count-all")) == "group_unsupported"
    await rule(db, rith, groupPlayEnabled=False)
    assert code_of(await ask(client, sokha, friend)) == "friend_off"
    await rule(db, rith, groupPlayEnabled=True)
    await rule(db, sokha, groupPlayEnabled=False)
    assert code_of(await ask(client, sokha, friend)) == "parent_off"
    await rule(db, sokha, groupPlayEnabled=True)
    await ask(client, sokha, friend)
    note = (await asks(client, rith))["asks"][0]
    # Nobody else can answer, and a friendship that ended while waiting ends the ask.
    assert (await client.post(f"/play/asks/{note['id']}/play", headers=sokha["headers"])).status_code == 404
    await db.buddy_relationships.update_one({"_id": friend}, {"$set": {"status": "removed"}})
    assert (await client.post(f"/play/asks/{note['id']}/play", headers=rith["headers"])).status_code == 404


async def test_the_lesson_suits_the_younger_friend(client, db, signup_body, games):
    old, small = await child(client, signup_body, "Dara", 12), await child(client, signup_body, "Srey", 5)
    friend = await befriend(db, old, small)
    lessons = next(m for m in load_defaults() if m["id"] == "number-merge")["lessons"]
    room = (await ask(client, old, friend, lesson=lessons[-1]["id"])).json()["room"]
    chosen = next(x for x in lessons if x["id"] == room["settings"]["lesson"])
    assert chosen["ageBand"][0] <= 5 < lessons[-1]["ageBand"][0]


async def finish(client, code, tokens, clock):
    clock["ms"] += rules.COUNTDOWN_MS
    for token in tokens:
        res = await client.post(f"/group/rooms/{code}/progress", headers=seat(token), json={"answered": 50, "firstTry": 3, "done": True})
        assert res.status_code == 200, res.text


async def test_play_again_and_another_game_need_a_tap_from_each(client, db, kids, clock):
    sokha, rith = kids
    friend = await befriend(db, sokha, rith)
    mine = (await ask(client, sokha, friend)).json()
    theirs = (await ask(client, rith, friend)).json()
    code, tokens = mine["room"]["code"], (mine["playerToken"], theirs["playerToken"])

    async def again(kid, token, game=None):
        res = await client.post(f"/play/rooms/{code}/again", headers={**kid["headers"], **seat(token)}, json={"game": game})
        assert res.status_code == 200, res.text
        return res.json()

    await finish(client, code, tokens, clock)
    asked = await again(sokha, tokens[0])
    assert asked["status"] == "finished" and asked["next"] == {"mine": True, "skill": "number-merge"}
    assert (await again(sokha, tokens[0]))["status"] == "finished"  # Tapping twice is not two people.
    started = await again(rith, tokens[1])
    assert started["status"] == "playing" and started["seed"] != theirs["room"]["seed"]
    assert [p["solved"] for p in started["players"]] == [0, 0] and started["next"] is None

    await finish(client, code, tokens, clock)
    lesson = next(m for m in load_defaults() if m["id"] == "sudoku")["lessons"][0]["id"]
    offered = await again(rith, tokens[1], {"skill": "sudoku", "lesson": lesson})
    assert offered["next"] == {"mine": True, "skill": "sudoku"}
    started = await again(sokha, tokens[0])
    assert started["status"] == "playing" and started["settings"]["skill"] == "sudoku"

    await finish(client, code, tokens, clock)
    await client.post(f"/group/rooms/{code}/leave", headers=seat(tokens[1]))
    alone = await client.post(f"/play/rooms/{code}/again", headers={**sokha["headers"], **seat(tokens[0])}, json={})
    assert alone.status_code == 409 and code_of(alone) == "friend_left"


async def test_someone_my_age_needs_a_parents_yes_on_both_sides(client, db, signup_body, kids):
    sokha, rith = kids
    old = await child(client, signup_body, "Dara", 12)

    async def meet(kid):
        return await client.post("/play/my-age", headers=kid["headers"], json=GAME)

    assert code_of(await meet(sokha)) == "my_age_off"
    for kid in (sokha, rith, old):
        await rule(db, kid, playMyAge=True)
    first = (await meet(sokha)).json()["room"]
    assert first["status"] == "lobby" and first["pair"] == "anyone"
    # Another age group waits on its own; the same one meets, under made-up names.
    assert (await meet(old)).json()["room"]["status"] == "lobby"
    met = (await meet(rith)).json()["room"]
    assert met["status"] == "playing" and met["code"] == first["code"]
    assert not {"Sokha", "Rith"} & {p["name"] for p in met["players"]}


async def test_a_blocked_child_is_never_met(client, db, kids):
    sokha, rith = kids
    friend = await befriend(db, sokha, rith)
    await db.buddy_relationships.update_one({"_id": friend}, {"$set": {"status": "blocked", "blockedBy": [sokha["id"]]}})
    for kid in kids:
        await rule(db, kid, playMyAge=True)
        res = await client.post("/play/my-age", headers=kid["headers"], json=GAME)
        assert res.json()["room"]["status"] == "lobby"


async def test_a_coded_room_needs_no_name_or_look(client, kids):
    sokha, rith = kids
    opened = await client.post("/play/open", headers=sokha["headers"], json=GAME)
    assert opened.status_code == 201, opened.text
    room = opened.json()["room"]
    knocked = await client.post(f"/play/join/{room['code'].lower()}", headers=rith["headers"])
    assert knocked.status_code == 200, knocked.text
    assert knocked.json()["room"]["status"] == "pending"
    seen = (await client.get(f"/group/rooms/{room['code']}", headers=seat(opened.json()["playerToken"]))).json()
    assert len(seen["requests"]) == 1 and seen["requests"][0]["name"] not in ("Rith", "Rith Real")


async def test_how_often_to_look(client, db, kids):
    sokha, rith = kids
    assert (await asks(client, sokha))["checkSeconds"] == 300
    await befriend(db, sokha, rith)
    assert (await asks(client, sokha))["checkSeconds"] == 10


REBUS = {"skill": "rebus", "lesson": "mixed"}


@pytest.fixture
async def puzzles(client, db, admin):  # noqa: F811
    await puzzles_repo.ensure_seed(db, REBUS_SEED)
    for step, body in (("approve-all", {}), ("publish", {"note": "first"})):
        assert (await client.post(f"/rebus/studio/{step}", json=body, headers=admin)).status_code == 200


async def solve_all(client, code, token, clock):
    """Win every puzzle of the game from one seat, letting each answer be read."""
    clock["ms"] += rules.COUNTDOWN_MS
    room = (await client.get(f"/group/rooms/{code}", headers=seat(token))).json()
    while room["status"] == "playing":
        won = await client.post(f"/rebus/rooms/{code}/solve", headers=seat(token), json={"index": room["index"], "hints": 0})
        assert won.status_code == 200 and won.json()["won"], won.text
        clock["ms"] += rules.REVEAL_MS + rules.COUNTDOWN_MS
        room = (await client.get(f"/group/rooms/{code}", headers=seat(token))).json()
    return room


async def test_a_friend_is_asked_to_rebus_rush_and_can_play_it_again(client, db, kids, clock, puzzles):
    sokha, rith = kids
    friend = await befriend(db, sokha, rith)
    asked = await ask(client, sokha, friend, **REBUS)
    assert asked.status_code == 201, asked.text
    note = (await asks(client, rith))["asks"][0]
    assert note["skill"] == "rebus"
    yes = await client.post(f"/play/asks/{note['id']}/play", headers=rith["headers"])
    assert yes.status_code == 200, yes.text
    code, tokens = asked.json()["room"]["code"], (asked.json()["playerToken"], yes.json()["playerToken"])
    started = yes.json()["room"]
    assert started["status"] == "playing" and started["puzzle"]["answer"] and started["total"] == 5

    async def again(kid, token, game=None):
        res = await client.post(f"/play/rooms/{code}/again", headers={**kid["headers"], **seat(token)}, json={"game": game})
        assert res.status_code == 200, res.text
        return res.json()

    over = await solve_all(client, code, tokens[0], clock)
    assert over["status"] == "finished" and [p["solved"] for p in over["players"]] == [5, 0]
    assert (await again(sokha, tokens[0]))["next"] == {"mine": True, "skill": "rebus"}
    second = await again(rith, tokens[1])
    assert second["status"] == "playing" and second["puzzle"] and second["results"] == []

    # From Rebus Rush to a lesson and back, in the same room.
    await solve_all(client, code, tokens[1], clock)
    await again(sokha, tokens[0], GAME)
    assert (await again(rith, tokens[1]))["seed"]
    await finish(client, code, tokens, clock)
    await again(rith, tokens[1], REBUS)
    assert (await again(sokha, tokens[0]))["puzzle"]


async def test_rebus_rush_needs_its_switch_and_its_puzzles(client, db, kids):
    sokha, rith = kids
    friend = await befriend(db, sokha, rith)
    assert code_of(await ask(client, sokha, friend, **REBUS)) == "not_enough_puzzles"
    assert (await asks(client, rith))["asks"] == []
    await db.system_settings.update_one({"settingId": "rebus.group"}, {"$set": {"value": False}}, upsert=True)
    assert code_of(await ask(client, sokha, friend, **REBUS)) == "group_off"
