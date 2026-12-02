"""One item shape for every language course (docs/superpowers/specs/2026-12-02-language-courses-design.md)."""

from app.path_items import to_new, with_legacy

CLIP = "a" * 64


def _old():
    return {
        "meet": {
            "symbol": "ា",
            "name": "aa",
            "hint": "a long a",
            "word": {"km": "កា", "en": "", "say": "kaa", "tiles": ["ក", "ា"], "ok": True},
            "ok": True,
        },
        "words": [{"km": "ខែ", "en": "moon", "say": "", "tiles": [], "audio": CLIP, "ok": False}],
        "sentences": [{"km": "ចៅខំ។", "en": "", "question": "", "choices": [], "answer": "", "ok": True}],
        "build": [],
        "sounds": ["កា"],
    }


def test_old_items_become_text_and_help():
    new = to_new(_old())
    assert new["symbol"] == "ា" and "symbol" not in new["meet"]
    assert new["meet"]["help"] == {"en": {"hint": "a long a", "sayAs": "aa"}}
    assert new["meet"]["word"] == {"text": "កា", "help": {"en": {"sayAs": "kaa"}}, "tiles": ["ក", "ា"], "ok": True}
    assert new["words"][0] == {"text": "ខែ", "help": {"en": {"meaning": "moon"}}, "tiles": [], "audio": CLIP, "ok": False}
    assert new["sentences"][0]["text"] == "ចៅខំ។" and new["sentences"][0]["help"] == {}
    assert new["sounds"] == ["កា"]


def test_converting_twice_changes_nothing():
    new = to_new(_old())
    assert to_new(new) == new


def test_a_draft_symbol_already_set_wins_over_the_meet_symbol():
    old = {**_old(), "symbol": "ក"}
    assert to_new(old)["symbol"] == "ក"


def test_older_apps_get_the_old_fields_back_beside_the_new():
    back = with_legacy(to_new(_old()))
    assert back["words"][0]["km"] == "ខែ" and back["words"][0]["en"] == "moon" and back["words"][0]["text"] == "ខែ"
    assert back["meet"]["symbol"] == "ា" and back["meet"]["hint"] == "a long a" and back["meet"]["name"] == "aa"
    assert back["meet"]["word"]["say"] == "kaa"
    assert back["sentences"][0]["km"] == "ចៅខំ។" and back["sentences"][0]["en"] == ""
