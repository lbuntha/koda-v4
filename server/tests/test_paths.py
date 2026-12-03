"""Language paths: courses, units and stops, for any language (docs/LANGUAGE_PATH_PLAN.md)."""

import json
from datetime import UTC, datetime
from pathlib import Path

from app.repos import paths as repo
from app.repos import users
from app.security import passwords

APP = Path(__file__).resolve().parents[1] / "app"
COURSES = json.loads((APP / "path_seed.json").read_text())
STOPS = json.loads((APP / "khmer_path_seed.json").read_text())


async def _login(client, db, email, *, platform_role=None):
    await users.create(db, email, passwords.hash_password("123456"), platform_role=platform_role)
    tokens = (await client.post("/auth/login", json={"email": email, "password": "123456"})).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


async def _seed(db):
    await repo.ensure_courses(db, COURSES["courses"])
    for course, units in COURSES["units"].items():
        await repo.ensure_units(db, course, units, "system")
    await repo.ensure_stops(db, "km", STOPS, "system")
    for course, stops in COURSES.get("stops", {}).items():
        await repo.ensure_stops(db, course, stops, "system")


def test_the_khmer_units_hold_every_seeded_stop_once():
    units = COURSES["units"]["km"]
    listed = [s for u in units for s in u["stops"]]
    assert len(units) == 30 and len(listed) == len(set(listed))
    assert set(listed) == {s["id"] for s in STOPS}
    assert all(u["tags"][0]["framework"] == "moeys" for u in units)


async def test_the_first_khmer_store_moves_in_once_even_after_the_seed_and_edits_after_it_are_kept(db):
    await db.khmer_path_stops.insert_one({"id": "ka", "draft": {"note": "old"}, "rev": 2, "published": {"rev": 2}})
    await repo.ensure_stops(db, "km", STOPS, "system")  # the seed got there first
    assert await repo.adopt_khmer_path_stops(db) == 1
    moved = await repo.get_stop(db, "km", "ka")
    assert moved["draft"]["note"] == "old" and moved["published"] == {"rev": 2}
    await repo.save_stop(db, "km", "ka", {"note": "new"}, "u_editor")
    assert await repo.adopt_khmer_path_stops(db) == 0
    assert (await repo.get_stop(db, "km", "ka"))["draft"]["note"] == "new"


async def test_children_get_the_course_index_then_one_unit_at_a_time(client, db):
    await _seed(db)
    child = await _login(client, db, "reader@example.com", platform_role="creator")
    owner = await _login(client, db, "owner@example.com", platform_role="core")

    index = (await client.get("/paths/courses", headers=child)).json()["courses"]
    assert [c["id"] for c in index] == ["km"]
    units = index[0]["units"]
    assert [u["id"] for u in units][:2] == ["km-u1", "km-u2"] and units[0]["stops"][:5] == ["ka", "kha", "ko", "kho", "ngo"]
    assert "draft" not in json.dumps(index)  # the index carries no content

    # A unit's content is only what is published.
    assert (await client.get("/paths/km/units/km-u1", headers=child)).json()["stops"] == []
    ka = (await repo.get_stop(db, "km", "ka"))["draft"]
    await repo.publish_stop(db, "km", "ka", {"steps": ka["steps"], "sounds": ["កា"]}, "owner")
    stops = (await client.get("/paths/km/units/km-u1", headers=child)).json()["stops"]
    assert [s["id"] for s in stops] == ["ka"] and stops[0]["steps"] == ["meet", "find", "write", "read", "spell"]

    # A vowel's symbol is in the index once published, so the path can draw it before its unit downloads.
    vaa = (await repo.get_stop(db, "km", "vaa"))["draft"]
    await repo.publish_stop(db, "km", "vaa", {"symbol": vaa["symbol"], "meet": vaa["meet"]}, "owner")
    await repo.set_unit_published(db, "km", "km-u9", True, "owner")
    u9 = next(u for u in (await client.get("/paths/courses", headers=child)).json()["courses"][0]["units"] if u["id"] == "km-u9")
    assert u9["symbols"] == {"vaa": "ា"}

    studio_courses = (await client.get("/paths/studio/courses", headers=owner)).json()
    assert [c["id"] for c in studio_courses["courses"]] == ["km", "en"] and studio_courses["canPublish"] is True
    assert (await client.get("/paths/studio/courses", headers=child)).json()["canPublish"] is False

    # The owner's studio sees every unit; an unknown unit or course is refused.
    assert len((await client.get("/paths/studio/km", headers=owner)).json()["units"]) == 30
    assert (await client.get("/paths/km/units/km-u99", headers=child)).status_code == 404
    assert (await client.get("/paths/xx/units/km-u1", headers=child)).status_code == 404


async def test_an_editor_adds_a_unit_and_only_the_owner_puts_it_live(client, db):
    await _seed(db)
    editor = await _login(client, db, "teacher@example.com", platform_role="creator")
    owner = await _login(client, db, "owner@example.com", platform_role="core")

    vowels = {
        "title": {"en": "Vowels 1", "km": "ស្រៈ ១"},
        "order": 9,
        "stops": ["aa", "i"],
        "tags": [{"framework": "cambridge", "stage": "1"}],
    }
    r = await client.put("/paths/studio/km/units/km-u9", headers=editor, json=vowels)
    assert r.status_code == 200 and r.json()["published"] is False
    assert r.json()["ages"] is None  # no age range: every age
    # Who the unit is for, [from, to]: saved as given, and never backwards.
    assert (await client.put("/paths/studio/km/units/km-u9", headers=editor, json={**vowels, "ages": [9, 6]})).status_code == 422
    r = await client.put("/paths/studio/km/units/km-u9", headers=editor, json={**vowels, "ages": [5, 8]})
    assert r.status_code == 200 and r.json()["ages"] == [5, 8]
    assert "km-u9" not in [u["id"] for u in (await client.get("/paths/courses", headers=editor)).json()["courses"][0]["units"]]

    assert (await client.post("/paths/studio/km/units/km-u9/publish", headers=editor)).status_code == 403
    # Not while its stops are drafts: children read only published stops.
    r = await client.post("/paths/studio/km/units/km-u9/publish", headers=owner)
    assert r.status_code == 422 and "2 of its stops are not live yet: aa, i." in r.json()["error"]["message"]
    for stop_id in ("aa", "i"):
        live = {"published": {"rev": 1, "sounds": ["កា"]}}
        first = {"updatedAt": datetime.now(UTC)}
        await db.path_stops.update_one({"course": "km", "id": stop_id}, {"$set": live, "$setOnInsert": first}, upsert=True)
    assert (await client.post("/paths/studio/km/units/km-u9/publish", headers=owner)).status_code == 200
    assert "km-u9" in [u["id"] for u in (await client.get("/paths/courses", headers=editor)).json()["courses"][0]["units"]]

    # A stop belongs to one unit only.
    clash = {**vowels, "stops": ["aa", "ka"]}
    await client.put("/paths/studio/km/units/km-u10", headers=editor, json=clash)
    r = await client.post("/paths/studio/km/units/km-u10/publish", headers=owner)
    assert r.status_code == 422 and "km-u1" in r.json()["error"]["message"]

    # Stops in a new unit are edited and published the same way, in any course.
    r = await client.put("/paths/studio/km/stops/aa", headers=editor, json={"steps": ["meet", "find", "write"], "sounds": ["កា"]})
    assert r.status_code == 200
    listed = (await client.get("/paths/studio/km/units/km-u9/stops", headers=editor)).json()
    assert [s["id"] for s in listed["stops"]] == ["aa", "i"]
    assert listed["problems"]["aa"] == ["The sounds are not marked OK.", "The Meet step is on, but there is nothing to meet."]
    assert (await client.put("/paths/studio/km/stops/aa", headers=editor, json={"steps": ["dance"]})).status_code == 422
    assert (await client.put("/paths/studio/BAD/units/km-u9", headers=editor, json=vowels)).status_code == 400


async def test_a_grown_seed_reaches_only_what_nobody_has_edited(db):
    await _seed(db)
    edited = await repo.save_stop(db, "km", "kha", {"note": "mine"}, "u_editor")
    assert edited["draft"] == {"note": "mine"}
    grown = [{**s, "draft": {**s["draft"], "note": "grown"}} for s in STOPS if s["id"] in ("ka", "kha")]
    assert await repo.refresh_untouched_stops(db, "km", grown) == 1
    assert (await repo.get_stop(db, "km", "ka"))["draft"]["note"] == "grown"
    assert (await repo.get_stop(db, "km", "kha"))["draft"] == {"note": "mine"}

    units = COURSES["units"]["km"]
    await repo.save_unit(db, "km", "km-u10", {"title": {"en": "Unit 10"}, "order": 10, "stops": [], "tags": []}, "u_editor")
    row = await repo.get_unit(db, "km", "km-u10")
    await db.path_units.update_one({"id": "km-u10"}, {"$set": {"createdAt": row["updatedAt"]}})  # made, never saved again
    assert await repo.refresh_untouched_units(db, "km", units) == 1
    assert (await repo.get_unit(db, "km", "km-u10"))["stops"][:2] == ["g1l027", "g1l028"]


def test_the_grade_1_course_follows_the_book():
    units = COURSES["units"]["km"]
    assert len(units) == 30 and units[8]["title"]["en"] == "Vowel signs" and len(units[8]["stops"]) == 24
    by = {s["id"]: s["draft"] for s in STOPS}
    assert by["g1l040"]["symbol"] == "កក" and by["g1l040"]["steps"] == ["meet", "read", "spell"]
    assert by["g1l101"]["steps"] == ["read", "sentence"] and by["g1l101"]["symbol"] == "គ្រូ"
    for s in STOPS:
        for w in s["draft"]["words"] + s["draft"]["build"]:
            assert not w["tiles"] or "".join(w["tiles"]) == w["text"], (s["id"], w["text"])


async def test_an_editor_makes_a_course_in_any_language_and_only_the_owner_puts_it_live(client, db):
    await _seed(db)
    editor = await _login(client, db, "teacher@example.com", platform_role="creator")
    owner = await _login(client, db, "owner@example.com", platform_role="core")

    km = (await client.get("/paths/studio/courses", headers=editor)).json()["courses"][0]
    assert km["tiles"] == "khmer" and km["help"] == ["en"] and [c["id"] for c in km["classes"]] == ["1", "2"]
    assert km["lookalikes"][0] == ["ក", "គ", "ត"] and km["teams"] == []

    body = {
        "language": "fr",
        "help": ["km"],
        "title": {"fr": "Apprendre le français", "km": "រៀនភាសាបារាំង"},
        "classes": [{"id": "vowel", "name": {"km": "ស្រៈ"}}],
    }
    fr = (await client.post("/paths/studio/courses", headers=editor, json=body)).json()
    # After Khmer and the English test course.
    assert fr["id"] == "fr" and fr["published"] is False and fr["tiles"] == "letters" and fr["order"] == 3
    assert (await client.post("/paths/studio/courses", headers=editor, json=body)).json()["id"] == "fr-2"
    assert "fr" not in [c["id"] for c in (await client.get("/paths/courses", headers=editor)).json()["courses"]]

    r = await client.put("/paths/studio/courses/fr", headers=editor, json={**body, "tiles": "typed"})
    assert r.json()["tiles"] == "typed"
    # Look-alikes and letter teams are the course's own: saved, and sent to children with the course.
    r = await client.put("/paths/studio/courses/fr", headers=editor, json={**body, "lookalikes": [["b", "d"]], "teams": ["ou", "eau"]})
    assert r.json()["lookalikes"] == [["b", "d"]] and r.json()["teams"] == ["ou", "eau"]
    assert (await client.put("/paths/studio/courses/fr", headers=editor, json={**body, "lookalikes": [["b"]]})).status_code == 422
    assert (await client.put("/paths/studio/courses/fr", headers=editor, json={**body, "language": "French"})).status_code == 422
    assert (await client.post("/paths/studio/courses/fr/publish", headers=editor)).status_code == 403
    assert (await client.post("/paths/studio/courses/fr/publish", headers=owner)).json()["published"] is True
    assert "fr" in [c["id"] for c in (await client.get("/paths/courses", headers=editor)).json()["courses"]]
    # A unit in the new course is saved and listed like any other.
    await client.put(
        "/paths/studio/fr/units/fr-u1", headers=editor, json={"title": {"fr": "Les voyelles"}, "order": 1, "stops": [], "tags": []}
    )
    assert [u["id"] for u in (await client.get("/paths/studio/fr", headers=editor)).json()["units"]] == ["fr-u1"]


async def test_older_apps_still_read_km_and_en_and_the_index_reads_the_stop_symbol(client, db):
    await _seed(db)
    child = await _login(client, db, "old-app@example.com", platform_role="creator")
    ka = (await repo.get_stop(db, "km", "ka"))["draft"]
    await repo.publish_stop(
        db, "km", "ka", {"words": [{"text": "ខែ", "help": {"en": {"meaning": "moon"}}, "tiles": []}], "steps": ka["steps"]}, "owner"
    )
    word = (await client.get("/paths/km/units/km-u1", headers=child)).json()["stops"][0]["words"][0]
    assert word["km"] == word["text"] == "ខែ" and word["en"] == "moon"
    await repo.publish_stop(db, "km", "vaa", {"symbol": "ា", "meet": {"word": None, "help": {}}}, "owner")
    await repo.set_unit_published(db, "km", "km-u9", True, "owner")
    u9 = next(u for u in (await client.get("/paths/courses", headers=child)).json()["courses"][0]["units"] if u["id"] == "km-u9")
    assert u9["symbols"] == {"vaa": "ា"}


async def test_a_course_offers_several_help_languages_and_an_old_row_reads_its_single_one(client, db):
    await _seed(db)
    editor = await _login(client, db, "help@example.com", platform_role="creator")
    fr = (await client.post("/paths/studio/courses", headers=editor, json={"language": "fr", "help": ["km", "en"]})).json()
    assert fr["help"] == ["km", "en"]
    await db.path_courses.update_one({"id": "fr"}, {"$unset": {"help": ""}, "$set": {"helper": "km"}})
    listed = (await client.get("/paths/studio/courses", headers=editor)).json()["courses"]
    assert next(c for c in listed if c["id"] == "fr")["help"] == ["km"]


async def test_the_move_converts_once_keeps_untouched_rows_untouched_and_never_overwrites_edits(db):
    await _seed(db)
    t = (await repo.get_stop(db, "km", "kha"))["updatedAt"]
    await db.path_stops.update_one({"id": "kha"}, {"$set": {"draft.words": [{"km": "ខែ", "en": "moon", "ok": False}], "draft.symbol": ""}})
    old_meet = {"symbol": "", "hint": "mine", "word": None, "ok": True}
    await db.path_stops.update_one({"id": "ka"}, {"$set": {"draft.symbol": "", "draft.kind": "", "draft.meet": old_meet}})
    assert await repo.migrate_items(db) >= 1
    assert await repo.migrate_items(db) == 0
    kha = await repo.get_stop(db, "km", "kha")
    assert kha["draft"]["words"][0]["text"] == "ខែ" and kha["updatedAt"] == t
    await repo.fill_letters(db, "km", STOPS)
    ka = (await repo.get_stop(db, "km", "ka"))["draft"]
    assert ka["symbol"] == "ក" and ka["kind"] == "1" and ka["meet"]["help"]["en"]["hint"] == "mine"


def test_every_seed_stop_is_in_the_new_shape_and_every_consonant_has_its_symbol_and_kind():
    from app.routers.khmer_path import StopDraft

    by = {s["id"]: s["draft"] for s in STOPS}
    for s in STOPS:
        assert StopDraft.model_validate(s["draft"]).model_dump(by_alias=True) is not None
        assert "km" not in json.dumps([s["draft"].get(k) for k in ("words", "build", "sentences")]), s["id"]
    assert by["ka"]["symbol"] == "ក" and by["ka"]["kind"] == "1" and by["ko"]["kind"] == "2"
    assert by["g1l040"]["title"] == {"en": "Book lesson 42", "km": "មេរៀនទី ៤២"}


async def test_the_english_test_course_is_seeded_not_live(client, db):
    """A second language to play in the Studio: English for Khmer-speaking children, help in Khmer, not live."""
    await _seed(db)
    child = await _login(client, db, "reader@example.com", platform_role="creator")
    owner = await _login(client, db, "owner@example.com", platform_role="core")
    assert [c["id"] for c in (await client.get("/paths/courses", headers=child)).json()["courses"]] == ["km"]
    en = next(c for c in (await client.get("/paths/studio/courses", headers=owner)).json()["courses"] if c["id"] == "en")
    assert en["help"] == ["km"] and en["language"] == "en" and en["published"] is False
    assert (await repo.get_stop(db, "en", "ensh"))["draft"]["symbol"] == "sh"
    u1 = next(u for u in COURSES["units"]["en"] if u["id"] == "en-u1")
    rows = {r["id"]: r["draft"] for r in await repo.list_stops(db, "en", u1["stops"])}
    for draft in rows.values():
        for w in draft["words"] + draft["build"]:
            assert set(w["text"]) <= set("satp"), w["text"]
            assert w["ok"] is False and w["help"]["km"]["meaning"]
    assert all(not d["meet"] or d["meet"]["help"]["km"]["sayAs"] for d in rows.values())
    # Create-if-absent: a second seed adds nothing.
    for course, stops in COURSES["stops"].items():
        assert await repo.ensure_stops(db, course, stops, "system") == 0


async def test_a_kind_of_letter_the_seed_adds_reaches_a_course_without_changing_the_editors_own(db):
    mine = [{"id": "vowel", "name": {"en": "My vowels"}}, {"id": "mine", "name": {"en": "Mine"}}]
    team = {"id": "team", "name": {"en": "Letter teams"}}
    await db.path_courses.insert_one({"id": "en", "language": "en", "classes": mine})
    seed = [{"id": "en", "language": "en", "classes": [{"id": "vowel", "name": {"en": "Vowels"}}, team]}]
    await repo.ensure_courses(db, seed)
    await repo.ensure_courses(db, seed)
    classes = (await db.path_courses.find_one({"id": "en"}))["classes"]
    assert classes == [*mine, team]


async def test_studio_data_is_sent_compressed_to_a_slow_phone(client, db):
    await _seed(db)
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    r = await client.get("/paths/studio/km", headers={**dev, "Accept-Encoding": "gzip"})
    assert r.status_code == 200
    assert r.headers.get("content-encoding") == "gzip"
    assert r.json()["units"], "the client still reads it as JSON"


async def test_the_studio_reads_a_whole_course_s_stops_in_one_request(client, db):
    await _seed(db)
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    whole = await client.get("/paths/studio/en/stops", headers=dev)
    assert whole.status_code == 200, whole.text
    units = (await client.get("/paths/studio/en", headers=dev)).json()["units"]
    one_by_one, problems = [], {}
    for u in units:
        unit = (await client.get(f"/paths/studio/en/units/{u['id']}/stops", headers=dev)).json()
        one_by_one += unit["stops"]
        problems |= unit["problems"]
    assert sorted(s["id"] for s in whole.json()["stops"]) == sorted(s["id"] for s in one_by_one)
    # The course checklist counts "ready" by the same problems each unit shows.
    assert whole.json()["problems"] == problems
    assert (await client.get("/paths/studio/zz/stops", headers=dev)).status_code == 404
