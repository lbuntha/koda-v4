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
from app.path_checks import content_problems
from app.path_items import to_new, with_legacy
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


LANG = Annotated[str, Field(pattern=r"^[a-z]{2,3}$")]


class HelpText(Model):
    """Help for a learner who reads this language: what it means, how it sounds in their script, a hint, and the meaning said aloud."""

    meaning: str = Field(default="", max_length=LONG)
    sayAs: str = Field(default="", max_length=SHORT)
    hint: str = Field(default="", max_length=LONG)
    audio: CLIP | None = None


Help = dict[LANG, HelpText]


class Word(Model):
    text: str = Field(min_length=1, max_length=SHORT)
    help: Help = Field(default_factory=dict, max_length=8)
    picture: PICTURE | None = None
    # A person's (or the AI's) reading of it, a library clip. Changing the word drops it.
    audio: CLIP | None = None
    # The pieces a child puts in order to build it (ច · េ · ក). Empty: not built.
    tiles: list[Annotated[str, Field(min_length=1, max_length=8)]] = Field(default_factory=list, max_length=10)
    ok: bool = False


class Sentence(Model):
    text: str = Field(min_length=1, max_length=LONG)
    help: Help = Field(default_factory=dict, max_length=8)
    question: str = Field(default="", max_length=LONG)
    choices: list[Annotated[str, Field(min_length=1, max_length=SHORT)]] = Field(default_factory=list, max_length=4)
    answer: str = Field(default="", max_length=SHORT)
    # Pictures for the choices, by choice — when the question is answered with pictures.
    pictures: list[PICTURE | None] = Field(default_factory=list, max_length=4)
    audio: CLIP | None = None
    ok: bool = False


class Meet(Model):
    """Meeting a letter: a word that starts with it, and help (how it sounds, a hint) per learner language."""

    help: Help = Field(default_factory=dict, max_length=8)
    # The main key word: the unit's prize picture comes from it.
    word: Word | None = None
    # Other key words: each child is shown one of all of them, the same one every time.
    more: list[Word] = Field(default_factory=list, max_length=4)
    ok: bool = False


#: The steps a stop can ask for, the same for every language (docs/LANGUAGE_PATH_PLAN.md).
Step = Literal["meet", "find", "write", "read", "spell", "sentence"]


class StopDraft(Model):
    # The stop's name in the Studio and on the path, per language ("Book lesson 42").
    title: dict[LANG, Annotated[str, Field(max_length=80)]] = Field(default_factory=dict, max_length=8)
    # What is learned, as written: ក, ា, កក, "sh". Empty for a check.
    symbol: str = Field(default="", max_length=12)
    # Which of the course's kinds of letter it is (Khmer "1" or "2"), if any.
    kind: str = Field(default="", max_length=16, pattern=r"^[a-z0-9-]*$")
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

    @model_validator(mode="before")
    @classmethod
    def _from_the_old_shape(cls, data: Any) -> Any:
        return to_new(data) if isinstance(data, dict) else data

    @model_validator(mode="after")
    def _answers_are_choices(self) -> StopDraft:
        for s in self.sentences:
            if s.choices and s.answer and s.answer not in s.choices:
                raise ValueError(f'"{s.answer}" is not one of the choices for "{s.text}".')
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

    draft = to_new(draft)
    meet = draft.get("meet")
    sounds = draft.get("sounds") or []
    return {
        "title": draft.get("title") or {},
        "symbol": draft.get("symbol") or "",
        "kind": draft.get("kind") or "",
        "steps": draft.get("steps") or [],
        "sounds": sounds,
        "soundAudio": {k: v for k, v in (draft.get("soundAudio") or {}).items() if k in sounds},
        "meet": (
            {**clean(meet), "word": clean(meet["word"]) if meet.get("word") else None, "more": [clean(w) for w in meet.get("more") or []]}
            if meet
            else None
        ),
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
    draft = to_new(draft)
    meet = draft.get("meet") or {}
    rows = [*(draft.get("words") or []), *(draft.get("build") or []), *([meet["word"]] if meet.get("word") else [])]
    keys = [w.get("picture") for w in rows]
    keys += [p for s in draft.get("sentences") or [] for p in s.get("pictures") or []]
    return {k[len(PHOTO_PREFIX) :] for k in keys if k and k.startswith(PHOTO_PREFIX)}


def problems(draft: dict[str, Any], missing_photos: set[str] | frozenset[str] = frozenset()) -> list[str]:
    """Why a stop cannot go live yet. Empty means it can."""
    out: list[str] = []
    draft = to_new(draft)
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
            out.append(f"{w['text']} is not marked OK.")
        if w.get("tiles") and "".join(w["tiles"]) != w["text"]:
            out.append(f"The tiles for {w['text']} do not spell it.")
        picture(w.get("picture"))

    # The meeting is checked only when the child sees it (a Meet step, or the default steps).
    steps = draft.get("steps") or []
    if meet and (not steps or "meet" in steps):
        if not meet.get("ok"):
            out.append("Meeting the letter is not marked OK.")
        if meet.get("word"):
            word(meet["word"], True)
        for w in meet.get("more") or []:
            word(w, True)
    for w in [*words, *build]:
        word(w, bool(w.get("ok")))
    for s in sentences:
        if not s.get("ok"):
            out.append(f"{s['text']} is not marked OK.")
        if s.get("question") and (len(s.get("choices") or []) < 2 or not s.get("answer")):
            out.append(f"The question for {s['text']} needs at least two choices and an answer.")
        for p in s.get("pictures") or []:
            picture(p)
    return out


async def problems_of(db: Any, drafts: list[dict[str, Any]], course: dict[str, Any] | None = None) -> list[list[str]]:
    """`problems` for several drafts, with one look in the library for their photos; with the course,
    also the content checks a language course's stop needs (`path_checks`)."""
    wanted: set[str] = set().union(*(photos_in(d) for d in drafts)) if drafts else set()
    missing = await library_repo.missing_images(db, wanted)
    return [problems(d, missing) + (content_problems(to_new(d), course) if course else []) for d in drafts]


# ------------------------------------------------------------------ readers


@router.get("/stops")
async def published_stops(db: Db, _: CanRead) -> dict[str, list[dict[str, Any]]]:
    """Everything children read on the path, one entry per published stop."""
    # The new item shape, with the old fields beside it for apps that still read them.
    return {"stops": [with_legacy(to_new(s)) for s in await repo.list_published(db)]}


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
