"""SC14 · Learning music: who may upload and publish, the licence check, and what a phone may hear."""

import json
import math
import struct
from pathlib import Path

import pytest

from app import music_store
from app.models.music import SETTING
from app.repos import music as repo
from app.repos import system as system_repo
from app.settings import settings
from app.system_defaults import DEFAULT_SETTINGS
from tests.test_city_cards import _login
from tests.test_coin_ledger import auth, family_with_child, push

SEED = json.loads((Path(__file__).parent.parent / "app" / "music_seed" / "songs.json").read_text())
READY = {"name": {"en": "River", "km": "ទន្លេ"}, "licence": "bought", "owner": "A. Composer"}


def wav(seconds: float = 6, rate: int = 8000) -> bytes:
    n = int(seconds * rate)
    pcm = b"".join(struct.pack("<h", int(9000 * math.sin(i / 3))) for i in range(n))
    head = b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, rate, rate * 2, 2, 16) + b"data" + struct.pack("<I", len(pcm))
    return b"RIFF" + struct.pack("<I", 36 + len(pcm)) + head + pcm


@pytest.fixture(autouse=True)
def folder(tmp_path, monkeypatch):
    monkeypatch.setattr(settings(), "learning_music_dir", str(tmp_path / "music"))
    monkeypatch.setattr(settings(), "library_audio_bucket", None)


@pytest.fixture
async def owner(client, db):
    return await _login(client, db, "owner@example.com", "core")


@pytest.fixture
async def teacher(client, db):
    return await _login(client, db, "teacher@example.com", "creator")


@pytest.fixture
async def family(client, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


async def upload(client, who, data: bytes | None = None, title="River"):
    headers = {**who, "Content-Type": "audio/wav"}
    return await client.post("/music/studio", params={"title": title, "mood": "calm"}, content=data or wav(), headers=headers)


async def status(client, who, track_id, to, rights=True):
    return await client.post(f"/music/studio/{track_id}/status", json={"status": to, "rights": rights}, headers=who)


async def test_the_owner_uploads_names_and_publishes_a_song(client, owner, family):
    made = await upload(client, owner)
    assert made.status_code == 201, made.text
    song = made.json()
    assert song["status"] == "draft" and song["issues"] == ["name", "licence"] and 5.5 < song["seconds"] < 6.5
    # A draft is not a phone's business: not in the list, and its file is refused.
    assert (await client.get("/music", headers=family)).json() == {"tracks": []}
    assert (await client.get(f"/music/files/{song['file']}", headers=family)).status_code == 404
    assert (await client.get(f"/music/files/{song['file']}", headers=owner)).status_code == 200

    refused = await status(client, owner, song["id"], "published")
    assert refused.status_code == 422 and refused.json()["error"]["code"] == "song_not_ready"
    assert (await client.patch(f"/music/studio/{song['id']}", json=READY, headers=owner)).json()["issues"] == []
    # Every time it goes live the owner says Koda may use it.
    assert (await status(client, owner, song["id"], "published", rights=False)).json()["error"]["code"] == "rights_needed"
    assert (await status(client, owner, song["id"], "published")).status_code == 200

    heard = (await client.get("/music", headers=family)).json()["tracks"]
    assert heard == [{"name": READY["name"], "mood": "calm", **{k: song[k] for k in ("id", "file", "seconds", "bytes")}}]
    file = await client.get(f"/music/files/{song['file']}", headers=family)
    assert file.status_code == 200 and file.headers["content-type"] == "audio/mp4" and "immutable" in file.headers["cache-control"]
    assert music_store.demuxer_of(file.content) == "mov" and len(file.content) == song["bytes"]

    # In front of children: an edit must leave it ready, and it is turned off, never deleted.
    assert (await client.patch(f"/music/studio/{song['id']}", json={"owner": " "}, headers=owner)).status_code == 422
    assert (await client.delete(f"/music/studio/{song['id']}", headers=owner)).status_code == 409
    assert (await status(client, owner, song["id"], "off")).status_code == 200
    assert (await client.get("/music", headers=family)).json() == {"tracks": []}
    assert (await client.get(f"/music/files/{song['file']}", headers=family)).status_code == 404
    assert (await status(client, owner, song["id"], "draft")).status_code == 200
    assert (await client.delete(f"/music/studio/{song['id']}", headers=owner)).status_code == 409


async def test_a_creator_uploads_drafts_but_never_publishes(client, owner, teacher, family):
    mine = (await upload(client, teacher)).json()
    theirs = (await upload(client, owner, wav(7))).json()
    await client.patch(f"/music/studio/{mine['id']}", json=READY, headers=teacher)
    assert (await status(client, teacher, mine["id"], "published")).status_code == 403
    listed = (await client.get("/music/studio", headers=teacher)).json()
    assert [t["id"] for t in listed["tracks"]] == [mine["id"]] and listed["canPublish"] is False
    assert (await client.patch(f"/music/studio/{theirs['id']}", json=READY, headers=teacher)).status_code == 404
    assert (await client.get("/music/studio", headers=family)).status_code == 403
    assert (await upload(client, family)).status_code == 403
    assert (await client.get("/music")).status_code == 401


async def test_a_deleted_draft_takes_its_file_unless_another_song_uses_it(client, owner):
    one, two = (await upload(client, owner)).json(), (await upload(client, owner, title="Again")).json()
    assert one["file"] == two["file"]
    assert (await client.delete(f"/music/studio/{one['id']}", headers=owner)).status_code == 204
    assert await music_store.get(one["file"])
    assert (await client.delete(f"/music/studio/{two['id']}", headers=owner)).status_code == 204
    assert await music_store.get(one["file"]) is None


async def test_only_a_real_song_of_a_fair_size_is_kept(client, owner, monkeypatch):
    for data in (b"#EXTM3U\nfile:///etc/passwd", b"<svg/>", b"ID3" + b"x" * 500, wav(1)):
        assert (await upload(client, owner, data)).json()["error"]["code"] == "bad_song"
    monkeypatch.setattr(music_store, "MAX_UPLOAD", 1000)
    assert (await upload(client, owner)).status_code == 413


async def test_the_sample_songs_wait_as_drafts_and_really_play(client, db, owner, family):
    assert await repo.ensure_seed(db, SEED) == 4 and await repo.ensure_seed(db, SEED) == 0
    rows = (await client.get("/music/studio", headers=owner)).json()["tracks"]
    assert {r["mood"] for r in rows} == {"calm", "focus", "happy", "adventure"}
    assert all(r["status"] == "draft" and r["issues"] == [] for r in rows)
    assert (await status(client, owner, SEED[0]["id"], "published")).status_code == 200
    song = await client.get(f"/music/files/{SEED[0]['file']}", headers=family)
    assert song.status_code == 200 and len(song.content) == SEED[0]["bytes"]
    assert (await client.delete(f"/music/studio/{SEED[1]['id']}", headers=owner)).status_code == 409


async def test_the_place_setting_takes_known_places_and_moods_only(client, db, owner):
    await system_repo.seed_default(db, next(d for d in DEFAULT_SETTINGS if d["settingId"] == SETTING))
    path = "/system/settings/music.scenes"
    assert (await client.patch(path, json={"value": '{"city":"calm","practice":"off"}'}, headers=owner)).status_code == 200
    assert json.loads((await client.get("/system", headers=owner)).json()["music.scenes"]) == {"city": "calm", "practice": "off"}
    for bad in ('{"moon":"calm"}', '{"city":"loud"}', "nope"):
        assert (await client.patch(path, json={"value": bad}, headers=owner)).status_code == 400


async def test_a_childs_own_switch_follows_them(client, signup_body):
    parent, mia, child = await family_with_child(client, signup_body)

    def choice(op, body):
        return {"opId": op, "kind": "learningMusic", "key": mia, "learnerId": mia, "body": body, "baseRev": 0}

    assert (await push(client, auth(child), choice("a", {"on": False, "volume": 0.3})))["accepted"] == 1
    docs = (await client.get("/sync/changes?since=0&limit=500", headers=auth(parent))).json()["docs"]
    assert next(d for d in docs if d["kind"] == "learningMusic")["body"] == {"on": False, "volume": 0.3}
    for i, bad in enumerate(({"on": 1, "volume": 1}, {"on": True}, {"on": True, "volume": 3})):
        out = await push(client, auth(child), choice(f"b{i}", bad))
        assert out["rejected"][0]["code"] == "invalid_learning_music"
