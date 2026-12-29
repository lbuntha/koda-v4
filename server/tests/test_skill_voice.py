"""A skill's Khmer voice: operators record it, every signed-in device plays the approved lines."""

import base64

import pytest

from app import audio_store
from app.settings import settings

WAV = b"RIFF\x24\x00\x00\x00WAVEfmt " + b"\x00" * 28


@pytest.fixture(autouse=True)
def audio_files(tmp_path, monkeypatch):
    monkeypatch.setattr(settings(), "library_audio_dir", str(tmp_path / "library-audio"))
    monkeypatch.setattr(settings(), "library_audio_bucket", None)
    monkeypatch.setattr(audio_store, "_encode_m4a", lambda data, *_: b"test-m4a:" + data)


@pytest.fixture
async def operator(client, db):
    from app.repos import users
    from app.security import passwords

    await users.create(db, "dev@example.com", passwords.hash_password("correct horse battery"), platform_role="core")
    pair = (await client.post("/auth/login", json={"email": "dev@example.com", "password": "correct horse battery"})).json()
    return {"Authorization": f"Bearer {pair['accessToken']}"}


@pytest.fixture
async def family(client, signup_body):
    parent = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {parent['accessToken']}"}
    learner = (await client.post("/learners", headers=auth, json={"displayName": "Mia", "birthYear": 2018})).json()
    child = (await client.post(f"/auth/switch/{learner['id']}", headers=auth)).json()
    return auth, {"Authorization": f"Bearer {child['accessToken']}"}


async def _clip(client, operator, data=WAV) -> str:
    saved = await client.post(
        "/library/audio", headers=operator, json={"mime": "audio/wav", "data": base64.b64encode(data).decode()}
    )
    assert saved.status_code == 200, saved.text
    return saved.json()["id"]


def _line(clip_id, text="ប៉ះម្ដងមួយៗ។", **extra):
    return {"text": text, "base": "Touch each one.", "clipId": clip_id, **extra}


async def test_only_approved_lines_reach_a_child(client, operator, family):
    _, child = family
    clip = await _clip(client, operator)
    assert (await client.put("/skill-voice/counting/km", headers=operator, json=_line(clip))).status_code == 200
    other = await _clip(client, operator, WAV + b"\x01")
    approved = _line(other, text="ល្អណាស់!", status="approved", group="correct")
    assert (await client.put("/skill-voice/counting/km", headers=operator, json=approved)).status_code == 200

    got = await client.get("/skill-voice/counting/km", headers=child)
    assert got.status_code == 200
    body = got.json()
    assert body["lines"] == [{"text": "ល្អណាស់!", "clipId": other, "group": "correct"}]
    assert body["updatedAt"]

    rows = (await client.get("/skill-voice/counting/km/rows", headers=operator)).json()["rows"]
    assert {r["status"] for r in rows} == {"draft", "approved"}


async def test_saving_a_line_again_replaces_it_and_spacing_does_not_matter(client, operator):
    first = await _clip(client, operator)
    second = await _clip(client, operator, WAV + b"\x02")
    await client.put("/skill-voice/counting/km", headers=operator, json=_line(first, text="ប៉ះ  ម្ដង "))
    await client.put("/skill-voice/counting/km", headers=operator, json=_line(second, text="ប៉ះ ម្ដង", status="approved"))
    rows = (await client.get("/skill-voice/counting/km/rows", headers=operator)).json()["rows"]
    assert [(r["text"], r["clipId"], r["status"]) for r in rows] == [("ប៉ះ ម្ដង", second, "approved")]


async def test_removing_a_line(client, operator):
    clip = await _clip(client, operator)
    await client.put("/skill-voice/counting/km", headers=operator, json=_line(clip, status="approved"))
    gone = await client.post("/skill-voice/counting/km/remove", headers=operator, json={"text": "ប៉ះម្ដងមួយៗ។"})
    assert gone.status_code == 204
    assert (await client.get("/skill-voice/counting/km", headers=operator)).json()["lines"] == []
    again = await client.post("/skill-voice/counting/km/remove", headers=operator, json={"text": "ប៉ះម្ដងមួយៗ។"})
    assert again.status_code == 404


async def test_a_line_must_point_at_an_uploaded_recording(client, operator):
    response = await client.put("/skill-voice/counting/km", headers=operator, json=_line("a" * 64))
    assert response.status_code == 422
    assert "missing_audio" in response.text


async def test_a_family_cannot_record(client, operator, family):
    parent, child = family
    clip = await _clip(client, operator)
    for who in (parent, child):
        assert (await client.put("/skill-voice/counting/km", headers=who, json=_line(clip))).status_code == 403
        assert (await client.get("/skill-voice/counting/km/rows", headers=who)).status_code == 403
    assert (await client.get("/skill-voice/counting/km")).status_code in (401, 403)


@pytest.mark.parametrize("path,body", [
    ("/skill-voice/Bad Skill/km", None),
    ("/skill-voice/counting/km", {"text": "   "}),
    ("/skill-voice/counting/km", {"group": "Not A Group!"}),
    ("/skill-voice/counting/km", {"clipId": "nope"}),
])
async def test_bad_input_is_refused(client, operator, path, body):
    clip = await _clip(client, operator)
    response = await client.put(path, headers=operator, json={**_line(clip), **(body or {})})
    assert response.status_code in (400, 422)


@pytest.mark.parametrize("skill", ["common", "prek-words"])
async def test_english_is_recorded_like_any_language(client, operator, skill):
    clip = await _clip(client, operator)
    line = {"text": "Left", "base": "Left", "clipId": clip, "status": "approved"}
    saved = await client.put(f"/skill-voice/{skill}/en", headers=operator, json=line)
    assert saved.status_code == 200
    listed = await client.get(f"/skill-voice/{skill}/en", headers=operator)
    assert [line["text"] for line in listed.json()["lines"]] == ["Left"]


async def test_a_line_heard_in_the_app_may_have_no_english(client, operator):
    clip = await _clip(client, operator)
    body = {"text": "ប៉ះកាដូម្ដងមួយៗ។", "clipId": clip}
    saved = await client.put("/skill-voice/counting/km", headers=operator, json=body)
    assert saved.status_code == 200
    assert saved.json()["base"] == ""
