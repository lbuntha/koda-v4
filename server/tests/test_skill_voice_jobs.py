"""Voice Studio's "make all" run: started once, worked on the server, safe to repeat.

Gemini is replaced by a fake in every test — nothing here is billed.
"""

import asyncio
from datetime import timedelta

import pytest
from bson import ObjectId

from app import audio_store
from app.models.common import now
from app.services import gemini_tts
from app.services import skill_voice_jobs as jobs
from app.settings import settings


@pytest.fixture(autouse=True)
def audio_files(tmp_path, monkeypatch):
    monkeypatch.setattr(settings(), "library_audio_dir", str(tmp_path / "library-audio"))
    monkeypatch.setattr(settings(), "library_audio_bucket", None)
    monkeypatch.setattr(audio_store, "_encode_m4a", lambda data, *_: b"test-m4a:" + data)
    monkeypatch.setattr(jobs, "BACKOFF_S", (0.0, 0.0, 0.0, 0.0))


@pytest.fixture
def gemini(monkeypatch):
    """A fake Gemini: records what it was asked, speaks the text back as 'audio'."""
    calls: list[str] = []
    script: dict[str, list[Exception]] = {}

    async def speak(key, text, lang, voice):
        calls.append(text)
        queued = script.get(text)
        if queued:
            raise queued.pop(0)
        return gemini_tts.pcm_to_wav(text.encode())

    async def key_for(db, p):
        return gemini_tts.KeyChoice("k" * 32)

    monkeypatch.setattr(gemini_tts, "speak", speak)
    monkeypatch.setattr(gemini_tts, "key_for", key_for)
    return calls, script


@pytest.fixture
async def operator(client, db):
    from app.repos import users
    from app.security import passwords

    await users.create(db, "dev@example.com", passwords.hash_password("correct horse battery"), platform_role="core")
    pair = (await client.post("/auth/login", json={"email": "dev@example.com", "password": "correct horse battery"})).json()
    return {"Authorization": f"Bearer {pair['accessToken']}"}


LINES = [
    {"text": "មួយ", "base": "one"},
    {"text": "ពីរ", "base": "two"},
    {"text": "ល្អណាស់!", "base": "Great job!", "group": "correct"},
]


def _body(lines=LINES, **extra):
    return {"skill": "counting", "lang": "km", "voice": "ari", "lines": lines, **extra}


async def _finish(client, operator, job_id):
    await jobs.wait(job_id)
    return (await client.get(f"/skill-voice-jobs/{job_id}", headers=operator)).json()


async def _rows(client, operator):
    return (await client.get("/skill-voice/counting/km/rows", headers=operator)).json()["rows"]


async def test_one_request_voices_every_line_as_drafts(client, operator, gemini):
    calls, _ = gemini
    started = await client.post("/skill-voice-jobs", headers=operator, json=_body())
    assert started.status_code == 202, started.text
    job = started.json()
    assert job["status"] == "running" and job["total"] == 3

    done = await _finish(client, operator, job["id"])
    assert (done["status"], done["made"], done["skipped"], done["failed"]) == ("done", 3, 0, 0)
    assert sorted(calls) == sorted(line["text"] for line in LINES)
    rows = {r["text"]: r for r in await _rows(client, operator)}
    assert {r["status"] for r in rows.values()} == {"draft"}
    assert rows["ល្អណាស់!"]["group"] == "correct" and rows["មួយ"]["base"] == "one"

    latest = await client.get("/skill-voice-jobs/latest", headers=operator, params={"skill": "counting", "lang": "km"})
    assert latest.json()["id"] == job["id"]


async def test_running_again_pays_only_for_what_is_missing(client, operator, gemini):
    calls, _ = gemini
    first = (await client.post("/skill-voice-jobs", headers=operator, json=_body(LINES[:2]))).json()
    await _finish(client, operator, first["id"])
    calls.clear()

    again = (await client.post("/skill-voice-jobs", headers=operator, json=_body(autoApprove=True))).json()
    done = await _finish(client, operator, again["id"])
    assert calls == ["ល្អណាស់!"]
    assert (done["made"], done["skipped"]) == (1, 2)
    status = {r["text"]: r["status"] for r in await _rows(client, operator)}
    assert status == {"មួយ": "draft", "ពីរ": "draft", "ល្អណាស់!": "approved"}


async def test_a_busy_gemini_is_waited_out_and_a_refused_line_is_reported(client, operator, gemini):
    calls, script = gemini
    script["មួយ"] = [gemini_tts.TtsError("busy", retry=True), gemini_tts.TtsError("busy", retry=True)]
    script["ពីរ"] = [gemini_tts.TtsError("Gemini refused this line: unsafe")]
    job = (await client.post("/skill-voice-jobs", headers=operator, json=_body())).json()
    done = await _finish(client, operator, job["id"])
    assert (done["status"], done["made"], done["failed"]) == ("done", 2, 1)
    assert calls.count("មួយ") == 3
    assert done["errors"] == [{"text": "ពីរ", "message": "Gemini refused this line: unsafe"}]
    assert {r["text"] for r in await _rows(client, operator)} == {"មួយ", "ល្អណាស់!"}


async def test_a_refused_key_stops_the_whole_run(client, operator, gemini):
    _, script = gemini
    for line in LINES:
        script[line["text"]] = [gemini_tts.TtsError("Gemini refused the key: API key not valid", fatal=True)]
    job = (await client.post("/skill-voice-jobs", headers=operator, json=_body())).json()
    done = await _finish(client, operator, job["id"])
    assert done["status"] == "failed"
    assert "key" in done["message"]
    assert done["made"] == 0


async def test_one_run_at_a_time_and_cancel_stops_it(client, operator, gemini, monkeypatch):
    gate = asyncio.Event()

    async def slow(key, text, lang, voice):
        await gate.wait()
        return gemini_tts.pcm_to_wav(b"x")

    monkeypatch.setattr(gemini_tts, "speak", slow)
    many = [{"text": f"ប្រយោគ {i}", "base": f"line {i}"} for i in range(12)]
    job = (await client.post("/skill-voice-jobs", headers=operator, json=_body(many))).json()

    clash = await client.post("/skill-voice-jobs", headers=operator, json=_body())
    assert clash.status_code == 409 and clash.json()["error"]["code"] == "job_running"

    cancelled = await client.post(f"/skill-voice-jobs/{job['id']}/cancel", headers=operator)
    assert cancelled.json()["cancelRequested"] is True
    gate.set()
    done = await _finish(client, operator, job["id"])
    assert done["status"] == "cancelled"
    # The lines already in Gemini's hands finish; the rest are never asked for.
    assert done["made"] <= jobs.WORKERS


async def test_a_run_whose_server_died_reads_as_interrupted_and_resumes(client, operator, db, gemini):
    calls, _ = gemini
    stamp = now() - timedelta(minutes=10)
    job_id = ObjectId()
    await db.skill_voice_jobs.insert_one(
        {
            "_id": job_id,
            "skill": "counting",
            "lang": "km",
            "voice": "lila",
            "autoApprove": False,
            "lines": LINES,
            "total": 3,
            "made": 1,
            "skipped": 0,
            "failed": 0,
            "errors": [],
            "status": "running",
            "message": "",
            "cancelRequested": False,
            "createdBy": "x",
            "createdAt": stamp,
            "updatedAt": stamp,
            "heartbeat": stamp,
            "finishedAt": None,
        }
    )
    # The one line it made before dying is saved.
    first = (await client.post("/skill-voice-jobs", headers=operator, json=_body(LINES[:1]))).json()
    await _finish(client, operator, first["id"])
    calls.clear()

    seen = (await client.get(f"/skill-voice-jobs/{job_id}", headers=operator)).json()
    assert seen["status"] == "interrupted"

    resumed = await client.post(f"/skill-voice-jobs/{job_id}/resume", headers=operator)
    assert resumed.status_code == 202, resumed.text
    done = await _finish(client, operator, str(job_id))
    assert done["status"] == "done"
    assert sorted(calls) == sorted(["ពីរ", "ល្អណាស់!"])


async def test_without_a_gemini_key_nothing_starts(client, operator, monkeypatch, db):
    async def none(db_, p):
        return gemini_tts.KeyChoice(None, "Add your own Gemini key in Settings → My AI keys to make voices.")

    monkeypatch.setattr(gemini_tts, "key_for", none)
    got = await client.post("/skill-voice-jobs", headers=operator, json=_body())
    assert got.status_code == 403
    assert got.json()["error"]["code"] == "no_gemini_key"
    assert await db.skill_voice_jobs.count_documents({}) == 0


async def test_only_an_operator_starts_or_reads_a_run(client, signup_body, gemini):
    parent = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {parent['accessToken']}"}
    assert (await client.post("/skill-voice-jobs", headers=auth, json=_body())).status_code == 403
    assert (await client.get("/skill-voice-jobs/latest", headers=auth, params={"skill": "counting", "lang": "km"})).status_code == 403


async def test_bad_requests_are_refused(client, operator, gemini):
    assert (await client.post("/skill-voice-jobs", headers=operator, json=_body(lang="not a language"))).status_code == 400
    assert (await client.post("/skill-voice-jobs", headers=operator, json=_body(lines=[]))).status_code == 422
    assert (await client.post("/skill-voice-jobs", headers=operator, json=_body(voice="bob"))).status_code == 422
    assert (await client.get("/skill-voice-jobs/not-an-id", headers=operator)).status_code == 404


def test_the_instruction_names_the_language_and_keeps_the_text():
    said = gemini_tts.instruction("ល្អណាស់!", "km", "ari")
    assert "Khmer" in said and said.endswith("ល្អណាស់!")
    assert "friendly, warm" in said
    wav = gemini_tts.pcm_to_wav(b"\x00\x00" * 10)
    assert wav[:4] == b"RIFF" and len(wav) == 44 + 20


async def test_the_overview_gets_every_skills_lines_and_newest_run_in_one_read(client, operator, gemini):
    job = (await client.post("/skill-voice-jobs", headers=operator, json=_body(LINES[:2]))).json()
    await _finish(client, operator, job["id"])
    other = (await client.post("/skill-voice-jobs", headers=operator, json={**_body(LINES[2:]), "skill": "addition"})).json()
    await _finish(client, operator, other["id"])

    got = await client.get("/skill-voice/_summary/km", headers=operator)
    assert got.status_code == 200, got.text
    skills = got.json()["skills"]
    assert sorted(skills) == ["addition", "counting"]
    assert sorted(skills["counting"]["rows"]) == sorted([["មួយ", "draft"], ["ពីរ", "draft"]])
    assert skills["counting"]["job"]["id"] == job["id"] and skills["counting"]["job"]["status"] == "done"
    assert skills["addition"]["rows"] == [["ល្អណាស់!", "draft"]]
    assert (await client.get("/skill-voice/_summary/en", headers=operator)).json()["skills"] == {}
