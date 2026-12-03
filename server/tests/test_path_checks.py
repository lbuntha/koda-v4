"""The content checks a language course's stop passes before it goes live (app/path_checks.py)."""

from app.path_checks import built_in, content_problems

EN = {"id": "en", "language": "en", "help": ["km"]}
KM = {"id": "km", "language": "km", "help": ["en"]}


def word(text, meaning="", lang="km", tiles=None):
    return {"text": text, "help": {lang: {"meaning": meaning}} if meaning else {}, "tiles": tiles or [], "ok": True}


def test_clean_ai_content_passes():
    draft = {"steps": ["read", "spell"], "words": [word("ship", "កប៉ាល់", tiles=["sh", "i", "p"])], "sentences": []}
    assert content_problems(draft, EN) == []


def test_text_in_the_wrong_script_is_caught():
    found = content_problems({"words": [word("កប៉ាល់", "ship")]}, EN)
    assert "The word 'កប៉ាល់' is not written in English." in found
    found = content_problems({"words": [word("ship", "ship")]}, EN)
    assert "The meaning of 'ship' is not written in Khmer." in found


def test_leftover_ai_formatting_is_caught():
    for text, why in [
        ("1. ship", "starts with a list number or bullet"),
        ("- ship", "starts with a list number or bullet"),
        ("**ship**", "has formatting marks (** or `)"),
        ("ship ", "has extra spaces"),
        ("ship 🚢", "has an emoji"),
    ]:
        assert f"The word {text!r} {why}." in content_problems({"words": [word(text, "កប៉ាល់")]}, EN), text


def test_khmer_in_a_non_standard_order_is_caught():
    # ក + ា + ់ typed with the sign before the vowel: looks the same, stored differently.
    wrong = "ក់ា"
    assert any("non-standard order" in p for p in content_problems({"words": [word(wrong, "x", "en")]}, KM))
    assert not any("non-standard order" in p for p in content_problems({"words": [word("កា់", "x", "en")]}, KM))


def test_a_word_needs_a_meaning_in_the_first_help_language():
    assert "'ship' has no meaning in Khmer." in content_problems({"words": [word("ship")]}, EN)
    assert content_problems({"words": [word("ship")]}, {**EN, "help": []}) == []
    # Khmer's course only warns (in the Studio): its children read no help.
    assert content_problems({"words": [word("បី")]}, KM) == []


def test_a_question_s_answer_must_be_a_choice():
    s = {"text": "A fish.", "help": {}, "question": "What is it?", "choices": ["a fish", "a cat"], "answer": "a dog"}
    assert "The answer to the question for 'A fish.' is not one of its choices." in content_problems({"sentences": [s]}, EN)


def test_a_word_twice_is_caught():
    assert "'ship' is in this stop twice." in content_problems({"words": [word("ship", "ក"), word("ship", "ក")]}, EN)


def test_a_step_needs_something_to_do():
    found = content_problems({"steps": ["spell", "sentence", "read", "meet"]}, EN)
    assert "The Spell step is on, but no word has tiles to build." in found
    assert "The Sentence step is on, but there are no sentences." in found
    assert "The Read step is on, but there is nothing to read." in found
    assert "The Meet step is on, but there is nothing to meet." in found


def test_only_khmer_consonants_and_checks_play_without_published_content():
    assert built_in("km", "ka", {"kind": "1"}) and built_in("km", "check-3", {})
    assert not built_in("km", "aa", {"kind": "vowel"}) and not built_in("en", "check-1", {})
