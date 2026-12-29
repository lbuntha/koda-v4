"""Read-only spelling recordings for Library playback."""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends

from app.deps import AUTHENTICATED, Db, require
from app.errors import NotFound
from app.models.auth import Principal
from app.models.common import Model
from app.repos import sound_names as repo

CanRead = Annotated[Principal, Depends(require("settings:read"))]

router = APIRouter(prefix="/sound-names", tags=["sound-names"], dependencies=[AUTHENTICATED])


class SoundNames(Model):
    voices: dict[str, str]
    names: dict[str, str]


async def _course(db: Any, course: str) -> None:
    if course not in {"km", "en"} and not await db.sound_names.find_one({"course": course}):
        raise NotFound("No such course.", "course_not_found")


@router.get("/{course}")
async def list_sound_names(course: str, db: Db, _: CanRead) -> SoundNames:
    await _course(db, course)
    return SoundNames(**await repo.voices(db, course))
