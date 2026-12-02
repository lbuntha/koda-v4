"""The English course "Letters and sounds" (scripts/english-path/course.py): a child only ever reads sounds already met."""

import json
from pathlib import Path

from app.routers.khmer_path import problems

SEED = json.loads((Path(__file__).resolve().parents[1] / "app" / "path_seed.json").read_text())
COURSE = next(c for c in SEED["courses"] if c["id"] == "en")
UNITS = SEED["units"]["en"]
STOPS = {s["id"]: s["draft"] for s in SEED["stops"]["en"]}


def _split(word: str, taught: set[str]) -> list[str] | None:
    out, i, word = [], 0, word.lower()
    while i < len(word):
        piece = next((word[i : i + n] for n in (3, 2, 1) if word[i : i + n] in taught and len(word[i : i + n]) == n), None)
        if piece is None:
            return None
        out.append(piece)
        i += len(piece)
    return out


def test_the_course_teaches_the_common_sounds_in_twelve_units_and_stays_unpublished():
    sounds = [STOPS[i]["symbol"] for u in UNITS for i in u["stops"] if STOPS[i]["symbol"]]
    assert len(UNITS) == 12 and len(sounds) == len(set(sounds)) == 49
    assert sounds[:4] == ["s", "a", "t", "p"] and sounds[-1] == "er"
    assert set("abcdefghijklmnoprstuvwxyz") <= set(sounds) and "qu" in sounds, "every letter (q as qu)"
    assert {"sh", "ch", "th", "ng", "ai", "ee", "igh", "oa", "oo", "ar", "or", "ur", "ow", "oi", "ear", "air", "ure"} <= set(sounds)
    assert COURSE["published"] is False and not any(u["published"] for u in UNITS)
    listed = [i for u in UNITS for i in u["stops"]]
    assert sorted(listed) == sorted(STOPS) and len(listed) == len(set(listed)), "every stop in exactly one unit"
    assert [u["stops"][-1] for u in UNITS] == [f"check-{n}" for n in range(1, 13)]


def test_every_word_and_sentence_uses_only_sounds_already_taught():
    taught: set[str] = set()
    for unit in UNITS:
        for sid in unit["stops"]:
            d = STOPS[sid]
            if d["symbol"]:
                taught.add(d["symbol"])
            for w in d["words"] + d["build"]:
                assert w["tiles"] == _split(w["text"], taught), f"{sid}: {w['text']}"
                assert "".join(w["tiles"]) == w["text"].lower()
            for s in d["sentences"]:
                for word in ("".join(c for c in w if c.isalpha()) for w in s["text"].split()):
                    assert _split(word, taught) is not None, f"{sid}: {word!r} in {s['text']!r}"


def test_every_line_has_khmer_help_and_waits_for_a_reader():
    kinds = {c["id"] for c in COURSE["classes"]}
    for sid, d in STOPS.items():
        # Only "not marked OK" stands between a stop and publishing: a Khmer reader's check.
        assert [p for p in problems(d) if "OK" not in p] == [], sid
        items = d["words"] + d["build"] + d["sentences"] + ([d["meet"], d["meet"]["word"]] if d["meet"] else [])
        assert all(item["ok"] is False for item in items), sid
        assert all(item["help"]["km"] for item in items), sid
        if d["symbol"]:
            assert d["kind"] in kinds and d["meet"]["help"]["km"]["sayAs"], sid
