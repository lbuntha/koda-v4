"""The Book Studio's jobs across books: what waits, questions, words, and changes to many at once.

One book at a time is `routers/library.py`; everything here goes through the
same rules — the same owner check, the same cleaning of a draft, the same
publish gate — once for each book, and says which books it could not change.
"""

from __future__ import annotations

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Query
from pydantic import Field

from app.ages import clean_ages
from app.deps import AUTHENTICATED, Db
from app.errors import AppError
from app.models.auth import Principal
from app.models.common import Model
from app.repos import library as library_repo
from app.repos import library_studio as repo
from app.routers import library
from app.routers.library import CanWrite
from app.security import ownership

router = APIRouter(prefix="/library", tags=["library"], dependencies=[AUTHENTICATED])

Band = Annotated[str | None, Query(max_length=5)]
Search = Annotated[str, Query(max_length=100)]
Page = Annotated[int, Query(ge=1)]
PageSize = Annotated[int, Query(alias="pageSize", ge=5, le=100)]
#: Books one request may change. The Studio sends a longer list in parts.
MANY_MAX = 100


@router.get("/studio/jobs")
async def jobs(db: Db, p: CanWrite) -> dict[str, Any]:
    return await repo.jobs(db, ownership.scope(p))


@router.get("/studio/questions")
async def questions(
    db: Db,
    p: CanWrite,
    q: Search = "",
    band: Band = None,
    page: Page = 1,
    page_size: PageSize = 10,
    kind: Literal["comprehension", "vocab", "spell", "match"] | None = None,
    show: Literal["all", "short", "silent"] = "all",
) -> dict[str, Any]:
    got = await repo.questions(db, ownership.scope(p), query=q, kind=kind, band=band, show=show, page=page, page_size=page_size)
    return {**got, "page": page, "pages": max(1, -(-got["total"] // page_size))}


@router.get("/studio/words")
async def words(
    db: Db,
    p: CanWrite,
    q: Search = "",
    band: Band = None,
    page: Page = 1,
    page_size: PageSize = 20,
    show: Literal["need", "different", "done", "all"] = "need",
) -> dict[str, Any]:
    got = await repo.words(db, ownership.scope(p), query=q, band=band, show=show, page=page, page_size=page_size)
    return {**got, "page": page, "pages": max(1, -(-got["total"] // page_size))}


class WordWrite(Model):
    language: Literal["en", "km"]
    word: str = Field(min_length=1, max_length=library.MAX_TEXT)
    # Only what is sent is changed; "" takes that part away.
    meaning: str | None = Field(default=None, max_length=library.MAX_TEXT)
    reading: str | None = Field(default=None, max_length=library.MAX_TEXT)
    opposite: str | None = Field(default=None, max_length=library.MAX_TEXT)
    audio: str | None = Field(default=None, pattern="^([0-9a-f]{64})?$")
    book_ids: list[str] = Field(alias="bookIds", min_length=1, max_length=MANY_MAX)


class One(Model):
    """What happened to one book of many."""

    id: str
    ok: bool
    #: Why not, as a code the Studio words, and the server's own sentence.
    code: str | None = None
    reason: str | None = None


class Done(Model):
    results: list[One]


async def _each(ids: list[str], change: Any) -> Done:
    results = []
    for book_id in dict.fromkeys(ids):
        try:
            await change(book_id)
            results.append(One(id=book_id, ok=True))
        except AppError as e:
            results.append(One(id=book_id, ok=False, code=e.code, reason=e.message))
    return Done(results=results)


async def _edit(db: Any, p: Principal, book_id: str, change: Any) -> None:
    """Change a book's draft as if its author had, on top of the newest save."""
    for last in (False, True):
        row = await library.mine(db, p, book_id)
        book = row.get("draft") or row.get("published")
        if not book:
            raise AppError(422, "no_draft", "This book has nothing to change.")
        passage = library.clean_passage({**{k: v for k, v in change(book).items() if k != "rev"}, "id": book_id})
        try:
            await library_repo.save_draft(
                db,
                book_id,
                passage,
                {},
                p.subject_id,
                owner_id=row.get("ownerId"),
                expected_version=row.get("draftVersion", 0),
            )
            return
        except AppError:
            if last:
                raise


@router.post("/studio/words")
async def save_word(body: WordWrite, db: Db, p: CanWrite) -> Done:
    """Write one word's meaning into the ticked books. Children see it once each is published."""
    patch = {k: v.strip() for k in ("meaning", "reading", "opposite", "audio") if (v := getattr(body, k)) is not None}

    def change(book: dict[str, Any]) -> dict[str, Any]:
        if book.get("language") != body.language:
            raise AppError(422, "other_language", "This book is in another language.")
        return repo.with_note(book, body.word, patch)

    return await _each(body.book_ids, lambda book_id: _edit(db, p, book_id, change))


class ManyWrite(Model):
    do: Literal["publish", "unpublish", "shelf"]
    ids: list[str] = Field(min_length=1, max_length=MANY_MAX)
    category: str | None = Field(default=None, max_length=200)
    ages: list[int] | None = None


@router.post("/studio/bulk")
async def many(body: ManyWrite, db: Db, p: CanWrite) -> Done:
    if body.do == "shelf":
        put: dict[str, Any] = {}
        if body.category:
            put["category"] = body.category
        if body.ages:
            put["ages"] = clean_ages(body.ages)
        if not put:
            raise AppError(400, "nothing_to_change", "Choose a shelf or ages.")
        return await _each(body.ids, lambda book_id: _edit(db, p, book_id, lambda book: {**book, **put}))

    async def publish(book_id: str) -> None:
        row = await library.mine(db, p, book_id)
        if (row.get("summary") or {}).get("status") == "published" and not (row.get("summary") or {}).get("changed"):
            raise AppError(409, "already_live", "Children already have this version.")
        await library.publish_row(db, p, row)

    async def unpublish(book_id: str) -> None:
        row = await library.mine(db, p, book_id)
        if not row.get("published"):
            raise AppError(409, "not_live", "This book is not on the shelf.")
        await library_repo.unpublish(db, book_id, p.subject_id)

    return await _each(body.ids, publish if body.do == "publish" else unpublish)


class ReviewWrite(Model):
    mark: Literal["right", "work"] | None
    expected_version: int = Field(alias="expectedVersion", ge=0)


@router.put("/drafts/{book_id}/review", status_code=204)
async def review(book_id: str, body: ReviewWrite, db: Db, p: CanWrite) -> None:
    """Looks right, or needs work — said about the version the person read, and no other."""
    row = await library.mine(db, p, book_id)
    if not row.get("draft") or body.expected_version != row.get("draftVersion", 0):
        raise library_repo.draft_conflict()
    await library_repo.set_review(db, row, body.mark, p.subject_id)
