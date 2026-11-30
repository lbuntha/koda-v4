"""Voice Studio's one-click "make all missing" for one skill in one language.

A long request done the safe way: the browser starts a job (`POST`, 202 with
the job at once), then reads its progress (`GET`). The work runs in the API —
see `app.services.skill_voice_jobs` — so it outlives the tab, a lost
connection and the browser's short-lived sign-in.

    POST /skill-voice-jobs                      start → 202 job (409 if one is running)
    GET  /skill-voice-jobs/latest?skill=&lang=  the newest job for that pair, or 404
    GET  /skill-voice-jobs/{id}                 one job
    POST /skill-voice-jobs/{id}/cancel          stop after the lines in hand
    POST /skill-voice-jobs/{id}/resume          make what is still missing

Lines come from Studio, which already knows them (and has filtered them by
grade); the server makes only those with no recording yet.
"""

from typing import Any, Literal

from bson import ObjectId
from bson.errors import InvalidId
from fastapi import APIRouter, Query
from pydantic import Field, field_validator

from app.deps import AUTHENTICATED, Db
from app.errors import AppError, NotFound
from app.models.common import Model
from app.repos import system as system_repo
from app.routers.skill_voice import GROUP, TEXT_MAX, CanWrite, _check, _clean
from app.services import gemini_tts
from app.services import skill_voice_jobs as jobs

router = APIRouter(prefix="/skill-voice-jobs", tags=["skills"], dependencies=[AUTHENTICATED])

#: More than any skill has (Science: about 900); a guard against a runaway list.
MAX_LINES = 3000


class JobLine(Model):
    text: str
    base: str = ""
    group: str | None = None

    @field_validator("text")
    @classmethod
    def _text(cls, value: str) -> str:
        return _clean(value)

    @field_validator("base")
    @classmethod
    def _base(cls, value: str) -> str:
        text = " ".join(value.split())
        if len(text) > TEXT_MAX:
            raise ValueError(f"Keep a line under {TEXT_MAX} characters.")
        return text

    @field_validator("group")
    @classmethod
    def _group(cls, value: str | None) -> str | None:
        if value is not None and not GROUP.fullmatch(value):
            raise ValueError("A group is a short name like 'correct'.")
        return value


class JobIn(Model):
    skill: str
    lang: str
    voice: Literal["lila", "milo", "zara", "ari"] = "lila"
    auto_approve: bool = Field(default=False, alias="autoApprove")
    lines: list[JobLine] = Field(min_length=1, max_length=MAX_LINES)


def _oid(job_id: str) -> ObjectId:
    try:
        return ObjectId(job_id)
    except (InvalidId, TypeError):
        raise NotFound("No such voice job.", "job_not_found") from None


async def _job(db: Any, job_id: str) -> dict[str, Any]:
    job = await jobs.fresh(db, await db.skill_voice_jobs.find_one({"_id": _oid(job_id)}))
    if not job:
        raise NotFound("No such voice job.", "job_not_found")
    return job


async def _key(db: Any, p: Any) -> str:
    if await system_repo.value_of(db, "ai.libraryVoice", True) is False:
        raise AppError(503, "feature_disabled", "Gemini voice is switched off (ai.libraryVoice).")
    choice = await gemini_tts.key_for(db, p)
    if not choice.key:
        raise AppError(403, "no_gemini_key", choice.reason)
    return choice.key


@router.post("", status_code=202)
async def start(body: JobIn, db: Db, p: CanWrite) -> dict[str, Any]:
    _check(body.skill, body.lang)
    running = await jobs.active(db, body.skill, body.lang)
    if running:
        raise AppError(409, "job_running", "A run for this skill and language is already going. Watch it, or cancel it first.")
    key = await _key(db, p)
    seen: set[str] = set()
    lines = []
    for line in body.lines:
        if line.text in seen:
            continue
        seen.add(line.text)
        lines.append({"text": line.text, "base": line.base, "group": line.group})
    job = await jobs.create(
        db, skill=body.skill, lang=body.lang, voice=body.voice, auto_approve=body.auto_approve, lines=lines, created_by=p.subject_id
    )
    jobs.start(db, job, key)
    return jobs.out(job)


@router.get("/latest")
async def latest(db: Db, _: CanWrite, skill: str = Query(...), lang: str = Query(...)) -> dict[str, Any]:
    _check(skill, lang)
    job = await jobs.fresh(db, await db.skill_voice_jobs.find_one({"skill": skill, "lang": lang}, sort=[("createdAt", -1)]))
    if not job:
        raise NotFound("No voice run for this skill yet.", "job_not_found")
    return jobs.out(job)


@router.get("/{job_id}")
async def one(job_id: str, db: Db, _: CanWrite) -> dict[str, Any]:
    return jobs.out(await _job(db, job_id))


@router.post("/{job_id}/cancel")
async def cancel(job_id: str, db: Db, _: CanWrite) -> dict[str, Any]:
    job = await _job(db, job_id)
    if job["status"] in ("running", "interrupted"):
        await jobs.request_cancel(db, job)
    return jobs.out(await _job(db, job_id))


@router.post("/{job_id}/resume", status_code=202)
async def resume(job_id: str, db: Db, p: CanWrite) -> dict[str, Any]:
    job = await _job(db, job_id)
    if job["status"] == "running":
        raise AppError(409, "job_running", "This run is still going.")
    if await jobs.active(db, job["skill"], job["lang"]):
        raise AppError(409, "job_running", "Another run for this skill and language is going.")
    key = await _key(db, p)
    restarted: dict[str, Any] | None = await jobs.restart(db, job["_id"])
    if not restarted:
        raise AppError(409, "job_running", "This run is still going.")
    jobs.start(db, restarted, key)
    return jobs.out(restarted)
