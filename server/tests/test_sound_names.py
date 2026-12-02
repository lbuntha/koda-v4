"""Sound names: each course's pieces named aloud, recorded or made by AI in the Language Studio."""

import base64
import json
from pathlib import Path

import pytest

from app import audio_store
from app.repos import paths as paths_repo
from app.repos import sound_names as repo
from app.repos import users
from app.security import passwords
from app.settings import settings

APP = Path(__file__).resolve().parents[1] / "app"
COURSES = json.loads((APP / "path_seed.json").read_text())
WAV = b"RIFF" + b"\x00" * 40 + b"sound"
FOOT = "្ម"  # ◌្ម, said "ជើងម"



@pytest.fixture(autouse=True)
def audio_files(tmp_path, monkeypatch):
    """Recordings land in a temp folder, without FFmpeg."""
    monkeypatch.setattr(settings(), "library_audio_dir", str(tmp_path / "library-audio"))
    monkeypatch.setattr(settings(), "library_audio_bucket", None)
    monkeypatch.setattr(audio_store, "_encode_m4a", lambda data, _mime: b"test-m4a:" + data)

async def _login(client, db, email, *, platform_role=None):
    await users.create(db, email, passwords.hash_password("123456"), platform_role=platform_role)
    tokens = (await client.post("/auth/login", json={"email": email, "password": "123456"})).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


async def _clip(client, headers) -> str:
    body = {"mime": "audio/wav", "data": base64.b64encode(WAV).decode()}
    return (await client.post("/library/audio", json=body, headers=headers)).json()["id"]


async def test_a_khmer_piece_name_is_kept_by_course_and_read_by_every_learner(client, db, signup_body):
    await paths_repo.ensure_courses(db, COURSES["courses"])
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    clip = await _clip(client, dev)
    put = await client.put("/sound-names/km", json={"unit": FOOT, "clip": clip}, headers=dev)
    assert put.status_code == 200, put.text
    assert put.json() == {"voices": {FOOT: clip}, "names": {}}

    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    parent = {"Authorization": f"Bearer {tokens['accessToken']}"}
    assert (await client.get("/sound-names/km", headers=parent)).json()["voices"] == {FOOT: clip}
    assert (await client.put("/sound-names/km", json={"unit": FOOT, "clip": None}, headers=parent)).status_code == 403

    await client.put("/sound-names/km", json={"unit": FOOT, "clip": None}, headers=dev)
    assert (await client.get("/sound-names/km", headers=dev)).json() == {"voices": {}, "names": {}}


async def test_a_khmer_piece_must_be_one_spelling_unit_and_its_recording_must_exist(client, db):
    await paths_repo.ensure_courses(db, COURSES["courses"])
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    clip = await _clip(client, dev)
    for bad in ("mango", "ខ្មែរ", ""):
        assert (await client.put("/sound-names/km", json={"unit": bad, "clip": clip}, headers=dev)).status_code == 400
    assert (await client.put("/sound-names/km", json={"unit": "ក", "clip": "f" * 64}, headers=dev)).status_code == 422


async def test_another_course_keeps_its_own_pieces_and_the_name_its_voice_reads(client, db):
    await paths_repo.ensure_courses(db, COURSES["courses"])
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    clip = await _clip(client, dev)

    named = await client.put("/sound-names/en", json={"unit": "sh", "name": "shh"}, headers=dev)
    assert named.status_code == 200, named.text
    assert named.json() == {"voices": {}, "names": {"sh": "shh"}}
    # A recording leaves the name as it was; a name sent alone leaves the recording.
    await client.put("/sound-names/en", json={"unit": "sh", "clip": clip}, headers=dev)
    assert (await client.get("/sound-names/en", headers=dev)).json() == {"voices": {"sh": clip}, "names": {"sh": "shh"}}
    assert (await client.get("/sound-names/km", headers=dev)).json()["voices"] == {}, "courses are kept apart"

    for bad in ("", "a b", "x" * 9):
        assert (await client.put("/sound-names/en", json={"unit": bad, "name": "x"}, headers=dev)).status_code == 400
    assert (await client.put("/sound-names/en", json={"unit": "s", "name": "x" * 41}, headers=dev)).status_code == 400
    assert (await client.put("/sound-names/zz", json={"unit": "s", "name": "x"}, headers=dev)).status_code == 404


async def test_the_library_recordings_move_in_once_and_the_library_route_is_gone(client, db):
    await db.library_unit_voices.insert_many([{"unit": "ក", "clip": "a" * 64}, {"unit": FOOT, "clip": "b" * 64}])
    await db.sound_names.insert_one({"course": "km", "unit": FOOT, "clip": "c" * 64})  # re-recorded here since
    assert await repo.move_library_voices(db) == 1
    assert await repo.move_library_voices(db) == 0
    assert (await repo.voices(db, "km"))["voices"] == {"ក": "a" * 64, FOOT: "c" * 64}

    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    assert (await client.get("/library/unit-voices", headers=dev)).status_code == 404


async def test_a_khmer_piece_can_carry_how_it_sounds_for_the_ai_voice(client, db):
    await paths_repo.ensure_courses(db, COURSES["courses"])
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    r = await client.put("/sound-names/km", json={"unit": "ក", "name": "kaw"}, headers=dev)
    assert r.status_code == 200, r.text
    assert r.json() == {"voices": {}, "names": {"ក": "kaw"}}
