"""A skill's recorded voice in another language (Khmer first).

Children read the approved lines of one skill in one language and keep them on
the device, so the voice still plays with no network. Studio reads every row,
drafts included, and writes them; that takes `content:write`, the right that
already governs the Library's recordings.

The audio itself is uploaded and served by the Library's `/library/audio`
routes — the same content-addressed store — so a row here only names a clip.
"""

import re
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Response
from pydantic import Field, field_validator

from app import audio_store
from app.deps import AUTHENTICATED, CurrentPrincipal, Db, require
from app.errors import AppError, Forbidden, NotFound
from app.models.auth import Principal
from app.models.common import Model
from app.repos import skill_voice as repo
from app.security.permissions import principal_can
from app.services import skill_voice_jobs as jobs

router = APIRouter(prefix="/skill-voice", tags=["skills"], dependencies=[AUTHENTICATED])

CanRead = Annotated[Principal, Depends(require("settings:read"))]


def _may_record(p: CurrentPrincipal) -> Principal:
    if not principal_can(p, "content:write"):
        raise Forbidden("Only an operator can record a skill's voice.", "not_an_operator")
    return p


CanWrite = Annotated[Principal, Depends(_may_record)]

SKILL = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
LANG = re.compile(r"^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$")
#: The voice every skill shares. A skill's English ships inside the app; the
#: shared voice also takes English recordings, for what Koda says app-wide.
COMMON = "common"
CLIP_ID = re.compile(r"^[0-9a-f]{64}$")
GROUP = re.compile(r"^[a-z][a-z0-9-]{0,31}$")
#: Longer than any line a skill says; short enough to refuse a pasted page.
TEXT_MAX = 400


def _check(skill: str, lang: str) -> None:
    if not SKILL.fullmatch(skill) or len(skill) > 64 or not LANG.fullmatch(lang) or (lang == "en" and skill != COMMON):
        raise AppError(400, "bad_key", "That is not a skill id and a language it can be recorded in.")


def _clean(value: str) -> str:
    # The same spacing rule the app uses to look a line up.
    text = " ".join(value.split())
    if not text:
        raise ValueError("A line cannot be empty.")
    if len(text) > TEXT_MAX:
        raise ValueError(f"Keep a line under {TEXT_MAX} characters.")
    return text


class LineIn(Model):
    text: str
    #: The English line it was made from. Empty for a line Studio only knows
    #: because the app said it while someone played the skill.
    base: str = ""
    clip_id: str = Field(alias="clipId")
    status: Literal["draft", "approved"] = "draft"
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

    @field_validator("clip_id")
    @classmethod
    def _clip(cls, value: str) -> str:
        if not CLIP_ID.fullmatch(value):
            raise ValueError("That is not a recording id.")
        return value

    @field_validator("group")
    @classmethod
    def _group(cls, value: str | None) -> str | None:
        if value is not None and not GROUP.fullmatch(value):
            raise ValueError("A group is a short name like 'correct'.")
        return value


class LineRef(Model):
    text: str

    @field_validator("text")
    @classmethod
    def _text(cls, value: str) -> str:
        return _clean(value)


def _out(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "text": row["text"],
        "base": row["base"],
        "clipId": row["clipId"],
        "status": row["status"],
        "group": row.get("group"),
        "updatedAt": row["updatedAt"].isoformat(),
    }


# Before `/{skill}/{lang}`: the first matching route wins, and "_summary" is no
# skill id (the pattern refuses the underscore), so the two can never collide.
@router.get("/_summary/{lang}")
async def summary(lang: str, db: Db, _: CanWrite) -> dict[str, Any]:
    """Every skill's saved lines in one language, for Voice Studio's overview.

    Lines come as `[text, status]` pairs: Studio knows which lines each skill
    says and matches them, so it can count what is missing for the grades it
    shows. Each skill's newest "make all" run comes along, as a job.
    """
    _check("every-skill", lang)
    skills: dict[str, dict[str, Any]] = {}
    async for row in db.skill_voice.find({"lang": lang}, {"_id": 0, "skill": 1, "text": 1, "status": 1}):
        skills.setdefault(row["skill"], {"rows": [], "job": None})["rows"].append([row["text"], row["status"]])
    newest = db.skill_voice_jobs.aggregate(
        [
            {"$match": {"lang": lang}},
            {"$sort": {"createdAt": -1}},
            {"$group": {"_id": "$skill", "job": {"$first": "$$ROOT"}}},
        ]
    )
    async for group in newest:
        job = await jobs.fresh(db, group["job"])
        if job:
            skills.setdefault(job["skill"], {"rows": [], "job": None})["job"] = jobs.out(job)
    return {"lang": lang, "skills": skills}


@router.get("/{skill}/{lang}")
async def approved(skill: str, lang: str, db: Db, _: CanRead, response: Response) -> dict[str, Any]:
    """What a device plays: `{updatedAt, lines: [{text, clipId, group}]}`, approved only."""
    _check(skill, lang)
    response.headers["Cache-Control"] = "no-cache"
    lines = [
        {"text": r["text"], "clipId": r["clipId"], "group": r.get("group")} for r in await repo.rows(db, skill, lang, approved_only=True)
    ]
    return {"skill": skill, "lang": lang, "updatedAt": await repo.last_change(db, skill, lang), "lines": lines}


@router.get("/{skill}/{lang}/rows")
async def all_rows(skill: str, lang: str, db: Db, _: CanWrite) -> dict[str, Any]:
    """Every row, drafts included — what Studio shows."""
    _check(skill, lang)
    return {"rows": [_out(r) for r in await repo.rows(db, skill, lang, approved_only=False)]}


@router.put("/{skill}/{lang}")
async def save(skill: str, lang: str, body: LineIn, db: Db, p: CanWrite) -> dict[str, Any]:
    _check(skill, lang)
    if await audio_store.missing({body.clip_id}):
        raise AppError(422, "missing_audio", "That recording was not uploaded. Record it again.")
    row = await repo.put(
        db,
        skill=skill,
        lang=lang,
        text=body.text,
        base=body.base,
        clip_id=body.clip_id,
        status=body.status,
        group=body.group,
        updated_by=p.subject_id,
    )
    return _out(row)


@router.post("/{skill}/{lang}/remove", status_code=204)
async def remove(skill: str, lang: str, body: LineRef, db: Db, _: CanWrite) -> Response:
    _check(skill, lang)
    if not await repo.remove(db, skill, lang, body.text):
        raise NotFound("That line has no recording.", "line_not_found")
    return Response(status_code=204)
