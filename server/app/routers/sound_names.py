"""Sound names, by course: GET for every learner (a device keeps a copy), PUT for content editors."""

from __future__ import annotations

import re
import unicodedata
from typing import Annotated, Any

from fastapi import APIRouter, Depends

from app import audio_store
from app.deps import AUTHENTICATED, Db, require
from app.errors import AppError, NotFound
from app.khmer_spelling import spelling_units
from app.models.auth import Principal
from app.models.common import Model
from app.repos import sound_names as repo

CanRead = Annotated[Principal, Depends(require("settings:read"))]
CanEdit = Annotated[Principal, Depends(require("content:write"))]

router = APIRouter(prefix="/sound-names", tags=["sound-names"], dependencies=[AUTHENTICATED])

CLIP_ID = re.compile(r"^[0-9a-f]{64}$")
MAX_UNIT = 8
MAX_NAME = 40


class SoundNames(Model):
    voices: dict[str, str]
    names: dict[str, str]


class SoundNameWrite(Model):
    unit: str
    clip: str | None = None
    name: str | None = None


def is_khmer_unit(unit: str) -> bool:
    """One Khmer spelling unit: 1–3 Khmer characters that split into exactly itself."""
    if not unit or len(unit) > 3 or not all(0x1780 <= ord(c) <= 0x17FF for c in unit):
        return False
    return spelling_units(unit) == [unit]


def _is_piece(unit: str) -> bool:
    """A piece of another course: a few characters, no spaces or control characters."""
    if not 0 < len(unit) <= MAX_UNIT or unit != unicodedata.normalize("NFC", unit):
        return False
    return not any(c.isspace() or unicodedata.category(c) == "Cc" for c in unit)


async def _course(db: Any, course: str) -> None:
    if course not in {"km", "en"} and not await db.sound_names.find_one({"course": course}):
        raise NotFound("No such course.", "course_not_found")


@router.get("/{course}")
async def list_sound_names(course: str, db: Db, _: CanRead) -> SoundNames:
    await _course(db, course)
    return SoundNames(**await repo.voices(db, course))


@router.put("/{course}")
async def put_sound_name(course: str, body: SoundNameWrite, db: Db, p: CanEdit) -> SoundNames:
    await _course(db, course)
    if not (is_khmer_unit(body.unit) if course == "km" else _is_piece(body.unit)):
        raise AppError(400, "invalid_unit", "That is not one piece of this course.")
    changes: dict[str, Any] = {}
    if "clip" in body.model_fields_set:
        if body.clip is not None and (not CLIP_ID.fullmatch(body.clip) or await audio_store.missing({body.clip})):
            raise AppError(422, "missing_audio", "Upload the recording first.")
        changes["clip"] = body.clip
    # What the voice says for a piece. Khmer's classroom names stay in the app; its
    # name here is only how an editor writes the sound for the AI voice ("kaw").
    if "name" in body.model_fields_set:
        name = (body.name or "").strip()
        if len(name) > MAX_NAME:
            raise AppError(400, "invalid_name", f"A name is at most {MAX_NAME} characters.")
        changes["name"] = name or None
    if changes:
        await repo.save(db, course, body.unit, changes, p.subject_id)
    return SoundNames(**await repo.voices(db, course))
