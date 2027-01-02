"""What the Book Studio needs to know about a book without opening it.

Counted once, when a book is saved, and kept on the row as part of its
`summary`: how many lines have no voice, which pages have no picture, what stops
it being published, which words have no meaning. The Studio's first page and its
lists read only these.

`pages_of` and `has_picture` mirror `paginate` and `pagePicture` in
`src/library/bookLayout.ts`, so "3 pages without a picture" is the same three
pages the author sees.
"""

from __future__ import annotations

import hashlib
import json
import re
from typing import Any

from app.ages import is_age_range
from app.library_verify import BANDS, QUESTION_MINIMUM_RATIO, core, verify_passage

#: Raised when a fact is added or counted differently, so older rows are redone at start.
SUMMARY_VERSION = 2

KINDS = {"comprehension": "understand", "vocab": "words", "spell": "spell", "match": "match"}


def word_key(word: str, language: str) -> str:
    """How a book keys a word: Khmer as written, English in lower case."""
    bare = core(word)
    return bare if language == "km" else bare.lower()


def pages_of(book: dict[str, Any]) -> list[list[dict[str, Any]]]:
    """The book's sentences, page by page, broken where the reader breaks them."""
    most, chars = (2, 170) if (book.get("band") or "A") == "A" or book.get("band") not in BANDS else (3, 340)
    pages: list[list[dict[str, Any]]] = []
    page: list[dict[str, Any]] = []
    size = 0
    for s in book.get("sentences") or []:
        length = len(str(s.get("text") or ""))
        own = s.get("pageBreak")
        breaks = own if isinstance(own, bool) else (len(page) >= most or size + length > chars)
        if page and breaks:
            pages.append(page)
            page, size = [], 0
        page.append(s)
        size += length
    if page:
        pages.append(page)
    return pages


def _heading_length(words: list[str], language: str) -> int:
    if language != "en":
        return 0
    for n in range(1, min(5, len(words) - 1) + 1):
        if not all(re.match(r"[A-Z0-9]", w) for w in words[:n]):
            return 0
        if words[n - 1].endswith(":"):
            return n
    return 0


def has_picture(page: list[dict[str, Any]], book: dict[str, Any]) -> bool:
    """Whether a page shows a picture. "No picture", when an author chose it, is an answer and not a gap."""
    for s in page:
        if "picture" in s and (s["picture"] is None or s["picture"]):
            return True
    pictures = book.get("pictures") or {}
    for s in page:
        words = [str(w) for w in s.get("words") or []]
        for w in words[_heading_length(words, str(book.get("language") or "en")) :]:
            bare = core(w)
            if pictures.get(bare.lower()) or pictures.get(bare):
                return True
    return False


def words_of(book: dict[str, Any]) -> list[str]:
    """The words a child is offered help with: the book's word list, and every word its questions ask for."""
    language = str(book.get("language") or "en")
    found = dict.fromkeys(str(w) for w in (book.get("wordNotes") or {}))
    for q in book.get("questions") or []:
        if q.get("kind") in ("vocab", "spell") and q.get("word"):
            found.setdefault(word_key(str(q["word"]), language))
    return [w for w in found if w]


def missing_questions(book: dict[str, Any]) -> dict[str, int]:
    """How many more questions of each kind the book needs to reach its goal, for the kinds that are short of publishing."""
    goal = book.get("questionCounts")
    if not isinstance(goal, dict) or not all(isinstance(goal.get(k), int) for k in ("understand", "words", "spell")):
        goal = BANDS["A"]
    have = dict.fromkeys(KINDS.values(), 0)
    for q in book.get("questions") or []:
        kind = KINDS.get(str(q.get("kind")))
        if kind:
            have[kind] += 1
    short = {}
    for kind, n in have.items():
        want = goal.get(kind)
        if isinstance(want, int) and n < int(want * QUESTION_MINIMUM_RATIO + 0.999999):
            short[kind] = want - n
    return short


def blockers(book: dict[str, Any], *, confirmed_split: bool) -> list[str]:
    """What stops the book being published, as the kinds of thing to fix."""
    verdict = verify_passage(book, confirmed_split=confirmed_split)
    found = []
    if any(c.rule == 8 for c in verdict.failures):
        found.append("splits")
    if any(c.rule != 8 for c in verdict.failures):
        found.append("checks")
    if not verdict.counts_match_band:
        found.append("counts")
    if not is_age_range(book.get("ages")):
        found.append("ages")
    return found


_SPOKEN = ("audio", "audioCues")


def fingerprint(book: dict[str, Any]) -> str:
    """What a reviewer read: the story, its pictures and its questions.

    Left out on purpose: recordings, word meanings, the shelf and the ages. A
    book someone said looks right still looks right after its voice is recorded.
    """

    def bare(row: dict[str, Any]) -> dict[str, Any]:
        return {k: v for k, v in row.items() if k not in _SPOKEN and v is not None or k == "picture"}

    read = {
        "title": book.get("title"),
        "language": book.get("language"),
        "band": book.get("band"),
        "picture": book.get("picture"),
        "pictures": book.get("pictures") or {},
        "sentences": [bare(s) for s in book.get("sentences") or []],
        "questions": [bare(q) for q in book.get("questions") or []],
    }
    return hashlib.sha256(json.dumps(read, sort_keys=True, ensure_ascii=False, default=str).encode()).hexdigest()[:24]


def facts_of(row: dict[str, Any]) -> dict[str, Any]:
    """The Studio's facts about one row, read from the draft an author would open."""
    book = row.get("draft") or row.get("published") or {}
    sentences, questions = book.get("sentences") or [], book.get("questions") or []
    notes = book.get("wordNotes") or {}
    words = words_of(book)
    try:
        stops = blockers(book, confirmed_split=bool(row.get("confirmedSplit")))
    except (KeyError, TypeError, ValueError, AttributeError, IndexError):
        stops = ["checks"]  # too broken to check is not ready, and must not stop a save
    mark = row.get("review") or {}
    return {
        "v": SUMMARY_VERSION,
        "lines": len(sentences) + len(questions),
        "silent": sum(1 for x in (*sentences, *questions) if not x.get("audio")),
        "pages": len(pages := pages_of(book)),
        "bare": sum(1 for page in pages if not has_picture(page, book)),
        "short": missing_questions(book),
        "stops": stops,
        "words": len(words),
        "noMeaning": [w for w in words if not (notes.get(w) or {}).get("meaning")],
        "review": mark.get("mark") if mark.get("of") == fingerprint(book) else None,
    }
