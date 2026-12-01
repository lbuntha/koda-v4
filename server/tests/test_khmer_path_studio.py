"""The Khmer Path's reading content: editors check each item, only the owner publishes."""

import copy
import json
from pathlib import Path

from app.repos import khmer_path as repo
from app.repos import users
from app.security import passwords

SEED = json.loads((Path(__file__).resolve().parents[1] / "app" / "khmer_path_seed.json").read_text())


async def _login(client, db, email, *, platform_role=None):
    await users.create(db, email, passwords.hash_password("123456"), platform_role=platform_role)
    tokens = (await client.post("/auth/login", json={"email": email, "password": "123456"})).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


def _checked(draft: dict) -> dict:
    d = copy.deepcopy(draft)
    d["soundsOk"] = True
    for w in d["words"] + d["build"]:
        w["ok"] = True
    for s in d["sentences"]:
        s["ok"] = True
    return d


def test_the_seed_spells_every_word_with_its_tiles_and_uses_pictures_koda_has():
    from app.routers.khmer_path import problems

    assert [s["id"] for s in SEED] == ["ka", "kha", "ca", "cha", "check-1"]
    for stop in SEED:
        found = problems(_checked(stop["draft"]))
        assert found == [], (stop["id"], found)


async def test_the_seed_is_created_once_and_never_overwrites_an_edit(db):
    assert await repo.ensure_seed(db, SEED, "system") == 5
    edited = _checked(SEED[0]["draft"])
    await repo.save_draft(db, "ka", edited, "u_reader")
    assert await repo.ensure_seed(db, SEED, "system") == 0
    assert (await repo.get(db, "ka"))["draft"]["soundsOk"] is True


async def test_an_editor_checks_items_and_only_the_owner_publishes_a_fully_checked_stop(client, db):
    await repo.ensure_seed(db, SEED, "system")
    editor = await _login(client, db, "teacher@example.com", platform_role="creator")
    owner = await _login(client, db, "owner@example.com", platform_role="core")

    listed = (await client.get("/khmer-path/studio/stops", headers=editor)).json()
    assert {s["id"] for s in listed["stops"]} == {"ka", "kha", "ca", "cha", "check-1"}
    assert "កោះ is not marked OK." in listed["problems"]["ka"]
    assert listed["canPublish"] is False
    assert (await client.get("/khmer-path/studio/stops", headers=owner)).json()["canPublish"] is True

    # Not checked yet: the owner cannot publish it either.
    r = await client.post("/khmer-path/studio/stops/ka/publish", headers=owner)
    assert r.status_code == 422

    # An editor marks everything OK, but cannot publish.
    r = await client.put("/khmer-path/studio/stops/ka", headers=editor, json=_checked(SEED[0]["draft"]))
    assert r.status_code == 200 and r.json()["changed"] is False
    assert (await client.post("/khmer-path/studio/stops/ka/publish", headers=editor)).status_code == 403

    r = await client.post("/khmer-path/studio/stops/ka/publish", headers=owner)
    assert r.status_code == 200 and r.json()["publishedRev"] == 1

    # Children get the frozen copy, without the editors' marks.
    live = (await client.get("/khmer-path/stops", headers=editor)).json()["stops"]
    assert [s["id"] for s in live] == ["ka"]
    assert live[0]["words"][0] == {"km": "កោះ", "say": "kaoh", "en": "island", "picture": "island", "tiles": ["ក", "ោះ"]}

    # Editing a live stop changes nothing for children until it is published again.
    changed = _checked(SEED[0]["draft"])
    changed["words"][0]["en"] = "an island"
    r = await client.put("/khmer-path/studio/stops/ka", headers=editor, json=changed)
    assert r.json()["changed"] is True
    live = (await client.get("/khmer-path/stops", headers=editor)).json()["stops"]
    assert live[0]["words"][0]["en"] == "island"


async def test_a_bad_draft_is_refused(client, db, signup_body):
    editor = await _login(client, db, "teacher@example.com", platform_role="creator")
    bad = {"sentences": [{"km": "ខោ ចៅ។", "choices": ["ចៅ", "ខែ"], "answer": "កក"}]}
    assert (await client.put("/khmer-path/studio/stops/check-1", headers=editor, json=bad)).status_code == 422
    assert (await client.put("/khmer-path/studio/stops/NOT_A_STOP", headers=editor, json={})).status_code == 400
    # A child's or parent's account cannot edit at all.
    tokens = (await client.post("/auth/signup", json=signup_body("parent@example.com"))).json()
    parent = {"Authorization": f"Bearer {tokens['accessToken']}"}
    assert (await client.get("/khmer-path/studio/stops", headers=parent)).status_code == 403
