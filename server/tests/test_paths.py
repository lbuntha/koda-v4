"""Language paths: courses, units and stops, for any language (docs/LANGUAGE_PATH_PLAN.md)."""

import json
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


def test_the_khmer_units_hold_every_seeded_stop_once():
    units = COURSES["units"]["km"]
    listed = [s for u in units for s in u["stops"]]
    assert len(units) == 9 and len(listed) == len(set(listed))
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
    assert [u["id"] for u in units][:2] == ["km-u1", "km-u2"] and units[0]["stops"][:4] == ["ka", "kha", "ca", "cha"]
    assert "draft" not in json.dumps(index)  # the index carries no content

    # A unit's content is only what is published.
    assert (await client.get("/paths/km/units/km-u1", headers=child)).json()["stops"] == []
    ka = (await repo.get_stop(db, "km", "ka"))["draft"]
    await repo.publish_stop(db, "km", "ka", {"steps": ka["steps"], "sounds": ["កា"]}, "owner")
    stops = (await client.get("/paths/km/units/km-u1", headers=child)).json()["stops"]
    assert [s["id"] for s in stops] == ["ka"] and stops[0]["steps"] == ["meet", "find", "write", "read", "spell"]

    # A vowel's symbol is in the index once published, so the path can draw it before its unit downloads.
    vaa = (await repo.get_stop(db, "km", "vaa"))["draft"]
    await repo.publish_stop(db, "km", "vaa", {"meet": vaa["meet"]}, "owner")
    await repo.set_unit_published(db, "km", "km-u9", True, "owner")
    u9 = next(u for u in (await client.get("/paths/courses", headers=child)).json()["courses"][0]["units"] if u["id"] == "km-u9")
    assert u9["symbols"] == {"vaa": "ា"}

    studio_courses = (await client.get("/paths/studio/courses", headers=owner)).json()
    assert [c["id"] for c in studio_courses["courses"]] == ["km"] and studio_courses["canPublish"] is True
    assert (await client.get("/paths/studio/courses", headers=child)).json()["canPublish"] is False

    # The owner's studio sees every unit; an unknown unit or course is refused.
    assert len((await client.get("/paths/studio/km", headers=owner)).json()["units"]) == 9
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
    assert "km-u9" not in [u["id"] for u in (await client.get("/paths/courses", headers=editor)).json()["courses"][0]["units"]]

    assert (await client.post("/paths/studio/km/units/km-u9/publish", headers=editor)).status_code == 403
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
    assert [s["id"] for s in listed["stops"]] == ["aa"] and listed["problems"]["aa"] == ["The sounds are not marked OK."]
    assert (await client.put("/paths/studio/km/stops/aa", headers=editor, json={"steps": ["dance"]})).status_code == 422
    assert (await client.put("/paths/studio/BAD/units/km-u9", headers=editor, json=vowels)).status_code == 400
