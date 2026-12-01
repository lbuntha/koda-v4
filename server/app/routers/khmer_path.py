"""The Khmer Path's reading content: drafted and checked by editors, published by the owner.

Reading what is published is `settings:read`, which every signed-in device has
(a child's tablet downloads it once and keeps it for offline use).

Editing is `content:write` — the people who already write books and puzzles —
and every item carries its own "OK" mark, set by whoever checked the Khmer.
Publishing is `content:all`, the Koda owner's, and only works when every item
in the stop is marked OK: nothing reaches a child that a Khmer reader has not
passed. What is published is a frozen copy, so editing a live stop changes
nothing for children until it is published again.
"""

from __future__ import annotations

import re
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends
from pydantic import Field, model_validator

from app.deps import AUTHENTICATED, CurrentPrincipal, Db, require
from app.errors import AppError, Forbidden, NotFound
from app.models.auth import Principal
from app.models.common import Model
from app.rebus_verify import icon_ids
from app.repos import khmer_path as repo
from app.repos import library as library_repo
from app.security import principal_can

router = APIRouter(prefix="/khmer-path", tags=["khmer-path"], dependencies=[AUTHENTICATED])

CanRead = Annotated[Principal, Depends(require("settings:read"))]


def _may_edit(p: CurrentPrincipal) -> Principal:
    if not principal_can(p, "content:write"):
        raise Forbidden("Editing the Khmer Path needs the content permission. Ask a Koda admin.", "not_a_content_editor")
    return p


def _may_publish(p: CurrentPrincipal) -> Principal:
    if not principal_can(p, "content:all"):
        raise Forbidden("Only the Koda owner publishes the Khmer Path.", "not_the_owner")
    return p


CanEdit = Annotated[Principal, Depends(_may_edit)]
CanPublish = Annotated[Principal, Depends(_may_publish)]

STOP_ID = re.compile(r"^(?:[a-z0-9]{1,12}|check-\d{1,2})$")
# A recording or a photo in the library's stores: its id is the SHA-256 of its bytes.
HASH = r"[0-9a-f]{64}"
CLIP = Annotated[str, Field(pattern=f"^{HASH}$")]
# A picture: one of Koda's icons by name, or a photo (`photo-<hash>`) as books store them.
PHOTO_PREFIX = "photo-"
PICTURE = Annotated[str, Field(max_length=80, pattern=f"^(?:[a-z0-9][a-z0-9-]{{0,39}}|{PHOTO_PREFIX}{HASH})$")]
SHORT = 40
LONG = 160


def _id(raw: str) -> str:
    if not STOP_ID.fullmatch(raw):
        raise AppError(400, "bad_stop_id", f'"{raw}" is not a Khmer Path stop.')
    return raw


# ------------------------------------------------------------------ shapes


class Word(Model):
    km: str = Field(min_length=1, max_length=SHORT)
    say: str = Field(default="", max_length=SHORT)
    en: str = Field(default="", max_length=LONG)
    picture: PICTURE | None = None
    # A person's (or the AI's) reading of it, a library clip. Changing the word drops it.
    audio: CLIP | None = None
    # The pieces a child puts in order to build it (ច · េ · ក). Empty: not built.
    tiles: list[Annotated[str, Field(min_length=1, max_length=8)]] = Field(default_factory=list, max_length=10)
    ok: bool = False


class Sentence(Model):
    km: str = Field(min_length=1, max_length=LONG)
    en: str = Field(default="", max_length=LONG)
    question: str = Field(default="", max_length=LONG)
    choices: list[Annotated[str, Field(min_length=1, max_length=SHORT)]] = Field(default_factory=list, max_length=4)
    answer: str = Field(default="", max_length=SHORT)
    # Pictures for the choices, by choice — when the question is answered with pictures.
    pictures: list[PICTURE | None] = Field(default_factory=list, max_length=4)
    audio: CLIP | None = None
    ok: bool = False


class Meet(Model):
    """Meeting a letter: how it sounds, a hint for English speakers, and a word that starts with it."""

    # What is being learned, as written: ក, ា, ្ក, "sh". Empty: the stop's own letter (the first consonants).
    symbol: str = Field(default="", max_length=12)
    name: str = Field(default="", max_length=SHORT)
    hint: str = Field(default="", max_length=LONG)
    word: Word | None = None
    ok: bool = False


#: The steps a stop can ask for, the same for every language (docs/LANGUAGE_PATH_PLAN.md).
Step = Literal["meet", "find", "write", "read", "spell", "sentence"]


class StopDraft(Model):
    # What the child does here, in order. Empty: the app's own default for the stop.
    steps: list[Step] = Field(default_factory=list, max_length=6)
    sounds: list[Annotated[str, Field(min_length=1, max_length=12)]] = Field(default_factory=list, max_length=48)
    sounds_ok: bool = Field(default=False, alias="soundsOk")
    # A recording for each sound, by the sound.
    sound_audio: dict[str, CLIP] = Field(default_factory=dict, alias="soundAudio", max_length=48)
    # Letter stops only.
    meet: Meet | None = None
    words: list[Word] = Field(default_factory=list, max_length=12)
    sentences: list[Sentence] = Field(default_factory=list, max_length=16)
    # Words to build at a check stop.
    build: list[Word] = Field(default_factory=list, max_length=12)
    note: str = Field(default="", max_length=600)

    @model_validator(mode="after")
    def _answers_are_choices(self) -> StopDraft:
        for s in self.sentences:
            if s.choices and s.answer and s.answer not in s.choices:
                raise ValueError(f'"{s.answer}" is not one of the choices for "{s.km}".')
        return self


class StopOut(Model):
    id: str
    draft: dict[str, Any]
    rev: int
    publishedRev: int | None
    publishedAt: str | None
    updatedAt: str
    updatedBy: str | None = None
    # Saved since it was published: children still read the older revision.
    changed: bool


def _draft_dump(d: StopDraft) -> dict[str, Any]:
    return d.model_dump(by_alias=True)


def _content(draft: dict[str, Any]) -> dict[str, Any]:
    """What a child gets: the draft without the editors' marks and notes."""

    def clean(row: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in row.items() if k != "ok"}

    meet = draft.get("meet")
    sounds = draft.get("sounds") or []
    return {
        "steps": draft.get("steps") or [],
        "sounds": sounds,
        "soundAudio": {k: v for k, v in (draft.get("soundAudio") or {}).items() if k in sounds},
        "meet": ({**clean(meet), "word": clean(meet["word"]) if meet.get("word") else None} if meet else None),
        "words": [clean(w) for w in draft.get("words") or []],
        "sentences": [clean(s) for s in draft.get("sentences") or []],
        "build": [clean(w) for w in draft.get("build") or []],
    }


def _out(row: dict[str, Any]) -> StopOut:
    pub = row.get("published")
    draft = row.get("draft") or {}
    return StopOut(
        id=row["id"],
        draft=draft,
        rev=int(row.get("rev") or 0),
        publishedRev=pub["rev"] if pub else None,
        publishedAt=pub.get("publishedAt") if pub else None,
        updatedAt=row["updatedAt"].isoformat(),
        updatedBy=row.get("updatedBy"),
        changed=bool(pub and _content(draft) != _content(pub)),
    )


def photos_in(draft: dict[str, Any]) -> set[str]:
    """The library photos a draft shows, by image id."""
    meet = draft.get("meet") or {}
    rows = [*(draft.get("words") or []), *(draft.get("build") or []), *([meet["word"]] if meet.get("word") else [])]
    keys = [w.get("picture") for w in rows]
    keys += [p for s in draft.get("sentences") or [] for p in s.get("pictures") or []]
    return {k[len(PHOTO_PREFIX) :] for k in keys if k and k.startswith(PHOTO_PREFIX)}


def problems(draft: dict[str, Any], missing_photos: set[str] | frozenset[str] = frozenset()) -> list[str]:
    """Why a stop cannot go live yet. Empty means it can."""
    out: list[str] = []
    words, sentences, build, sounds = (draft.get(k) or [] for k in ("words", "sentences", "build", "sounds"))
    meet = draft.get("meet")
    if not (words or sentences or build or sounds or meet):
        out.append("There is nothing to read in this stop yet.")
    if sounds and not draft.get("soundsOk"):
        out.append("The sounds are not marked OK.")
    icons = icon_ids()

    def picture(key: str | None) -> None:
        if not key:
            return
        if key.startswith(PHOTO_PREFIX):
            if key[len(PHOTO_PREFIX) :] in missing_photos:
                out.append("A picture is missing from the library. Choose it again.")
        elif f"rebus-{key}" not in icons:
            out.append(f"Koda has no picture called {key}.")

    def word(w: dict[str, Any], ok: bool) -> None:
        if not ok:
            out.append(f"{w['km']} is not marked OK.")
        if w.get("tiles") and "".join(w["tiles"]) != w["km"]:
            out.append(f"The tiles for {w['km']} do not spell it.")
        picture(w.get("picture"))

    # The meeting is checked only when the child sees it (a Meet step, or the default steps).
    steps = draft.get("steps") or []
    if meet and (not steps or "meet" in steps):
        if not meet.get("ok"):
            out.append("Meeting the letter is not marked OK.")
        if meet.get("word"):
            word(meet["word"], True)
    for w in [*words, *build]:
        word(w, bool(w.get("ok")))
    for s in sentences:
        if not s.get("ok"):
            out.append(f"{s['km']} is not marked OK.")
        if s.get("question") and (len(s.get("choices") or []) < 2 or not s.get("answer")):
            out.append(f"The question for {s['km']} needs at least two choices and an answer.")
        for p in s.get("pictures") or []:
            picture(p)
    return out


async def problems_of(db: Any, drafts: list[dict[str, Any]]) -> list[list[str]]:
    """`problems` for several drafts, with one look in the library for their photos."""
    wanted: set[str] = set().union(*(photos_in(d) for d in drafts)) if drafts else set()
    missing = await library_repo.missing_images(db, wanted)
    return [problems(d, missing) for d in drafts]


# ------------------------------------------------------------------ readers


@router.get("/stops")
async def published_stops(db: Db, _: CanRead) -> dict[str, list[dict[str, Any]]]:
    """Everything children read on the path, one entry per published stop."""
    return {"stops": await repo.list_published(db)}


# ------------------------------------------------------------------ studio


@router.get("/studio/stops")
async def studio_stops(db: Db, p: CanEdit) -> dict[str, Any]:
    rows = await repo.list_all(db)
    return {
        "stops": [_out(r).model_dump() for r in rows],
        "problems": dict(zip([r["id"] for r in rows], await problems_of(db, [r.get("draft") or {} for r in rows]), strict=True)),
        "canPublish": principal_can(p, "content:all"),
    }


@router.put("/studio/stops/{stop_id}")
async def save_stop(stop_id: str, body: StopDraft, db: Db, p: CanEdit) -> StopOut:
    return _out(await repo.save_draft(db, _id(stop_id), _draft_dump(body), p.subject_id))


@router.post("/studio/stops/{stop_id}/publish")
async def publish_stop(stop_id: str, db: Db, p: CanPublish) -> StopOut:
    row = await repo.get(db, _id(stop_id))
    if row is None:
        raise NotFound(f'No content for stop "{stop_id}".', "stop_not_found")
    (found,) = await problems_of(db, [row.get("draft") or {}])
    if found:
        raise AppError(422, "not_publishable", "; ".join(found[:3]) + (" …" if len(found) > 3 else ""))
    return _out(await repo.publish(db, row["id"], _content(row["draft"]), p.subject_id))


@router.post("/studio/stops/{stop_id}/unpublish")
async def unpublish_stop(stop_id: str, db: Db, _: CanPublish) -> StopOut:
    row = await repo.unpublish(db, _id(stop_id))
    if row is None:
        raise NotFound(f'No content for stop "{stop_id}".', "stop_not_found")
    return _out(row)
