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


CLIP = "a" * 64


def _checked(draft: dict) -> dict:
    """Every item marked OK and given a voice, as a finished stop is."""
    d = copy.deepcopy(draft)
    d["soundsOk"] = True
    d["soundAudio"] = {x: CLIP for x in d["sounds"]}
    for w in d["words"] + d["build"]:
        w["ok"] = True
        w["audio"] = CLIP
    for s in d["sentences"]:
        s["ok"] = True
        s["audio"] = CLIP
    if d.get("meet"):
        d["meet"]["ok"] = True
        if d["meet"].get("word"):
            d["meet"]["word"]["audio"] = CLIP
    return d


GROUP_1 = ["ka", "kha", "ca", "cha", "check-1"]


def test_the_seed_spells_every_word_with_its_tiles_and_uses_pictures_koda_has():
    from app.routers.khmer_path import problems

    ids = [s["id"] for s in SEED]
    assert ids[:5] == GROUP_1 and len(ids) == 174  # the Grade 1 book: letters, vowel signs, lessons and a check per unit
    for stop in SEED:
        if not any(stop["draft"].get(k) for k in ("meet", "sounds", "words", "sentences", "build")):
            continue  # a unit's check, still to be written
        found = problems(_checked(stop["draft"]))
        assert found == [], (stop["id"], found)


async def test_the_seed_is_created_once_and_never_overwrites_an_edit(db):
    assert await repo.ensure_seed(db, SEED, "system") == 174
    edited = _checked(SEED[0]["draft"])
    await repo.save_draft(db, "ka", edited, "u_reader")
    assert await repo.ensure_seed(db, SEED, "system") == 0
    assert (await repo.get(db, "ka"))["draft"]["soundsOk"] is True


async def test_a_stop_from_before_letters_had_meeting_content_gets_it_once(db):
    old = copy.deepcopy(SEED[0]["draft"])
    old.pop("meet")
    await repo.save_draft(db, "ka", old, "u_reader")
    await repo.ensure_seed(db, SEED, "system")
    meet = (await repo.get(db, "ka"))["draft"]["meet"]
    assert meet["word"]["text"] == "កង្កែប" and meet["ok"] is False
    # An editor's own meeting content is kept.
    mine = {**old, "meet": {**meet, "help": {"en": {"hint": "my hint"}}}}
    await repo.save_draft(db, "ka", mine, "u_reader")
    await repo.ensure_seed(db, SEED, "system")
    assert (await repo.get(db, "ka"))["draft"]["meet"]["help"]["en"]["hint"] == "my hint"


def test_a_photo_must_be_in_the_library_and_voices_are_optional():
    from app.routers.khmer_path import problems

    d = _checked(SEED[0]["draft"])
    d["words"][0]["audio"] = None  # voices come later: not needed to publish
    d["words"][1]["picture"] = "photo-" + "b" * 64
    assert problems(d, {"b" * 64}) == ["A picture is missing from the library. Choose it again."]
    assert problems(d) == []
    assert problems(_checked(SEED[0]["draft"])) == []


async def test_an_editor_checks_items_and_only_the_owner_publishes_a_fully_checked_stop(client, db):
    await repo.ensure_seed(db, SEED, "system")
    editor = await _login(client, db, "teacher@example.com", platform_role="creator")
    owner = await _login(client, db, "owner@example.com", platform_role="core")

    listed = (await client.get("/khmer-path/studio/stops", headers=editor)).json()
    assert set(GROUP_1) <= {s["id"] for s in listed["stops"]}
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
    help_en = {"meaning": "island", "sayAs": "kaoh", "hint": "", "audio": None}
    old_fields = {"km": "កោះ", "say": "kaoh", "en": "island"}
    assert live[0]["words"][0] == {
        "text": "កោះ",
        "help": {"en": help_en},
        "picture": "island",
        "audio": CLIP,
        "tiles": ["ក", "ោះ"],
        **old_fields,
    }
    assert "ok" not in live[0]["meet"] and "ok" not in live[0]["meet"]["word"]
    assert live[0]["meet"]["word"]["km"] == "កង្កែប" and live[0]["soundAudio"]

    # Editing a live stop changes nothing for children until it is published again.
    changed = _checked(SEED[0]["draft"])
    changed["words"][0]["en"] = "an island"
    r = await client.put("/khmer-path/studio/stops/ka", headers=editor, json=changed)
    assert r.json()["changed"] is True
    live = (await client.get("/khmer-path/stops", headers=editor)).json()["stops"]
    assert live[0]["words"][0]["en"] == "island"


async def test_a_meeting_publishes_its_other_key_words(client, db):
    await repo.ensure_seed(db, SEED, "system")
    owner = await _login(client, db, "owner@example.com", platform_role="core")
    draft = _checked(SEED[0]["draft"])
    draft["meet"]["more"] = [
        {"text": "កាត", "help": {}, "picture": None, "tiles": [], "audio": CLIP},
        {"text": "កូន", "help": {}, "picture": "island", "tiles": []},
    ]
    assert (await client.put("/khmer-path/studio/stops/ka", headers=owner, json=draft)).status_code == 200
    assert (await client.post("/khmer-path/studio/stops/ka/publish", headers=owner)).status_code == 200
    live = (await client.get("/khmer-path/stops", headers=owner)).json()["stops"]
    more = live[0]["meet"]["more"]
    assert [w["text"] for w in more] == ["កាត", "កូន"]
    # A key word may have no picture.
    assert more[0]["picture"] is None and more[1]["picture"] == "island"
    assert live[0]["meet"]["word"]["text"] == "កង្កែប"


async def test_a_bad_draft_is_refused(client, db, signup_body):
    editor = await _login(client, db, "teacher@example.com", platform_role="creator")
    bad = {"sentences": [{"km": "ខោ ចៅ។", "choices": ["ចៅ", "ខែ"], "answer": "កក"}]}
    assert (await client.put("/khmer-path/studio/stops/check-1", headers=editor, json=bad)).status_code == 422
    assert (await client.put("/khmer-path/studio/stops/NOT_A_STOP", headers=editor, json={})).status_code == 400
    # A child's or parent's account cannot edit at all.
    tokens = (await client.post("/auth/signup", json=signup_body("parent@example.com"))).json()
    parent = {"Authorization": f"Bearer {tokens['accessToken']}"}
    assert (await client.get("/khmer-path/studio/stops", headers=parent)).status_code == 403


async def test_an_old_shape_body_is_saved_in_the_new_shape(client, db):
    editor = await _login(client, db, "shape@example.com", platform_role="creator")
    body = {"words": [{"km": "ខែ", "en": "moon", "ok": True}], "meet": {"symbol": "ក", "hint": "k", "word": None, "ok": True}}
    r = await client.put("/khmer-path/studio/stops/ka", headers=editor, json=body)
    assert r.status_code == 200, r.text
    draft = r.json()["draft"]
    assert draft["words"][0] == {
        "text": "ខែ",
        "help": {"en": {"meaning": "moon", "sayAs": "", "hint": "", "audio": None}},
        "tiles": [],
        "picture": None,
        "audio": None,
        "ok": True,
    }
    assert draft["symbol"] == "ក" and draft["meet"]["help"]["en"]["hint"] == "k"
    assert draft["title"] == {} and draft["kind"] == ""


async def test_a_help_meaning_keeps_its_own_voice_in_that_language(client, db):
    editor = await _login(client, db, "voice@example.com", platform_role="creator")
    clip = "c" * 64
    body = {"words": [{"text": "ខែ", "help": {"en": {"meaning": "moon", "audio": clip}, "fr": {"meaning": "lune"}}, "ok": False}]}
    r = await client.put("/khmer-path/studio/stops/ka", headers=editor, json=body)
    assert r.status_code == 200, r.text
    help_ = r.json()["draft"]["words"][0]["help"]
    assert help_["en"]["audio"] == clip and help_["fr"]["audio"] is None
    bad = {"words": [{"text": "ខែ", "help": {"en": {"meaning": "moon", "audio": "not-a-clip"}}, "ok": False}]}
    assert (await client.put("/khmer-path/studio/stops/ka", headers=editor, json=bad)).status_code == 422
