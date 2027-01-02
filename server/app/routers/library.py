"""Koda Library: books children read, and the drafts admins write them in.

Reading follows the art library's rule — `settings:read`, which every signed-in
device has, because every device needs the books to draw the shelf. Writing is
`content:write`, the same single gate the art library uses, so the menu entry
and the API can never disagree about who may author.

A draft may be anything, including half-finished and wrong: an author has to be
able to save their work. Publishing is where the rules apply, and they are
applied here, by `library_verify`, whatever the editor said.
"""

from __future__ import annotations

import base64
import binascii
import re
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query, Response
from pydantic import Field

from app import audio_store
from app.ages import clean_ages, require_ages
from app.deps import AUTHENTICATED, CurrentPrincipal, Db, require
from app.errors import AppError, Forbidden, NotFound
from app.khmer_spelling import spelling_units
from app.library_verify import verify_passage
from app.models.auth import Principal
from app.models.common import Model
from app.repos import library as library_repo
from app.repos.rebus import names as rebus_names
from app.security import ownership, principal_can
from app.topics import clean_topics

router = APIRouter(prefix="/library", tags=["library"], dependencies=[AUTHENTICATED])

CanRead = Annotated[Principal, Depends(require("settings:read"))]


def _may_author(p: CurrentPrincipal) -> Principal:
    if not principal_can(p, "content:write"):
        raise Forbidden("Only an operator can write library books.", "not_an_operator")
    return p


CanWrite = Annotated[Principal, Depends(_may_author)]

ID_PATTERN = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")
MAX_ID = 64
MAX_SENTENCES = 40
MAX_QUESTIONS = 35  # 10 understand + 10 words + 10 spell, and up to 5 optional matching sets
MAX_TEXT = 400  # characters in any one sentence, prompt or option
MAX_WORD_NOTES = 200  # words given a reading or an opposite
MAX_AUDIO_BYTES = 2 * 1024 * 1024  # a sentence read aloud is well under 1 MB
AUDIO_TYPES = {"audio/wav", "audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg"}
CLIP_ID = re.compile(r"^[0-9a-f]{64}$")
MAX_IMAGE_BYTES = 3 * 1024 * 1024  # the studio shrinks photos to ~1600px before sending
# Photos only, checked by their first bytes as well as their label: an SVG or an
# HTML page renamed .png is refused, so nothing stored here can run as a page.
IMAGE_MAGIC = {
    "image/jpeg": lambda b: b[:3] == b"\xff\xd8\xff",
    "image/png": lambda b: b[:8] == b"\x89PNG\r\n\x1a\n",
    "image/webp": lambda b: b[:4] == b"RIFF" and b[8:12] == b"WEBP",
}
PHOTO_PREFIX = "photo-"
PLACES = {"top", "bottom", "left", "right"}
TEXT_SIZES = {"normal", "large", "larger", "huge"}
TEXT_ALIGNS = {"left", "center", "right"}
# The shelves every studio starts with. An author may add their own: a new
# shelf exists once a book sits on it, and is offered for every book after.
CATEGORIES = {"Animals", "Food", "Family", "Places", "Weather & play", "Everyday"}
CATEGORY_MAX = 40


def clean_category(value: Any) -> str | None:
    """A shelf name an author typed, tidied — or None when it is not one."""
    if not isinstance(value, str):
        return None
    name = " ".join(value.split())
    return name if 1 <= len(name) <= CATEGORY_MAX else None


class BookOut(Model):
    draft_version: int = Field(alias="draftVersion")
    id: str
    rev: int
    title: str
    language: str
    band: str
    category: str | None = None
    status: str
    draft: dict[str, Any] | None = None
    published: dict[str, Any] | None = None
    confirmed_split: bool = Field(default=False, alias="confirmedSplit")
    provider: str | None = None


class PublishedList(Model):
    books: list[dict[str, Any]]


class DraftWrite(Model):
    expected_version: int | None = Field(default=None, alias="expectedVersion", ge=-1)
    passage: dict[str, Any]
    confirmed_split: bool = Field(default=False, alias="confirmedSplit")
    provider: str | None = None


class AudioWrite(Model):
    mime: str
    data: str  # base64
    #: A line a skill says, from Voice Studio: starts at once, same loudness as the rest.
    line: bool = False


class AudioSaved(Model):
    id: str
    bytes: int


class AudioSizeRequest(Model):
    ids: list[str]


class AudioSizes(Model):
    sizes: dict[str, int]


def clip_ids_of(passage: dict[str, Any]) -> set[str]:
    """Every recording a book points at, including quiz read-aloud clips."""
    ids = {s.get("audio") for s in passage.get("sentences") or [] if s.get("audio")}
    ids |= set((passage.get("wordAudio") or {}).values())
    ids |= {q["audio"] for q in passage.get("questions") or [] if q.get("audio")}
    ids |= set((passage.get("oppositeAudio") or {}).values())
    return {str(i) for i in ids}


def photo_ids_of(passage: dict[str, Any]) -> set[str]:
    """All visible uploads, including vocabulary answers and distractors."""
    keys = [passage.get("picture")] + [s.get("picture") for s in passage.get("sentences") or []]
    keys.extend((passage.get("pictures") or {}).values())
    for question in passage.get("questions") or []:
        if question.get("kind") == "vocab":
            keys.extend(question.get("options") or [])
    return {k[len(PHOTO_PREFIX):] for k in keys if isinstance(k, str) and k.startswith(PHOTO_PREFIX)}


class Refused(Model):
    rule: int
    question: str
    message: str


def _id(value: str) -> str:
    value = value.strip()
    if len(value) > MAX_ID or not ID_PATTERN.fullmatch(value):
        raise AppError(400, "invalid_id", "A book id must be lowercase words joined by single hyphens.")
    return value


# An art-library key, or `photo-` and an uploaded photo's id.
PICTURE_KEY = re.compile(r"[a-z0-9][a-z0-9-]{0,63}|photo-[0-9a-f]{64}")


def clean_passage(passage: dict[str, Any]) -> dict[str, Any]:
    """Shape and size only. Whether the book is *good* is the publish gate's job."""
    sentences = passage.get("sentences")
    questions = passage.get("questions")
    if not isinstance(sentences, list) or not isinstance(questions, list):
        raise AppError(400, "invalid_passage", "A book needs sentences and questions.")
    if len(sentences) > MAX_SENTENCES or len(questions) > MAX_QUESTIONS:
        raise AppError(413, "passage_too_large", f"At most {MAX_SENTENCES} sentences and {MAX_QUESTIONS} questions.")

    def too_long(x: Any) -> bool:
        return isinstance(x, str) and len(x) > MAX_TEXT

    for s in sentences:
        if not isinstance(s, dict) or too_long(s.get("text")) or any(too_long(w) for w in s.get("words") or []):
            raise AppError(400, "invalid_passage", "A sentence is malformed or too long.")
        cues = s.get("audioCues")
        if cues is not None:
            words = s.get("words") or []
            valid_cues = bool(s.get("audio")) and isinstance(cues, list) and len(cues) == len(words)
            previous_end = 0
            for cue in cues if isinstance(cues, list) else []:
                start = cue.get("startMs") if isinstance(cue, dict) else None
                end = cue.get("endMs") if isinstance(cue, dict) else None
                if not isinstance(start, int) or not isinstance(end, int):
                    valid_cues = False
                    continue
                valid_cues = valid_cues and start >= previous_end and end > start and end <= 10 * 60 * 1000
                previous_end = end
            if not valid_cues:
                raise AppError(400, "invalid_passage", "Word highlighting times must match the approved word split.")
        # A page's chosen picture: a picture key, or None for "no picture".
        if "picture" in s and not (s["picture"] is None or (isinstance(s["picture"], str) and PICTURE_KEY.fullmatch(s["picture"]))):
            raise AppError(400, "invalid_passage", "A page picture must be a picture key.")
        if "pictureAt" in s and s["pictureAt"] not in PLACES:
            raise AppError(400, "invalid_passage", "A page picture goes top, bottom, left or right.")
        # The author's page break: True starts a page here, False keeps it on the page before.
        if "pageBreak" in s and not isinstance(s["pageBreak"], bool):
            raise AppError(400, "invalid_passage", "A page break is true or false.")
        if "textSize" in s and s["textSize"] not in TEXT_SIZES:
            raise AppError(400, "invalid_passage", "A page's text size is normal, large, larger or huge.")
        if "textAlign" in s and s["textAlign"] not in TEXT_ALIGNS:
            raise AppError(400, "invalid_passage", "A page's text lines up left, center or right.")
        if "pageDesign" in s:
            design = s["pageDesign"]
            if not isinstance(design, dict) or not design.keys() <= {"heading", "layout", "tone", "intro", "why", "recap"}:
                raise AppError(400, "invalid_passage", "The page design is malformed.")
            if ("heading" in design and (not isinstance(design["heading"], str) or len(design["heading"]) > 80)
                    or "layout" in design and design["layout"] != "steps"
                    or "tone" in design and design["tone"] not in ("sky", "sun")
                    or "intro" in design and not isinstance(design["intro"], bool)):
                raise AppError(400, "invalid_passage", "The page design has an invalid heading, layout, colour or introduction.")
            if any(key in design and (not isinstance(design[key], str) or too_long(design[key])) for key in ("why", "recap")):
                raise AppError(400, "invalid_passage", f"Page explanations and recaps must be text of at most {MAX_TEXT} characters.")
    if not (isinstance(passage.get("picture"), str) and PICTURE_KEY.fullmatch(passage["picture"])):
        raise AppError(400, "invalid_passage", "The cover picture must be a picture key.")
    if not isinstance(passage.get("pictures", {}), dict):
        raise AppError(400, "invalid_passage", "Word pictures must be a mapping.")
    for q in questions:
        if (not isinstance(q, dict) or too_long(q.get("prompt")) or not isinstance(q.get("options", []), list)
                or any(too_long(o) for o in q.get("options") or [])):
            raise AppError(400, "invalid_passage", "A question is malformed or too long.")
        if "difficulty" in q and q["difficulty"] not in ("easy", "medium", "hard"):
            raise AppError(400, "invalid_passage", "Question difficulty must be easy, medium or hard.")
        bad_audio = (
            q.get("kind") not in ("comprehension", "vocab", "match", "spell")
            or not isinstance(q.get("audio"), str)
            or not CLIP_ID.fullmatch(q["audio"])
        )
        if "audio" in q and bad_audio:
            raise AppError(400, "invalid_passage", "A question recording must reference a valid audio clip.")
        pairs = q.get("pairs")
        if pairs is not None and (
            not isinstance(pairs, list)
            or len(pairs) > 10
            or any(not isinstance(pr, dict) or too_long(pr.get("left")) or too_long(pr.get("right")) for pr in pairs)
        ):
            raise AppError(400, "invalid_passage", "A matching question is malformed or too long.")
    notes = passage.get("wordNotes")
    if notes is not None and (
        not isinstance(notes, dict)
        or len(notes) > MAX_WORD_NOTES
        or any(
            too_long(word)
            or not isinstance(note, dict)
            or any(not (v is None or isinstance(v, str)) or too_long(v) for v in note.values())
            for word, note in notes.items()
        )
    ):
        raise AppError(400, "invalid_passage", "A word note is malformed or too long.")
    in_quiz = passage.get("notesInQuiz")
    if in_quiz is not None and (
        not isinstance(in_quiz, dict) or any(k not in ("opposite", "reading") or not isinstance(v, bool) for k, v in in_quiz.items())
    ):
        raise AppError(400, "invalid_passage", "notesInQuiz takes true or false for opposite and reading.")
    opposite_audio = passage.get("oppositeAudio")
    if opposite_audio is not None and (
        not isinstance(opposite_audio, dict) or len(opposite_audio) > MAX_WORD_NOTES
        or any(not re.fullmatch(r"opposite-[1-9][0-9]*", key) or not isinstance(clip, str)
               or not CLIP_ID.fullmatch(clip) for key, clip in opposite_audio.items())
    ):
        raise AppError(400, "invalid_passage", "An Opposites recording must reference a valid board and audio clip.")
    passage["ages"] = clean_ages(passage.get("ages"))
    passage["topics"] = clean_topics(passage.get("topics"))
    if passage.get("category") is not None:
        name = clean_category(passage.get("category"))
        if name is None:
            raise AppError(400, "invalid_category", f"A shelf name is 1–{CATEGORY_MAX} characters.")
        passage["category"] = name
    return passage


def _out(row: dict[str, Any]) -> BookOut:
    draft = row.get("draft") or {}
    published = row.get("published")
    shown = published or draft
    return BookOut(
        draftVersion=row.get("draftVersion", 0),
        id=row["id"],
        rev=int(row.get("rev") or 0),
        title=str(draft.get("title") or shown.get("title") or row["id"]),
        language=str(draft.get("language") or shown.get("language") or "en"),
        band=str(draft.get("band") or shown.get("band") or "A"),
        category=draft.get("category") or shown.get("category"),
        status="published" if published else "draft",
        draft=draft or None,
        published=published,
        confirmedSplit=bool(row.get("confirmedSplit")),
        provider=row.get("provider"),
    )


# ------------------------------------------------------------------ readers


@router.get("/books")
async def published_books(db: Db, _: CanRead) -> PublishedList:
    """What a child's device puts on the shelf: the live revision of every published book.

    The whole shelf at once — what builds before the index used. Current builds
    read `/books/index` and fetch only what changed with `/books/batch`.
    """
    return PublishedList(books=await library_repo.published_shelf(db))


class ShelfEntry(Model):
    id: str
    rev: int


class ShelfIndex(Model):
    books: list[ShelfEntry]


class BatchIn(Model):
    ids: list[str] = Field(default_factory=list, max_length=library_repo.BATCH_MAX)


@router.get("/books/index")
async def published_index(db: Db, _: CanRead) -> ShelfIndex:
    """Which books are on the shelf and at which revision — nothing else.

    A device holding the books already compares this with what it has and asks
    `/books/batch` for the difference, so an unchanged shelf costs a few
    kilobytes rather than every story again.
    """
    return ShelfIndex(books=[ShelfEntry(**row) for row in await library_repo.published_index(db)])


@router.post("/books/batch")
async def published_batch(body: BatchIn, db: Db, _: CanRead) -> PublishedList:
    """The live revision of the named books. Unknown or unpublished ids are left out."""
    return PublishedList(books=await library_repo.published_by_ids(db, body.ids))


# ------------------------------------------------------------------ authors


@router.get("/can-author", status_code=204)
async def can_author(_: CanWrite) -> None:
    """A yes/no for the Node server's AI drafter, so permissions are judged in one place."""


class BookSummary(Model):
    """A row of the studio list: what an author scans for, never the story itself."""

    id: str
    rev: int = 0
    title: str
    language: str
    band: str
    category: str | None = None
    picture: str = "book"
    status: str
    changed: bool = False
    reports: int = 0
    sentences: int = 0
    questions: int = 0
    draft_version: int = Field(default=0, alias="draftVersion")
    # Counted by app.library_facts whenever the book is saved.
    lines: int = 0
    silent: int = 0
    pages: int = 0
    bare: int = 0
    short: dict[str, int] = Field(default_factory=dict)
    stops: list[str] = Field(default_factory=list)
    words: int = 0
    no_meaning: int = Field(default=0, alias="noMeaning")
    review: str | None = None
    created_at: Any = Field(default=None, alias="createdAt")
    updated_at: Any = Field(default=None, alias="updatedAt")
    published_at: Any = Field(default=None, alias="publishedAt")
    owner_id: str | None = Field(default=None, alias="ownerId")
    owner_name: str | None = Field(default=None, alias="ownerName")


class StudioStats(Model):
    all: int
    draft: int
    published: int
    changed: int
    reported: int
    read: int = 0
    fix: int = 0
    right: int = 0
    work: int = 0
    silent: int = 0
    bare: int = 0
    short: int = 0


class FacetOption(Model):
    value: str
    count: int


class StudioFacets(Model):
    languages: list[FacetOption]
    bands: list[FacetOption]
    categories: list[FacetOption]


class StudioPage(Model):
    books: list[BookSummary]
    page: int
    page_size: int = Field(alias="pageSize")
    total: int
    pages: int
    stats: StudioStats
    facets: StudioFacets


class StudioMeta(Model):
    """The choices an author picks from, so no screen keeps its own copy."""

    categories: list[str]
    sorts: list[str]
    statuses: list[str]
    page_size_min: int = Field(alias="pageSizeMin")
    page_size_max: int = Field(alias="pageSizeMax")


PAGE_SIZE_MIN, PAGE_SIZE_MAX = 5, 100


@router.get("/studio/meta")
async def studio_meta(db: Db, _: CanWrite) -> StudioMeta:
    in_use = {row["value"] for row in (await library_repo.studio_facets(db))["categories"] if isinstance(row["value"], str)}
    return StudioMeta(
        categories=sorted(CATEGORIES | in_use),
        sorts=list(library_repo.STUDIO_SORTS),
        statuses=list(library_repo.STUDIO_STATUSES),
        pageSizeMin=PAGE_SIZE_MIN,
        pageSizeMax=PAGE_SIZE_MAX,
    )


@router.get("/drafts")
async def list_drafts(
    db: Db,
    p: CanWrite,
    q: Annotated[str, Query(max_length=100)] = "",
    status: Annotated[str | None, Query(pattern="^(" + "|".join(library_repo.STUDIO_STATUSES) + ")$")] = None,
    language: Annotated[str | None, Query(max_length=10)] = None,
    band: Annotated[str | None, Query(max_length=5)] = None,
    category: Annotated[str | None, Query(max_length=40)] = None,
    sort: Annotated[str, Query(pattern="^(" + "|".join(library_repo.STUDIO_SORTS) + ")$")] = "updated",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(alias="pageSize", ge=PAGE_SIZE_MIN, le=PAGE_SIZE_MAX)] = 25,
    owner: Annotated[str | None, Query(max_length=64)] = None,
) -> StudioPage:
    """The studio's list: a page of summaries, searched and filtered in the database.

    `owner` (an account id, or "none" for books from before owners) narrows an
    admin's list to one person's books; a creator's list is theirs regardless.
    """
    mine = ownership.scope(p)
    if not mine and owner:
        mine = {"ownerId": {"$in": [None]}} if owner == "none" else {"ownerId": owner}
    got = await library_repo.studio_page(
        db, query=q, status=status, language=language, band=band, category=category, sort=sort, page=page,
        page_size=page_size, owner=mine,
    )
    total = got["total"]
    who = await rebus_names(db, {r["ownerId"] for r in got["items"] if r.get("ownerId")})
    return StudioPage(
        books=[BookSummary(**row, ownerName=who.get(row.get("ownerId") or "")) for row in got["items"]],
        page=page,
        pageSize=page_size,
        total=total,
        pages=max(1, (total + page_size - 1) // page_size),
        stats=StudioStats(**got["stats"]),
        facets=StudioFacets(**got["facets"]),
    )


@router.get("/drafts/{book_id}")
async def get_draft(book_id: str, db: Db, p: CanWrite) -> BookOut:
    """One book in full — its draft and live revision — for the editor."""
    return _out(await mine(db, p, book_id))


async def mine(db: Any, p: Principal, book_id: str) -> dict[str, Any]:
    """A live book this person may work on, or the same 404 as a missing one."""
    row = await library_repo.get(db, _id(book_id))
    if not ownership.may_touch(p, row):
        raise NotFound(f'No book "{book_id}".', "book_not_found")
    assert row is not None
    return row


@router.get("/studio/spelling-units")
async def spelling_units_in_use(db: Db, _: CanWrite, language: Annotated[str, Query(max_length=10)] = "km") -> dict[str, list[str]]:
    """Every spelling unit the books ask children to spell — what to record names for first."""
    units: set[str] = set()
    for word in await library_repo.spelling_words(db, language):
        units.update(spelling_units(word))
    return {"units": sorted(units)}


@router.put("/drafts/{book_id}")
async def save_draft(book_id: str, body: DraftWrite, db: Db, p: CanWrite) -> BookOut:
    book_id = _id(book_id)
    existing = await library_repo.get_any(db, book_id)
    if existing is not None and not ownership.may_touch(p, existing):
        raise AppError(409, "book_id_taken", f'The id "{book_id}" is already used by another book. Choose another id.')
    version = body.expected_version
    if version is None:
        # Legacy clients still get an atomic ownership check against the row we read.
        version = existing.get("draftVersion", 0) if existing else -1
    if existing is None and version != -1:
        raise library_repo.draft_conflict()
    passage = clean_passage({**body.passage, "id": book_id})
    row = await library_repo.save_draft(
        db, book_id, passage, {"confirmedSplit": body.confirmed_split, "provider": body.provider}, p.subject_id,
        owner_id=ownership.owner_for_new(p), expected_version=version,
    )
    return _out(row)


async def publish_row(db: Any, p: Principal, row: dict[str, Any]) -> dict[str, Any]:
    """Put a draft in front of children, if it passes every check. The only way there, for one book or many."""
    if not row.get("draft"):
        raise NotFound(f'No draft "{row["id"]}".', "book_not_found")
    require_ages(row["draft"].get("ages"))
    verdict = verify_passage(row["draft"], confirmed_split=bool(row.get("confirmedSplit")))
    if not verdict.publishable:
        reasons = verdict.summary()
        if not verdict.counts_match_band:
            reasons.append({"rule": 0, "question": "story", "message": f"question counts {verdict.counts} do not match the band"})
        raise AppError(422, "not_publishable", "; ".join(f"{r['question']}: {r['message']}" for r in reasons[:4]))
    ids = clip_ids_of(row["draft"])
    if any(not CLIP_ID.fullmatch(i) for i in ids) or await audio_store.missing(ids):
        raise AppError(422, "missing_audio", "A recording this book points at was not uploaded. Record it again or remove it.")
    if await library_repo.missing_images(db, photo_ids_of(row["draft"])):
        raise AppError(422, "missing_photo", "A photo this book shows was not uploaded. Upload it again or choose another picture.")
    return await library_repo.publish(db, row["id"], row["draft"], p.subject_id, validated_row=row)


@router.post("/drafts/{book_id}/publish")
async def publish(
    book_id: str, db: Db, p: CanWrite,
    expected_version: Annotated[int | None, Query(alias="expectedVersion", ge=0)] = None,
) -> BookOut:
    book_id = _id(book_id)
    row = await mine(db, p, book_id)
    if expected_version is not None and expected_version != row.get("draftVersion", 0):
        raise library_repo.draft_conflict()
    return _out(await publish_row(db, p, row))


@router.post("/drafts/{book_id}/unpublish")
async def unpublish(book_id: str, db: Db, p: CanWrite) -> BookOut:
    await mine(db, p, book_id)
    row = await library_repo.unpublish(db, _id(book_id), p.subject_id)
    if row is None:
        raise NotFound(f'No book "{book_id}".', "book_not_found")
    return _out(row)


@router.delete("/drafts/{book_id}", status_code=204)
async def delete(book_id: str, db: Db, p: CanWrite) -> None:
    await mine(db, p, book_id)
    if not await library_repo.delete(db, _id(book_id), p.subject_id):
        raise NotFound(f'No book "{book_id}".', "book_not_found")


# ------------------------------------------------------------------ recordings


@router.post("/audio")
async def upload_audio(body: AudioWrite, db: Db, p: CanWrite) -> AudioSaved:
    return await store_audio(body)


async def store_audio(body: AudioWrite, max_bytes: int = MAX_AUDIO_BYTES) -> AudioSaved:
    """Check and keep one recording. Shared with Trace, whose creators record letter
    names into the same store, and with a child's voice messages, which are longer."""
    if body.mime.split(";")[0].strip() not in AUDIO_TYPES:
        raise AppError(415, "unsupported_audio", "Recordings must be WAV, WebM, Ogg, MP4 or MP3 audio.")
    try:
        data = base64.b64decode(body.data, validate=True)
    except (binascii.Error, ValueError):
        raise AppError(400, "invalid_audio", "The recording is not valid base64.") from None
    if not data:
        raise AppError(400, "invalid_audio", "The recording is empty.")
    if len(data) > max_bytes:
        raise AppError(413, "audio_too_large", f"A recording may be at most {max_bytes // (1024 * 1024)} MB.")
    try:
        clip_id, stored_bytes = await audio_store.put(data, body.mime.split(";")[0].strip(), line=body.line)
    except ValueError as exc:
        raise AppError(415, "invalid_audio", str(exc)) from exc
    return AudioSaved(id=clip_id, bytes=stored_bytes)


@router.post("/audio/sizes")
async def audio_sizes(body: AudioSizeRequest, db: Db, _: CanRead) -> AudioSizes:
    """Stored byte size for clips shown in the authoring voice step."""
    if len(body.ids) > MAX_SENTENCES:
        raise AppError(400, "too_many_recordings", f"Ask for at most {MAX_SENTENCES} recording sizes at once.")
    ids = set(body.ids)
    if any(not CLIP_ID.fullmatch(clip_id) for clip_id in ids):
        raise AppError(400, "invalid_audio_id", "A recording id is not valid.")
    return AudioSizes(sizes=await audio_store.sizes(ids))


@router.get("/audio/{clip_id}")
async def get_audio(clip_id: str, db: Db, _: CanRead) -> Response:
    """A clip's bytes. Immutable: its id is its hash, so a device may cache it for ever."""
    if not CLIP_ID.fullmatch(clip_id):
        raise NotFound("No such recording.", "audio_not_found")
    data = await audio_store.get(clip_id)
    if data is None:
        raise NotFound("No such recording.", "audio_not_found")
    return Response(content=data, media_type=audio_store.CONTENT_TYPE, headers={"Cache-Control": "private, max-age=31536000, immutable"})


# ------------------------------------------------------------------ photos


class ImageWrite(Model):
    mime: str
    data: str  # base64
    # Set by the studio when the picture was made with AI, so it can be found and
    # used again in any book — not only the one it was first made for.
    source: Literal["ai"] | None = None
    prompt: str | None = Field(default=None, max_length=2000)


class ImageListed(Model):
    id: str
    prompt: str = ""
    bytes: int = 0


class ImageList(Model):
    images: list[ImageListed]


@router.post("/images")
async def upload_image(body: ImageWrite, db: Db, p: CanWrite) -> AudioSaved:
    return await store_image(body, db, p.subject_id)


@router.get("/images")
async def list_images(
    db: Db,
    p: CanWrite,
    source: Literal["ai", "all"] = "ai",
    q: Annotated[str, Query(max_length=200)] = "",
    limit: Annotated[int, Query(ge=1, le=200)] = 60,
) -> ImageList:
    """Pictures made with AI in any book (or every stored photo), newest first, for the studio to offer again."""
    made_by = None if ownership.sees_all(p) else p.subject_id
    rows = await library_repo.list_images(db, source=source, query=q.strip(), limit=limit, made_by=made_by)
    return ImageList(images=[ImageListed(id=r["id"], prompt=r.get("prompt") or "", bytes=r.get("bytes") or 0) for r in rows])


async def store_image(body: ImageWrite, db: Any, owner: str) -> AudioSaved:
    """Check and keep one photo. Shared with Trace, whose creators upload collection covers."""
    mime = body.mime.split(";")[0].strip().lower()
    if mime not in IMAGE_MAGIC:
        raise AppError(415, "unsupported_image", "Photos must be JPEG, PNG or WebP.")
    try:
        data = base64.b64decode(body.data, validate=True)
    except (binascii.Error, ValueError):
        raise AppError(400, "invalid_image", "The photo is not valid base64.") from None
    if not data:
        raise AppError(400, "invalid_image", "The photo is empty.")
    if len(data) > MAX_IMAGE_BYTES:
        raise AppError(413, "image_too_large", "A photo may be at most 3 MB.")
    if not IMAGE_MAGIC[mime](data):
        raise AppError(415, "unsupported_image", "That file is not the kind of photo it says it is.")
    image_id = await library_repo.put_image(db, data, mime, owner, source=body.source, prompt=(body.prompt or "").strip() or None)
    return AudioSaved(id=image_id, bytes=len(data))


@router.get("/images/{image_id}")
async def get_image(image_id: str, db: Db, _: CanRead) -> Response:
    """A photo's bytes. Immutable, like a clip: its id is its hash."""
    if not CLIP_ID.fullmatch(image_id):
        raise NotFound("No such photo.", "image_not_found")
    row = await library_repo.get_image(db, image_id)
    if row is None or row.get("mime") not in IMAGE_MAGIC:
        raise NotFound("No such photo.", "image_not_found")
    return Response(
        content=bytes(row["data"]),
        media_type=row["mime"],
        headers={"Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"},
    )


# ------------------------------------------------------------------ reports


class ReportWrite(Model):
    rev: int = 0
    reason: str
    note: str = ""


class ReportOut(Model):
    id: str
    book_id: str = Field(alias="bookId")
    rev: int
    reason: str
    note: str


class ReportList(Model):
    reports: list[ReportOut]


@router.post("/books/{book_id}/reports", status_code=201)
async def report_book(book_id: str, body: ReportWrite, db: Db, p: CanRead) -> ReportOut:
    """Anyone who can read the shelf can say a book is wrong. Authors see it in the studio."""
    book_id = _id(book_id)
    if body.reason not in library_repo.REPORT_REASONS:
        raise AppError(400, "invalid_reason", "Unknown reason.")
    row = await library_repo.add_report(db, book_id, max(0, body.rev), body.reason, body.note.strip()[:500], p.subject_id)
    return ReportOut(id=row["id"], bookId=book_id, rev=row["rev"], reason=row["reason"], note=row["note"])


@router.get("/reports")
async def list_reports(db: Db, p: CanWrite, book_id: Annotated[str | None, Query(alias="bookId", max_length=64)] = None) -> ReportList:
    rows = await library_repo.open_reports(db, book_id)
    if not ownership.sees_all(p):
        # A creator hears about their own books only.
        mine = {r["id"] for r in await library_repo.owned_ids(db, p.subject_id)}
        rows = [r for r in rows if r["bookId"] in mine]
    return ReportList(
        reports=[
            ReportOut(id=r["id"], bookId=r["bookId"], rev=r["rev"], reason=r["reason"], note=r.get("note", ""))
            for r in rows
        ]
    )


@router.post("/reports/{report_id}/resolve", status_code=204)
async def resolve_report(report_id: str, db: Db, p: CanWrite) -> None:
    report = await library_repo.report_by_id(db, report_id)
    if report is not None and not ownership.sees_all(p):
        await mine(db, p, report["bookId"])
    if not await library_repo.resolve_report(db, report_id, p.subject_id):
        raise NotFound("No open report with that id.", "report_not_found")
