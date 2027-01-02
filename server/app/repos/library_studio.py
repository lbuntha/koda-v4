"""Work that crosses books: what waits, every question, every word.

The book stays the only place its questions and word meanings are kept. These
read small parts of each book, so the Studio can show "every question" or "every
word" without a second copy that could come to disagree with the book.
"""

from __future__ import annotations

import asyncio
import re
from collections import Counter
from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.library_facts import pages_of, word_key, words_of

#: How many ids a "publish these" row may carry.
WAITING_MAX = 200
_SUMMARY = {"_id": 0, "id": 1, "summary": 1}


def _scope(owner: dict[str, Any] | None) -> dict[str, Any]:
    return {"deletedAt": None, **(owner or {})}


def _by_band(counter: Counter[str]) -> list[dict[str, Any]]:
    return [{"band": band, "count": n} for band, n in sorted(counter.items()) if n]


async def jobs(db: AsyncIOMotorDatabase, owner: dict[str, Any] | None) -> dict[str, Any]:
    """What waits for a person in each of the Studio's four jobs, by grade."""
    review: Counter[str] = Counter()
    record: Counter[str] = Counter()
    lines = live_silent = questions = short = total = live = 0
    need: dict[tuple[str, str], set[str]] = {}
    groups: dict[str, list[dict[str, Any]]] = {"right": [], "work": [], "changed": []}
    async for row in db.library_books.find(_scope(owner), _SUMMARY).sort("summary.titleKey", 1):
        s = row.get("summary") or {}
        band, published = str(s.get("band") or "A"), s.get("status") == "published"
        total += 1
        live += published
        questions += s.get("questions") or 0
        short += bool(s.get("short"))
        if s.get("silent"):
            record[band] += 1
            lines += s["silent"]
            live_silent += published
        for word in s.get("noMeaning") or []:
            need.setdefault((str(s.get("language")), word), set()).add(band)
        group = "changed" if s.get("changed") else None if published else s.get("review")
        if group in groups:
            groups[group].append(
                {
                    "id": row["id"],
                    "title": s.get("title"),
                    "picture": s.get("picture"),
                    "language": s.get("language"),
                    "ready": not s.get("stops"),
                }
            )
        elif not published and not s.get("stops"):
            review[band] += 1
    return {
        "total": total,
        "live": live,
        "review": _by_band(review),
        "record": {"bands": _by_band(record), "books": sum(record.values()), "lines": lines, "live": live_silent},
        "questions": {"total": questions, "short": short},
        "words": {"need": len(need), "bands": _by_band(Counter(b for bands in need.values() for b in bands))},
        "waiting": {k: {"count": len(v), "ready": sum(b["ready"] for b in v), "books": v[:WAITING_MAX]} for k, v in groups.items()},
    }


# --------------------------------------------------------------------- questions


def _page_of(book: dict[str, Any], q: dict[str, Any]) -> tuple[int | None, str | None]:
    """The page a question is about, and the sentence it comes from."""
    language = str(book.get("language") or "en")
    wanted = q.get("evidence") if q.get("kind") == "comprehension" else q.get("sentence") if q.get("kind") == "spell" else None
    word = word_key(str(q.get("word") or ""), language) if q.get("kind") == "vocab" else ""
    for n, page in enumerate(pages_of(book), 1):
        for s in page:
            if (wanted and s.get("id") == wanted) or (word and word in {word_key(str(w), language) for w in s.get("words") or []}):
                return n, s.get("text")
    return None, None


async def questions(
    db: AsyncIOMotorDatabase,
    owner: dict[str, Any] | None,
    *,
    query: str = "",
    kind: str | None = None,
    band: str | None = None,
    show: str = "all",
    page: int = 1,
    page_size: int = 10,
) -> dict[str, Any]:
    """Questions of every book, grouped by book, a page of books at a time."""
    one: dict[str, Any] = {}
    if kind:
        one["kind"] = kind
    if show == "silent":
        one["audio"] = {"$in": [None, ""]}
    text = re.escape(query.strip())
    if text:
        hit = {"$regex": text, "$options": "i"}
        one["$or"] = [{f: hit} for f in ("prompt", "word", "options", "pairs.left", "pairs.right")]
    match = _scope(owner)
    if band:
        match["summary.band"] = band
    if show == "short":
        match["summary.short"] = {"$ne": {}}
    # A book with no question at all still belongs in "books that need some".
    if one or show != "short":
        match["draft.questions"] = {"$elemMatch": one} if one else {"$exists": True, "$ne": []}

    async def rows() -> list[dict[str, Any]]:
        fields = {
            **_SUMMARY,
            "draft.questions": 1,
            "draft.language": 1,
            "draft.band": 1,
            "draft.sentences.id": 1,
            "draft.sentences.text": 1,
            "draft.sentences.words": 1,
            "draft.sentences.pageBreak": 1,
        }
        cursor = db.library_books.find(match, fields).sort([("summary.band", 1), ("summary.titleKey", 1), ("id", 1)])
        return await cursor.skip((page - 1) * page_size).limit(page_size).to_list(length=page_size)

    async def count() -> int:
        inner = {f"draft.questions.{k}": v for k, v in one.items() if k != "$or"}
        if "$or" in one:
            inner["$or"] = [{f"draft.questions.{k}": v for k, v in part.items()} for part in one["$or"]]
        found = await db.library_books.aggregate(
            [
                {"$match": match},
                {"$project": {"draft.questions": 1}},
                {"$unwind": "$draft.questions"},
                *([{"$match": inner}] if inner else []),
                {"$count": "n"},
            ]
        ).to_list(length=1)
        return found[0]["n"] if found else 0

    books, total, n = await asyncio.gather(rows(), db.library_books.count_documents(match), count())

    def matches(q: dict[str, Any]) -> bool:
        pairs = [x for pair in q.get("pairs") or [] for x in (pair.get("left"), pair.get("right"))]
        said = [q.get("prompt"), q.get("word"), *(q.get("options") or []), *pairs]
        return (
            (not kind or q.get("kind") == kind)
            and (show != "silent" or not q.get("audio"))
            and (not text or any(re.search(text, str(x or ""), re.I) for x in said))
        )

    out = []
    for row in books:
        s, book = row.get("summary") or {}, row.get("draft") or {}
        shown = []
        for q in book.get("questions") or []:
            if matches(q):
                at, sentence = _page_of(book, q)
                shown.append({"question": q, "page": at, "from": sentence})
        out.append(
            {
                "id": row["id"],
                "title": s.get("title"),
                "picture": s.get("picture"),
                "language": s.get("language"),
                "band": s.get("band"),
                "count": s.get("questions") or 0,
                "short": s.get("short") or {},
                "questions": shown,
            }
        )
    return {"books": out, "total": total, "questions": n}


# ------------------------------------------------------------------------- words


def _note(book: dict[str, Any], word: str) -> dict[str, Any]:
    return (book.get("wordNotes") or {}).get(word) or {}


def _sentence_with(book: dict[str, Any], word: str) -> str | None:
    language = str(book.get("language") or "en")
    for s in book.get("sentences") or []:
        if any(word_key(str(w), language) == word for w in s.get("words") or []):
            return s.get("text")
    return None


async def _words(db: AsyncIOMotorDatabase, match: dict[str, Any]) -> dict[tuple[str, str], list[dict[str, Any]]]:
    fields = {
        "_id": 0,
        "id": 1,
        "summary.band": 1,
        "summary.title": 1,
        "summary.status": 1,
        "draft.language": 1,
        "draft.wordNotes": 1,
        "draft.questions.kind": 1,
        "draft.questions.word": 1,
        "draft.wordAudio": 1,
    }
    found: dict[tuple[str, str], list[dict[str, Any]]] = {}
    async for row in db.library_books.find(match, fields).sort([("summary.band", 1), ("summary.titleKey", 1)]):
        book = row.get("draft") or {}
        for word in words_of(book):
            found.setdefault((str(book.get("language") or "en"), word), []).append(row)
    return found


async def words(
    db: AsyncIOMotorDatabase,
    owner: dict[str, Any] | None,
    *,
    query: str = "",
    band: str | None = None,
    show: str = "need",
    page: int = 1,
    page_size: int = 20,
) -> dict[str, Any]:
    """Every word children are offered help with, and what each book says it means."""
    looked = query.strip().lower()
    found, counts = [], Counter[str]()
    for (language, word), rows in (await _words(db, _scope(owner))).items():
        # A grade picks the words its books use; a word still shows every book that has it.
        if band and all((r.get("summary") or {}).get("band") != band for r in rows):
            continue
        meanings = [_note(r["draft"], word).get("meaning") or "" for r in rows]
        if looked and looked not in word.lower() and not any(looked in m.lower() for m in meanings):
            continue
        states = {"all", "need" if "" in meanings else "done", *(["different"] if len({*meanings} - {""}) > 1 else [])}
        counts.update(states)
        if show in states:
            found.append((language, word, rows))
    found.sort(key=lambda f: (-len(f[2]), f[1]))
    chosen = found[(page - 1) * page_size : page * page_size]
    ids = {r["id"] for _, _, rows in chosen for r in rows}
    story = {
        r["id"]: r["draft"]
        async for r in db.library_books.find(
            {"id": {"$in": list(ids)}}, {"_id": 0, "id": 1, "draft.language": 1, "draft.sentences.text": 1, "draft.sentences.words": 1}
        )
    }
    return {
        "words": [
            {
                "word": word,
                "language": language,
                "books": [
                    {
                        "id": r["id"],
                        "title": (r.get("summary") or {}).get("title"),
                        "band": (r.get("summary") or {}).get("band"),
                        "live": (r.get("summary") or {}).get("status") == "published",
                        **{k: _note(r["draft"], word).get(k) for k in ("meaning", "reading", "opposite")},
                        "audio": (r["draft"].get("wordAudio") or {}).get(word.lower()),
                        "sentence": _sentence_with(story.get(r["id"]) or {}, word),
                    }
                    for r in rows
                ],
            }
            for language, word, rows in chosen
        ],
        "total": len(found),
        "counts": {k: counts[k] for k in ("need", "different", "done", "all")},
    }


def with_note(book: dict[str, Any], word: str, patch: dict[str, str]) -> dict[str, Any]:
    """The book with one word's note changed, and its recording. An empty value takes that part away."""
    audio = patch.get("audio")
    patch = {k: v for k, v in patch.items() if k != "audio"}
    note = {k: v for k, v in {**_note(book, word), **patch}.items() if v}
    notes = {**(book.get("wordNotes") or {})}
    if note or word in notes:
        notes[word] = note
    out = {**book, "wordNotes": notes}
    if audio is not None:
        out["wordAudio"] = {k: v for k, v in {**(book.get("wordAudio") or {}), word.lower(): audio}.items() if v}
    # The Opposites boards are read aloud from these words, so an old recording no longer says what is on them.
    if (_note(book, word).get("opposite") or "") != (note.get("opposite") or ""):
        out.pop("oppositeAudio", None)
    return out
