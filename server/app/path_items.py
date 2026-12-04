"""One item shape for every language course (docs/superpowers/specs/2026-12-02-language-courses-design.md).

A word or sentence is its `text` in the course's language plus `help` per
learner language (`{"en": {"meaning": …, "sayAs": …}}`). The first Khmer Path
stored English as the base instead: `km`, `en`, `say`, and on the meeting
`symbol`, `name` (how it sounds, for English readers) and `hint`.

`to_new` turns either shape into the new one and changes nothing the second
time. `with_legacy` adds the old fields back beside the new ones, for phones
still running an app that reads them.
"""

from __future__ import annotations

from typing import Any

ITEM_LISTS = ("words", "build", "sentences")


def _merge_help(old: dict[str, Any] | None, lang: str, extra: dict[str, str]) -> dict[str, Any]:
    out = {k: dict(v) for k, v in (old or {}).items() if isinstance(v, dict)}
    fill = {k: v for k, v in extra.items() if v}
    if fill:
        out[lang] = {**out.get(lang, {}), **fill}
    return {k: v for k, v in out.items() if v}


def item_to_new(item: dict[str, Any]) -> dict[str, Any]:
    if "km" not in item and "en" not in item and "say" not in item:
        return item
    out = {k: v for k, v in item.items() if k not in ("km", "en", "say")}
    out["text"] = item.get("text") or item.get("km") or ""
    out["help"] = _merge_help(item.get("help"), "en", {"meaning": item.get("en") or "", "sayAs": item.get("say") or ""})
    # Keep the readable order: text first.
    return {"text": out.pop("text"), **out}


def to_new(draft: dict[str, Any]) -> dict[str, Any]:
    out = dict(draft)
    for key in ITEM_LISTS:
        if isinstance(out.get(key), list):
            out[key] = [item_to_new(i) if isinstance(i, dict) else i for i in out[key]]
    meet = out.get("meet")
    if isinstance(meet, dict):
        m = {k: v for k, v in meet.items() if k not in ("symbol", "name", "hint")}
        m["help"] = _merge_help(meet.get("help"), "en", {"hint": meet.get("hint") or "", "sayAs": meet.get("name") or ""})
        if isinstance(meet.get("word"), dict):
            m["word"] = item_to_new(meet["word"])
        if isinstance(meet.get("more"), list):
            m["more"] = [item_to_new(w) if isinstance(w, dict) else w for w in meet["more"]]
        if meet.get("symbol") and not out.get("symbol"):
            out["symbol"] = meet["symbol"]
        out["meet"] = m
    return out


def _item_legacy(item: dict[str, Any]) -> dict[str, Any]:
    en = (item.get("help") or {}).get("en") or {}
    return {**item, "km": item.get("text", ""), "en": en.get("meaning", ""), "say": en.get("sayAs", "")}


def with_legacy(content: dict[str, Any]) -> dict[str, Any]:
    out = dict(content)
    for key in ITEM_LISTS:
        if isinstance(out.get(key), list):
            out[key] = [_item_legacy(i) for i in out[key]]
    meet = out.get("meet")
    if isinstance(meet, dict):
        en = (meet.get("help") or {}).get("en") or {}
        out["meet"] = {
            **meet,
            "symbol": content.get("symbol", ""),
            "name": en.get("sayAs", ""),
            "hint": en.get("hint", ""),
            "word": _item_legacy(meet["word"]) if isinstance(meet.get("word"), dict) else None,
        }
    return out
