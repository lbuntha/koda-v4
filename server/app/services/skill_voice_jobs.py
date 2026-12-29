"""Voice Studio's "make all": one skill's missing lines, voiced by Gemini on the server.

Why on the server: a skill like Science has 850 lines. Made from the browser,
one request per line, the run dies with the tab, the laptop lid or the
15-minute sign-in token. Here the browser asks once (`POST`, answered at once
with the job), then only reads progress; the work goes on without it.

How it stays safe to repeat:
- The saved rows are the truth. A run (or a resumed run) makes only lines that
  have no recording yet, so pressing the button twice, or resuming after a
  restart, never pays for a line twice.
- Each line is saved the moment it is made, so a run that stops halfway keeps
  its half.
- The key is held in memory for the run only, never written to the job.

A job's life: `running` → `done` | `cancelled` | `failed` (a bad key stops
everything). A process that dies mid-run stops beating its heart; the next
read calls that job `interrupted`, and Resume starts a new runner on what is
still missing.
"""

import asyncio
import logging
from datetime import UTC, timedelta
from typing import Any

from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from app import audio_store
from app.models.common import now
from app.repos import skill_voice as voice_repo
from app.services import gemini_tts

log = logging.getLogger(__name__)

#: Lines made at once. Gemini's speech quota is per minute; three keeps a run
#: quick without tripping it on a normal key.
WORKERS = 3
#: Tries per line, and the wait before each retry when Gemini names none.
ATTEMPTS = 5
BACKOFF_S = (5.0, 15.0, 30.0, 60.0)
#: A running job whose heart has not beaten for this long has no runner.
STALE_AFTER = timedelta(seconds=120)
HEARTBEAT_S = 20.0
#: Errors kept on the job for Studio to show — the latest ones.
KEEP_ERRORS = 30

#: Live runners in this process, by job id — for cancel and for tests to wait on.
_runners: dict[str, asyncio.Task[None]] = {}


def _as_utc(value: Any) -> Any:
    # Mongo hands datetimes back naive; they were stored as UTC.
    if value is not None and getattr(value, "tzinfo", None) is None:
        return value.replace(tzinfo=UTC)
    return value


async def fresh(db: AsyncIOMotorDatabase, job: dict[str, Any] | None) -> dict[str, Any] | None:
    """The job as it really stands: a `running` job with no heartbeat is `interrupted`."""
    if not job or job["status"] != "running":
        return job
    beat = _as_utc(job.get("heartbeat"))
    if str(job["_id"]) in _runners or (beat and now() - beat < STALE_AFTER):
        return job
    stamp = now()
    await db.skill_voice_jobs.update_one(
        {"_id": job["_id"], "status": "running"},
        {
            "$set": {
                "status": "interrupted",
                "message": "The server stopped during this run. Resume to make the rest.",
                "updatedAt": stamp,
                "finishedAt": stamp,
            }
        },
    )
    return await db.skill_voice_jobs.find_one({"_id": job["_id"]})


async def active(db: AsyncIOMotorDatabase, skill: str, lang: str) -> dict[str, Any] | None:
    job = await db.skill_voice_jobs.find_one({"skill": skill, "lang": lang, "status": "running"}, sort=[("createdAt", -1)])
    job = await fresh(db, job)
    return job if job and job["status"] == "running" else None


async def create(
    db: AsyncIOMotorDatabase,
    *,
    skill: str,
    lang: str,
    voice: str,
    auto_approve: bool,
    lines: list[dict[str, Any]],
    created_by: str,
) -> dict[str, Any]:
    stamp = now()
    job = {
        "_id": ObjectId(),
        "skill": skill,
        "lang": lang,
        "voice": voice,
        "autoApprove": auto_approve,
        "lines": lines,
        "total": len(lines),
        "made": 0,
        "skipped": 0,
        "failed": 0,
        "errors": [],
        "status": "running",
        "message": "",
        "cancelRequested": False,
        "createdBy": created_by,
        "createdAt": stamp,
        "updatedAt": stamp,
        "heartbeat": stamp,
        "finishedAt": None,
    }
    await db.skill_voice_jobs.insert_one(job)
    return job


async def restart(db: AsyncIOMotorDatabase, job_id: ObjectId) -> dict[str, Any] | None:
    """Back to `running` for a resume; counts of this pass start again."""
    stamp = now()
    return await db.skill_voice_jobs.find_one_and_update(
        {"_id": job_id, "status": {"$ne": "running"}},
        {
            "$set": {
                "status": "running",
                "message": "",
                "cancelRequested": False,
                "failed": 0,
                "skipped": 0,
                "made": 0,
                "errors": [],
                "updatedAt": stamp,
                "heartbeat": stamp,
                "finishedAt": None,
            }
        },
        return_document=True,
    )


async def request_cancel(db: AsyncIOMotorDatabase, job: dict[str, Any]) -> None:
    key = str(job["_id"])
    if key in _runners:
        # The runner finishes the lines in hand and marks the job itself.
        await db.skill_voice_jobs.update_one({"_id": job["_id"]}, {"$set": {"cancelRequested": True, "updatedAt": now()}})
        return
    stamp = now()
    await db.skill_voice_jobs.update_one(
        {"_id": job["_id"], "status": {"$in": ["running", "interrupted"]}},
        {"$set": {"status": "cancelled", "updatedAt": stamp, "finishedAt": stamp}},
    )


def start(db: AsyncIOMotorDatabase, job: dict[str, Any], key: str) -> None:
    """Run the job in this process, after the response has gone."""
    job_id = str(job["_id"])
    task = asyncio.create_task(_run(db, job["_id"], key), name=f"skill-voice-job-{job_id}")
    _runners[job_id] = task
    task.add_done_callback(lambda _t: _runners.pop(job_id, None))


async def wait(job_id: str) -> None:
    """For tests: until this process's runner for the job is finished."""
    task = _runners.get(job_id)
    if task:
        await task


async def _run(db: AsyncIOMotorDatabase, job_id: ObjectId, key: str) -> None:
    jobs = db.skill_voice_jobs
    job = await jobs.find_one({"_id": job_id})
    if not job:
        return
    skill, lang = job["skill"], job["lang"]
    status = "approved" if job.get("autoApprove") else "draft"

    have = {r["text"] for r in await voice_repo.rows(db, skill, lang, approved_only=False)}
    pending = [line for line in job["lines"] if line["text"] not in have]
    await jobs.update_one({"_id": job_id}, {"$set": {"skipped": len(job["lines"]) - len(pending), "updatedAt": now()}})

    queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()
    for line in pending:
        queue.put_nowait(line)
    stop = asyncio.Event()
    fatal: list[str] = []

    async def cancelled() -> bool:
        row = await jobs.find_one({"_id": job_id}, {"cancelRequested": 1})
        return bool(row and row.get("cancelRequested"))

    async def failed(line: dict[str, Any], message: str) -> None:
        await jobs.update_one(
            {"_id": job_id},
            {
                "$inc": {"failed": 1},
                "$push": {"errors": {"$each": [{"text": line["text"], "message": message[:300]}], "$slice": -KEEP_ERRORS}},
                "$set": {"updatedAt": now(), "heartbeat": now()},
            },
        )

    async def make(line: dict[str, Any]) -> None:
        for attempt in range(ATTEMPTS):
            if stop.is_set():
                return
            try:
                wav = await gemini_tts.speak(key, line["text"], lang, job["voice"])
                clip_id, _ = await audio_store.put(wav, "audio/wav", line=True)
                await voice_repo.put(
                    db,
                    skill=skill,
                    lang=lang,
                    text=line["text"],
                    base=line.get("base", ""),
                    clip_id=clip_id,
                    status=status,
                    group=line.get("group"),
                    updated_by=job["createdBy"],
                )
                await jobs.update_one({"_id": job_id}, {"$inc": {"made": 1}, "$set": {"updatedAt": now(), "heartbeat": now()}})
                return
            except gemini_tts.TtsError as exc:
                if exc.fatal:
                    fatal.append(str(exc))
                    stop.set()
                    return
                if not exc.retry or attempt == ATTEMPTS - 1:
                    await failed(line, str(exc))
                    return
                wait_s = exc.wait_s if exc.wait_s is not None else BACKOFF_S[min(attempt, len(BACKOFF_S) - 1)]
                await asyncio.sleep(min(wait_s, 120.0))
            except Exception as exc:  # noqa: BLE001 — one bad line must not end the run
                log.exception("skill voice job %s: line failed", job_id)
                await failed(line, f"Could not save this line: {exc}")
                return

    async def worker() -> None:
        while not stop.is_set():
            try:
                line = queue.get_nowait()
            except asyncio.QueueEmpty:
                return
            if await cancelled():
                stop.set()
                return
            await make(line)

    async def heartbeat() -> None:
        # Retries can sleep a minute; the heart must not stop while they do.
        while True:
            await asyncio.sleep(HEARTBEAT_S)
            await jobs.update_one({"_id": job_id}, {"$set": {"heartbeat": now()}})

    beat = asyncio.create_task(heartbeat())
    try:
        await asyncio.gather(*(worker() for _ in range(WORKERS)))
    except Exception:  # noqa: BLE001
        log.exception("skill voice job %s stopped", job_id)
        fatal.append("The run stopped on an unexpected error. Resume to make the rest.")
    finally:
        beat.cancel()

    stamp = now()
    if fatal:
        final = {"status": "failed", "message": fatal[0]}
    elif await cancelled():
        final = {"status": "cancelled", "message": ""}
    else:
        final = {"status": "done", "message": ""}
    await jobs.update_one({"_id": job_id}, {"$set": {**final, "updatedAt": stamp, "heartbeat": stamp, "finishedAt": stamp}})


def out(job: dict[str, Any]) -> dict[str, Any]:
    iso = lambda v: _as_utc(v).isoformat() if v else None  # noqa: E731
    return {
        "id": str(job["_id"]),
        "skill": job["skill"],
        "lang": job["lang"],
        "voice": job["voice"],
        "autoApprove": job.get("autoApprove", False),
        "status": job["status"],
        "message": job.get("message", ""),
        "total": job["total"],
        "made": job["made"],
        "skipped": job["skipped"],
        "failed": job["failed"],
        "errors": job.get("errors", []),
        "cancelRequested": job.get("cancelRequested", False),
        "createdAt": iso(job.get("createdAt")),
        "updatedAt": iso(job.get("updatedAt")),
        "finishedAt": iso(job.get("finishedAt")),
    }
