"""Language paths: one model for every language course (docs/LANGUAGE_PATH_PLAN.md).

Course → units → stops → steps. Children read what is published, a little at
a time: the course index first (small), then one unit's stops when they reach
it, so a phone never downloads a course it is not learning.

Editing is `content:write`; publishing (a unit's structure, a stop's content)
is the owner's (`content:all`), and a stop only goes live when every item in
it is marked OK, the same rule as the first Khmer Path routes, whose stop
shapes and checks this reuses.
"""

from __future__ import annotations

import re
from typing import Annotated, Any

from fastapi import APIRouter
from pydantic import Field, model_validator

from app.deps import AUTHENTICATED, Db
from app.errors import AppError, NotFound
from app.models.common import Model
from app.path_checks import built_in
from app.path_items import to_new, with_legacy
from app.repos import paths as repo
from app.routers.khmer_path import STOP_ID, CanEdit, CanPublish, CanRead, StopDraft, _content, _draft_dump, _out, problems_of
from app.security import principal_can

router = APIRouter(prefix="/paths", tags=["paths"], dependencies=[AUTHENTICATED])

COURSE_ID = re.compile(r"^[a-z]{2,3}(?:-[a-z0-9]{1,8})?$")
UNIT_ID = re.compile(r"^[a-z0-9]{1,8}-u\d{1,3}[a-z]?$")


def _course(raw: str) -> str:
    if not COURSE_ID.fullmatch(raw):
        raise AppError(400, "bad_course_id", f'"{raw}" is not a course.')
    return raw


def _unit(raw: str) -> str:
    if not UNIT_ID.fullmatch(raw):
        raise AppError(400, "bad_unit_id", f'"{raw}" is not a unit.')
    return raw


def _stop(raw: str) -> str:
    if not STOP_ID.fullmatch(raw):
        raise AppError(400, "bad_stop_id", f'"{raw}" is not a stop.')
    return raw


# ------------------------------------------------------------------ shapes


class Tag(Model):
    """Which curriculum a unit covers: one shape for every framework, so MoEYS
    and Cambridge (and later math and science) are tagged and shown alike."""

    framework: str = Field(min_length=2, max_length=24, pattern=r"^[a-z0-9-]+$")
    stage: str = Field(default="", max_length=24)
    code: str = Field(default="", max_length=24)
    label: str = Field(default="", max_length=160)


LANG = Annotated[str, Field(pattern=r"^[a-z]{2,3}$")]
TILE_RULES = ("khmer", "letters", "typed")
SYMBOL = Annotated[str, Field(min_length=1, max_length=8)]


class LetterClass(Model):
    """A kind of letter a course teaches apart (Khmer's two consonant series, English vowels and consonants)."""

    id: str = Field(min_length=1, max_length=16, pattern=r"^[a-z0-9-]+$")
    name: dict[str, Annotated[str, Field(max_length=60)]] = Field(default_factory=dict, max_length=8)


class CourseIn(Model):
    """A course's settings: what language it teaches, what language meanings are written in, how words split into tiles."""

    language: LANG
    # The languages learners may get help in (meanings, hints, sounds-like). May be empty.
    help: list[LANG] = Field(default_factory=list, max_length=8)
    title: dict[str, Annotated[str, Field(max_length=80)]] = Field(default_factory=dict, max_length=8)
    tiles: str = Field(default="letters", pattern="^(" + "|".join(TILE_RULES) + ")$")
    classes: list[LetterClass] = Field(default_factory=list, max_length=8)
    # Letters that look alike (b d p q; ក គ ត): wrong answers in "find the same" and spelling.
    lookalikes: list[Annotated[list[SYMBOL], Field(min_length=2, max_length=12)]] = Field(default_factory=list, max_length=60)
    # Letter teams kept as one tile when a word is split (sh, igh). Only the "letters" rule uses them.
    teams: list[SYMBOL] = Field(default_factory=list, max_length=120)
    order: int = Field(default=0, ge=0, le=10_000)


def _course_out(row: dict[str, Any]) -> dict[str, Any]:
    """A course and its settings; a course saved before settings existed gets its language's defaults."""
    language = row.get("language") or row["id"]
    return {
        "id": row["id"],
        "language": language,
        "help": row["help"] if isinstance(row.get("help"), list) else [row.get("helper") or "en"],
        "title": row.get("title") or {},
        "tiles": row.get("tiles") or ("khmer" if language == "km" else "letters"),
        "classes": row.get("classes") or [],
        "lookalikes": row.get("lookalikes") or [],
        "teams": row.get("teams") or [],
        "order": row.get("order", 0),
        "published": bool(row.get("published")),
    }


class UnitIn(Model):
    title: dict[str, Annotated[str, Field(max_length=80)]] = Field(default_factory=dict, max_length=8)
    order: int = Field(ge=0, le=10_000)
    stops: list[Annotated[str, Field(pattern=STOP_ID.pattern)]] = Field(default_factory=list, max_length=60)
    tags: list[Tag] = Field(default_factory=list, max_length=12)
    #: Who the unit is for, [from, to] years old; none: every age. Below a learner it starts open,
    #: more than a year above it is held back, as a skill's lesson age bands are.
    ages: Annotated[list[Annotated[int, Field(ge=3, le=99)]], Field(min_length=2, max_length=2)] | None = None

    @model_validator(mode="after")
    def _ages_in_order(self) -> UnitIn:
        if self.ages and self.ages[0] > self.ages[1]:
            raise ValueError("ages must be [from, to] with from <= to")
        return self


def _unit_out(row: dict[str, Any]) -> dict[str, Any]:
    keep = ("id", "course", "order", "title", "stops", "tags", "ages", "published", "publishedAt", "updatedBy")
    out = {k: row.get(k) for k in keep}
    out["updatedAt"] = row["updatedAt"].isoformat() if row.get("updatedAt") else None
    return out


def unit_problems(unit: dict[str, Any], others: list[dict[str, Any]]) -> list[str]:
    """Why a unit's structure cannot go live. A stop belongs to one unit only."""
    out: list[str] = []
    if not any((unit.get("title") or {}).values()):
        out.append("The unit has no title.")
    if not unit.get("stops"):
        out.append("The unit has no stops.")
    if len(set(unit.get("stops") or [])) != len(unit.get("stops") or []):
        out.append("A stop is listed twice.")
    elsewhere = {s: o["id"] for o in others if o["id"] != unit["id"] for s in o.get("stops") or []}
    for s in unit.get("stops") or []:
        if s in elsewhere:
            out.append(f'"{s}" is already in unit {elsewhere[s]}.')
    return out


async def _stops_not_live(db: Any, course: str, stops: list[str]) -> list[str]:
    """A unit goes live only when each of its stops is: children read published content, never drafts.
    Khmer's built-in consonants and unit checks play without it (`path_checks.built_in`)."""
    rows = {r["id"]: r for r in await repo.list_stops(db, course, stops)}
    waiting = [s for s in stops if not (rows.get(s) or {}).get("published") and not built_in(course, s, (rows.get(s) or {}).get("draft"))]
    if not waiting:
        return []
    return [f"{len(waiting)} of its stops are not live yet: {', '.join(waiting[:5])}{' …' if len(waiting) > 5 else ''}."]


# ------------------------------------------------------------------ readers


@router.get("/courses")
async def courses(db: Db, _: CanRead) -> dict[str, Any]:
    """The index children start from: every live course and its live units (no content)."""
    out = []
    for c in await repo.list_courses(db, published_only=True):
        units = await repo.list_units(db, c["id"], published_only=True)
        # What the path draws for a stop that is not a built-in letter, before its unit's content is downloaded.
        symbols = await repo.published_symbols(db, c["id"])
        listed = [{**_unit_out(u), "symbols": {s: symbols[s] for s in u.get("stops") or [] if s in symbols}} for u in units]
        out.append({**_course_out(c), "units": listed})
    return {"courses": out}


@router.get("/{course}/units/{unit}")
async def unit_content(course: str, unit: str, db: Db, _: CanRead) -> dict[str, Any]:
    """One live unit and the published content of its stops: what a phone downloads when a child reaches it."""
    row = await repo.get_unit(db, _course(course), _unit(unit))
    if row is None or not row.get("published"):
        raise NotFound("No such unit.", "unit_not_found")
    stops = await repo.list_published_stops(db, course, list(row.get("stops") or []))
    # The new item shape, with the old fields beside it for apps that still read them.
    return {"unit": _unit_out(row), "stops": [with_legacy(to_new(s)) for s in stops]}


# ------------------------------------------------------------------ studio: units


@router.get("/studio/courses")
async def studio_courses(db: Db, p: CanEdit) -> dict[str, Any]:
    """Every course, live or not, for the Studio's course picker."""
    rows = await repo.list_courses(db, published_only=False)
    return {"courses": [_course_out(c) for c in rows], "canPublish": principal_can(p, "content:all")}


@router.post("/studio/courses")
async def create_course(body: CourseIn, db: Db, p: CanEdit) -> dict[str, Any]:
    """A new course, not live. Its id is its language (fr), or the language and a number when that is taken (fr-2)."""
    taken = {c["id"] for c in await repo.list_courses(db, published_only=False)}
    course = (
        body.language
        if body.language not in taken
        else next(f"{body.language}-{n}" for n in range(2, 1000) if f"{body.language}-{n}" not in taken)
    )
    order = body.order or len(taken) + 1
    return _course_out(await repo.save_course(db, course, {**body.model_dump(), "order": order}, p.subject_id))


@router.put("/studio/courses/{course}")
async def save_course(course: str, body: CourseIn, db: Db, p: CanEdit) -> dict[str, Any]:
    if await repo.get_course(db, _course(course)) is None:
        raise NotFound("No such course.", "course_not_found")
    return _course_out(await repo.save_course(db, course, body.model_dump(), p.subject_id))


async def _set_course_live(course: str, db: Any, published: bool, by: str) -> dict[str, Any]:
    if await repo.get_course(db, _course(course)) is None:
        raise NotFound("No such course.", "course_not_found")
    row = await repo.set_course_published(db, course, published, by)
    assert row is not None
    return _course_out(row)


@router.post("/studio/courses/{course}/publish")
async def publish_course(course: str, db: Db, p: CanPublish) -> dict[str, Any]:
    return await _set_course_live(course, db, True, p.subject_id)


@router.post("/studio/courses/{course}/unpublish")
async def unpublish_course(course: str, db: Db, p: CanPublish) -> dict[str, Any]:
    return await _set_course_live(course, db, False, p.subject_id)


@router.get("/studio/{course}")
async def studio_course(course: str, db: Db, p: CanEdit) -> dict[str, Any]:
    """A course's units, published or not, and where each stands. No stop content: a unit opens on its own."""
    if await repo.get_course(db, _course(course)) is None:
        raise NotFound("No such course.", "course_not_found")
    units = await repo.list_units(db, course, published_only=False)
    return {
        "units": [{**_unit_out(u), "problems": unit_problems(u, units)} for u in units],
        "canPublish": principal_can(p, "content:all"),
    }


@router.put("/studio/{course}/units/{unit}")
async def save_unit(course: str, unit: str, body: UnitIn, db: Db, p: CanEdit) -> dict[str, Any]:
    if await repo.get_course(db, _course(course)) is None:
        raise NotFound("No such course.", "course_not_found")
    return _unit_out(await repo.save_unit(db, course, _unit(unit), body.model_dump(), p.subject_id))


async def _set_published(course: str, unit: str, db: Any, published: bool, by: str) -> dict[str, Any]:
    row = await repo.get_unit(db, _course(course), _unit(unit))
    if row is None:
        raise NotFound("No such unit.", "unit_not_found")
    if published:
        found = unit_problems(row, await repo.list_units(db, course, published_only=False))
        found += await _stops_not_live(db, course, list(row.get("stops") or []))
        if found:
            raise AppError(422, "not_publishable", "; ".join(found[:3]))
    out = await repo.set_unit_published(db, course, unit, published, by)
    assert out is not None
    return _unit_out(out)


@router.post("/studio/{course}/units/{unit}/publish")
async def publish_unit(course: str, unit: str, db: Db, p: CanPublish) -> dict[str, Any]:
    return await _set_published(course, unit, db, True, p.subject_id)


@router.post("/studio/{course}/units/{unit}/unpublish")
async def unpublish_unit(course: str, unit: str, db: Db, p: CanPublish) -> dict[str, Any]:
    return await _set_published(course, unit, db, False, p.subject_id)


# ------------------------------------------------------------------ studio: stops


@router.get("/studio/{course}/stops")
async def studio_course_stops(course: str, db: Db, _: CanEdit) -> dict[str, Any]:
    """Every stop of a course's units in one answer ("Play this course", sound names, AI's taught-before list),
    and what still keeps each from going live, for the course's "what's left" checklist."""
    info = await repo.get_course(db, _course(course))
    if info is None:
        raise NotFound("No such course.", "course_not_found")
    units = await repo.list_units(db, course, published_only=False)
    rows = await repo.list_stops(db, course, [s for u in units for s in (u.get("stops") or [])])
    found = await problems_of(db, [r.get("draft") or {} for r in rows], _course_out(info))
    return {"stops": [_out(r).model_dump() for r in rows], "problems": {r["id"]: f for r, f in zip(rows, found, strict=True)}}


@router.get("/studio/{course}/units/{unit}/stops")
async def studio_unit_stops(course: str, unit: str, db: Db, _: CanEdit) -> dict[str, Any]:
    row = await repo.get_unit(db, _course(course), _unit(unit))
    if row is None:
        raise NotFound("No such unit.", "unit_not_found")
    rows = await repo.list_stops(db, course, list(row.get("stops") or []))
    info = await repo.get_course(db, course)
    found = await problems_of(db, [r.get("draft") or {} for r in rows], _course_out(info) if info else None)
    return {"stops": [_out(r).model_dump() for r in rows], "problems": {r["id"]: f for r, f in zip(rows, found, strict=True)}}


@router.put("/studio/{course}/stops/{stop}")
async def save_stop(course: str, stop: str, body: StopDraft, db: Db, p: CanEdit) -> dict[str, Any]:
    if await repo.get_course(db, _course(course)) is None:
        raise NotFound("No such course.", "course_not_found")
    return _out(await repo.save_stop(db, course, _stop(stop), _draft_dump(body), p.subject_id)).model_dump()


@router.post("/studio/{course}/stops/{stop}/publish")
async def publish_stop(course: str, stop: str, db: Db, p: CanPublish) -> dict[str, Any]:
    row = await repo.get_stop(db, _course(course), _stop(stop))
    if row is None:
        raise NotFound(f'No content for stop "{stop}".', "stop_not_found")
    info = await repo.get_course(db, course)
    (found,) = await problems_of(db, [row.get("draft") or {}], _course_out(info) if info else None)
    if found:
        raise AppError(422, "not_publishable", "; ".join(found[:3]) + (" …" if len(found) > 3 else ""))
    return _out(await repo.publish_stop(db, course, stop, _content(row["draft"]), p.subject_id)).model_dump()


@router.post("/studio/{course}/stops/{stop}/unpublish")
async def unpublish_stop(course: str, stop: str, db: Db, _: CanPublish) -> dict[str, Any]:
    row = await repo.unpublish_stop(db, _course(course), _stop(stop))
    if row is None:
        raise NotFound(f'No content for stop "{stop}".', "stop_not_found")
    return _out(row).model_dump()
