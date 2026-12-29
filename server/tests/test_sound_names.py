"""Read-only spelling audio for the Library."""

from app.repos import sound_names as repo
from app.repos import users
from app.security import passwords

FOOT = "្ម"


async def _login(client, db, email, *, platform_role=None):
    await users.create(db, email, passwords.hash_password("123456"), platform_role=platform_role)
    tokens = (await client.post("/auth/login", json={"email": email, "password": "123456"})).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


async def test_spelling_audio_is_read_only(client, db):
    clip = "a" * 64
    await repo.save(db, "km", FOOT, {"clip": clip}, "author")
    auth = await _login(client, db, "dev@example.com", platform_role="developer")
    assert (await client.get("/sound-names/km", headers=auth)).json()["voices"] == {FOOT: clip}
    assert (await client.put("/sound-names/km", json={"unit": FOOT, "clip": None}, headers=auth)).status_code == 405


async def test_the_library_recordings_move_in_once_and_the_library_route_is_gone(client, db):
    await db.library_unit_voices.insert_many([{"unit": "ក", "clip": "a" * 64}, {"unit": FOOT, "clip": "b" * 64}])
    await db.sound_names.insert_one({"course": "km", "unit": FOOT, "clip": "c" * 64})  # re-recorded here since
    assert await repo.move_library_voices(db) == 1
    assert await repo.move_library_voices(db) == 0
    assert (await repo.voices(db, "km"))["voices"] == {"ក": "a" * 64, FOOT: "c" * 64}

    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    assert (await client.get("/library/unit-voices", headers=dev)).status_code == 404
