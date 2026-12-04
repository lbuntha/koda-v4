"""Checks on a language-course stop's content before it can go live.

Content is mostly drafted by AI, so these look for the mistakes AI makes: text
in the wrong script, leftover list formatting, Khmer typed in a non-standard
order, a missing meaning, a question whose answer is not among its choices, a
word twice, and steps chosen with nothing for them. Each returns a sentence for
the editor; any one of them keeps the stop from being published.

`khmer_path.problems` keeps the checks every stop has always had (OK marks,
tiles, pictures); these need the course (its language and help languages).
"""

from __future__ import annotations

import re
import unicodedata
from typing import Any

from app.khmer_spelling import normalize_khmer

#: The Unicode script names each language's letters come from (by `unicodedata.name`).
SCRIPTS: dict[str, tuple[str, ...]] = {
    "km": ("KHMER",),
    "th": ("THAI",),
    "lo": ("LAO",),
    "my": ("MYANMAR",),
    "hi": ("DEVANAGARI",),
    "ar": ("ARABIC",),
    "ru": ("CYRILLIC",),
    "zh": ("CJK",),
    "ja": ("CJK", "HIRAGANA", "KATAKANA"),
    "ko": ("HANGUL",),
    **{code: ("LATIN",) for code in ("en", "fr", "es", "pt", "de", "it", "id", "ms", "tl", "vi")},
}

#: "1. ship", "2) ship", "- ship", "* ship", "• ship": a list's marks left in.
_LIST_MARK = re.compile(r"^\s*(?:\d+\s*[.)]|[-*•·])\s+")
#: Markdown left in: **bold**, __bold__, `code`, # heading.
_MARKDOWN = re.compile(r"\*\*|__|`|^\s*#")


def _script_ok(text: str, language: str) -> bool:
    """Every letter of `text` is in the language's script. Unknown languages, digits, marks and punctuation pass."""
    allowed = SCRIPTS.get(language)
    if not allowed:
        return True
    for ch in text:
        if not unicodedata.category(ch).startswith("L"):
            continue
        name = unicodedata.name(ch, "")
        if not name.startswith(allowed):
            return False
    return True


def _has_emoji(text: str) -> bool:
    return any(unicodedata.category(ch) == "So" or 0x1F000 <= ord(ch) <= 0x1FAFF for ch in text)


def _format_problem(text: str) -> str | None:
    """Why `text` still looks like an AI's answer rather than content, or None."""
    if text != text.strip() or "  " in text:
        return "has extra spaces"
    if _LIST_MARK.match(text):
        return "starts with a list number or bullet"
    if _MARKDOWN.search(text):
        return "has formatting marks (** or `)"
    if _has_emoji(text):
        return "has an emoji"
    return None


def _language_name(code: str) -> str:
    return {"km": "Khmer", "en": "English"}.get(code, code)


def content_problems(draft: dict[str, Any], course: dict[str, Any]) -> list[str]:
    """What keeps a stop (in the shared item shape) from going live in `course`. Empty: nothing."""
    language = course.get("language") or course.get("id") or ""
    help_langs: list[str] = [h for h in course.get("help") or [] if h != language]
    first_help = help_langs[0] if help_langs else None
    out: list[str] = []

    def text_checks(text: str, what: str) -> None:
        if not text:
            return
        if why := _format_problem(text):
            out.append(f"{what} {text!r} {why}.")
        if not _script_ok(text, language):
            out.append(f"{what} {text!r} is not written in {_language_name(language)}.")
        if language == "km" and normalize_khmer(text) != text:
            out.append(f"{what} {text!r} is typed in a non-standard order. Type it again.")

    def help_checks(item: dict[str, Any], label: str, needs_meaning: bool) -> None:
        help_ = item.get("help") or {}
        for lang in help_langs:
            meaning = ((help_.get(lang) or {}).get("meaning") or "").strip()
            if meaning:
                if why := _format_problem((help_.get(lang) or {}).get("meaning") or ""):
                    out.append(f"The meaning of {label!r} {why}.")
                if not _script_ok(meaning, lang):
                    out.append(f"The meaning of {label!r} is not written in {_language_name(lang)}.")
        # Khmer's course is mostly for Khmer children, who read no help: its missing meanings are a
        # warning in the Studio (publishWarnings.ts), not a block. Every other course needs them.
        if needs_meaning and first_help and language != "km" and not ((help_.get(first_help) or {}).get("meaning") or "").strip():
            out.append(f"{label!r} has no meaning in {_language_name(first_help)}.")

    meet = draft.get("meet") or {}
    words: list[dict[str, Any]] = [*(draft.get("words") or []), *(draft.get("build") or [])]
    sentences: list[dict[str, Any]] = draft.get("sentences") or []

    if meet.get("word"):
        text_checks(meet["word"].get("text") or "", "The word")
        help_checks(meet["word"], meet["word"].get("text") or "", True)
    for w in meet.get("more") or []:
        text_checks(w.get("text") or "", "The word")
        help_checks(w, w.get("text") or "", True)
    for w in words:
        text_checks(w.get("text") or "", "The word")
        help_checks(w, w.get("text") or "", True)
    for s in sentences:
        text_checks(s.get("text") or "", "The sentence")
        help_checks(s, s.get("text") or "", False)
        choices = [c for c in s.get("choices") or [] if c]
        if s.get("question") and s.get("answer") and s["answer"] not in choices:
            out.append(f"The answer to the question for {s.get('text')!r} is not one of its choices.")

    for items in (draft.get("words") or [], draft.get("build") or [], sentences):
        seen: set[str] = set()
        for item in items:
            text = (item.get("text") or "").strip()
            if text and text in seen:
                out.append(f"{text!r} is in this stop twice.")
            seen.add(text)

    # A step the child does needs something to do it with.
    steps = draft.get("steps") or []
    if "spell" in steps and not any(len(w.get("tiles") or []) > 1 for w in words):
        out.append("The Spell step is on, but no word has tiles to build.")
    if "sentence" in steps and not sentences:
        out.append("The Sentence step is on, but there are no sentences.")
    if "read" in steps and not (words or sentences or draft.get("sounds")):
        out.append("The Read step is on, but there is nothing to read.")
    if "meet" in steps and not (meet or draft.get("symbol")):
        out.append("The Meet step is on, but there is nothing to meet.")
    return out


def built_in(course: str, stop_id: str, draft: dict[str, Any] | None) -> bool:
    """A stop the app can play without published content: Khmer's consonants (built into the app) and its unit checks."""
    if course != "km":
        return False
    return stop_id.startswith("check-") or str((draft or {}).get("kind") or "") in ("1", "2")
