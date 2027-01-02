"""Koda Library: the publish gate, and who may read, write and publish.

The verdict tests mirror `src/library/data/verifyPassage.test.ts` on the same
fixtures — the starter stories, byte-for-byte copies kept in step by a vitest
test — so the server and the editor cannot quietly disagree about a book.
"""

import base64
import copy
import hashlib
import json
from pathlib import Path

import pytest

from app import audio_store
from app.library_verify import tiles_of, verify_passage, why_unspellable
from app.repos import users
from app.security import passwords
from app.settings import settings

FIXTURES = Path(__file__).parent / "fixtures" / "library"
MARKET = json.loads((FIXTURES / "starter-market.json").read_text("utf-8"))
RAINY = json.loads((FIXTURES / "starter-rainy-day.json").read_text("utf-8"))
MARKET_KM = json.loads((FIXTURES / "starter-market-km.json").read_text("utf-8"))
# Publishing needs to know who a book is for; the starters are band A.
for _book in (MARKET, RAINY, MARKET_KM):
    _book["ages"] = [5, 7]


@pytest.fixture(autouse=True)
def library_audio_files(tmp_path, monkeypatch):
    """Integration tests exercise file mapping without depending on FFmpeg."""
    monkeypatch.setattr(settings(), "library_audio_dir", str(tmp_path / "library-audio"))
    monkeypatch.setattr(settings(), "library_audio_bucket", None)
    monkeypatch.setattr(audio_store, "_encode_m4a", lambda data, *_: b"test-m4a:" + data)


def q(p, qid):
    return next(x for x in p["questions"] if x["id"] == qid)


def failing(p, confirmed=True):
    return verify_passage(p, confirmed_split=confirmed).failing_rules()


# ----------------------------------------------------------------- the rules


@pytest.mark.parametrize("p", [MARKET, RAINY, MARKET_KM], ids=lambda p: p["id"])
def test_the_starter_stories_pass_content_checks_but_need_more_questions(p):
    v = verify_passage(p, confirmed_split=True)
    assert v.failures == []
    assert not v.counts_match_band
    assert not v.publishable


def test_counts_at_85_percent_are_publishable_counts():
    p = copy.deepcopy(MARKET)
    p["questions"] = (
        [{"id": f"q{i}", "kind": "comprehension", "prompt": "x", "options": ["a", "b", "c"], "answer": 0,
          "evidence": "s1"} for i in range(9)]
        + [{"id": f"w{i}", "kind": "vocab", "prompt": "x", "word": "x", "options": ["a", "b", "c"], "answer": 0} for i in range(9)]
        + [{"id": f"s{i}", "kind": "spell", "sentence": "s1", "word": "market"} for i in range(9)]
    )
    assert verify_passage(p, confirmed_split=True).counts_match_band
    p["questions"].pop()
    assert not verify_passage(p, confirmed_split=True).counts_match_band


def test_khmer_tiles_match_the_client():
    assert tiles_of("ស្វាយ", "km") == ["ស", "្វ", "ា", "យ"]
    assert tiles_of("ស្ត្រី", "km") == ["ស", "្ត", "្រ", "ី"]
    assert tiles_of("ខ\u17c2\u17d2មរ", "km") == ["ខ", "្ម", "ែ", "រ"]  # typed in drawn order
    assert why_unspellable("ក\u17b6\u17b7", "km") == "two_vowels"
    assert why_unspellable("ក្", "km") == "dangling_coeng"
    assert why_unspellable("ាក", "km") == "starts_with_mark"
    assert why_unspellable("strawberries", "en") == "too_many_tiles"


def test_each_rule_fails_on_its_own_breakage():
    p = copy.deepcopy(MARKET)
    q(p, "q1")["evidence"] = "s1"
    assert failing(p) == [1]

    p = copy.deepcopy(MARKET)
    q(p, "q2")["options"] = ["The zebra", "The mango", "The lion"]
    assert failing(p) == [2]

    p = copy.deepcopy(MARKET)
    q(p, "q2")["options"] = ["The market", "The mango is here", "The sun"]
    assert failing(p) == [3]

    p = copy.deepcopy(MARKET)
    q(p, "q2")["prompt"] = "  "
    assert failing(p) == [4]

    p = copy.deepcopy(MARKET)
    q(p, "sp1")["word"] = "zebra"
    assert failing(p) == [5]

    p = copy.deepcopy(MARKET)
    q(p, "sp2")["word"] = "market"
    q(p, "sp2")["sentence"] = "s1"
    assert failing(p) == [6]

    assert failing(MARKET_KM, confirmed=False) == [8]
    assert failing(MARKET, confirmed=False) == []


def test_a_khmer_distractor_sharing_a_word_in_the_middle_is_seen():
    """Khmer writes without spaces, so the word split hands back a whole clause as
    one token and a four-letter stem only ever sees its opening. A distractor
    built the way a good one is — the story's words rearranged, the shared word in
    the middle — read as story-free, and the server refused to publish a question
    whose author had done nothing wrong. Must agree with the client's verifier.
    """
    p = copy.deepcopy(MARKET_KM)
    target = next(x for x in p["questions"] if x["kind"] == "comprehension")
    shared = next(w for s in p["sentences"] for w in s["words"] if len(w) >= 2)
    right = target["options"][target["answer"]]
    target["options"] = [
        right if i == target["answer"] else f"ភ្លេច{shared}{'ៗ' * (i + 1)}"
        for i in range(len(target["options"]))
    ]
    assert 2 not in failing(p)


def test_a_picture_not_named_for_its_word_needs_that_exact_picture_confirmed():
    p = copy.deepcopy(MARKET)
    p["pictures"]["market"] = "nest"
    q(p, "q4")["answer"] = 2
    assert failing(p) == [1]
    p["confirmedPictures"] = {"market": "nest"}
    assert failing(p) == []
    p["confirmedPictures"] = {"market": "cat"}
    assert failing(p) == [1]


def test_a_picture_word_is_a_whole_word_or_its_plural():
    p = copy.deepcopy(MARKET)
    q(p, "q4")["word"] = "mark"
    p["pictures"]["mark"] = "market"
    p["confirmedPictures"] = {"mark": "market"}
    assert failing(p) == [1]
    assert failing(copy.deepcopy(MARKET)) == []


def test_a_malformed_book_is_refused_not_crashed_on():
    p = copy.deepcopy(MARKET)
    q(p, "q1")["answer"] = 7
    p["sentences"][0]["words"][1] = "went"
    v = verify_passage(p, confirmed_split=True)
    assert 0 in v.failing_rules()
    assert not v.publishable


def test_counts_are_exact():
    p = copy.deepcopy(MARKET)
    p["questions"] = [x for x in p["questions"] if x["id"] != "sp3"]
    v = verify_passage(p, confirmed_split=True)
    assert v.failures == []
    assert not v.counts_match_band
    assert not v.publishable


# ------------------------------------------------------------------- the API


async def _login(client, db, email: str, *, platform_role: str | None = None) -> dict[str, str]:
    await users.create(db, email, passwords.hash_password("123456"), platform_role=platform_role)
    tokens = (await client.post("/auth/login", json={"email": email, "password": "123456"})).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


def _draft(p, **extra):
    return {"passage": {k: v for k, v in p.items() if k not in ("id", "rev")}, **extra}


async def test_an_author_saves_but_short_legacy_content_needs_more_questions(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")

    saved = await client.put("/library/drafts/farm-day", json=_draft(MARKET), headers=dev)
    assert saved.status_code == 200, saved.text
    assert saved.json()["status"] == "draft"

    # Not on the shelf until it is published.
    assert (await client.get("/library/books", headers=dev)).json()["books"] == []

    published = await client.post("/library/drafts/farm-day/publish", headers=dev)
    assert published.status_code == 422 and published.json()["error"]["code"] == "not_publishable"
    assert (await client.get("/library/books", headers=dev)).json()["books"] == []


async def test_word_highlight_times_must_match_the_approved_split(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = copy.deepcopy(MARKET)
    sentence = book["sentences"][0]
    sentence["audio"] = "a" * 64
    sentence["audioCues"] = [
        {"startMs": i * 100, "endMs": (i + 1) * 100}
        for i in range(len(sentence["words"]))
    ]
    kept = await client.put("/library/drafts/timed", json=_draft(book), headers=dev)
    assert kept.status_code == 200, kept.text
    assert kept.json()["draft"]["sentences"][0]["audioCues"] == sentence["audioCues"]

    sentence["audioCues"].pop()
    refused = await client.put("/library/drafts/bad-times", json=_draft(book), headers=dev)
    assert refused.status_code == 400
    assert "approved word split" in refused.text


async def test_a_draft_keeps_question_difficulty_and_refuses_unknown_values(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = copy.deepcopy(MARKET)
    book["band"] = "B"
    book["questions"][0]["difficulty"] = "hard"
    book["questions"][1]["difficulty"] = "medium"

    saved = await client.put("/library/drafts/difficulty-book", json=_draft(book), headers=dev)
    assert saved.status_code == 200, saved.text
    assert saved.json()["draft"]["questions"] == book["questions"]

    book["questions"][0]["difficulty"] = "advanced"
    refused = await client.put("/library/drafts/difficulty-book", json=_draft(book), headers=dev)
    assert refused.status_code == 400


async def test_the_server_refuses_a_book_that_fails_its_checks(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    broken = copy.deepcopy(MARKET)
    q(broken, "q2")["options"] = ["The market", "The mango is here", "The sun"]
    await client.put("/library/drafts/broken", json=_draft(broken), headers=dev)

    refused = await client.post("/library/drafts/broken/publish", headers=dev)
    assert refused.status_code == 422
    assert refused.json()["error"]["code"] == "not_publishable"
    assert "longest" in refused.json()["error"]["message"]
    assert (await client.get("/library/books", headers=dev)).json()["books"] == []


async def test_khmer_needs_a_person_to_confirm_the_split(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await client.put("/library/drafts/market-km", json=_draft(MARKET_KM), headers=dev)
    assert (await client.post("/library/drafts/market-km/publish", headers=dev)).status_code == 422

    await client.put("/library/drafts/market-km", json=_draft(MARKET_KM, confirmedSplit=True), headers=dev)
    assert (await client.post("/library/drafts/market-km/publish", headers=dev)).status_code == 422


async def test_a_parent_can_read_but_not_write(client, db, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    parent = {"Authorization": f"Bearer {tokens['accessToken']}"}

    assert (await client.get("/library/books", headers=parent)).status_code == 200
    assert (await client.get("/library/can-author", headers=parent)).status_code == 403
    assert (await client.get("/library/drafts", headers=parent)).status_code == 403
    assert (await client.put("/library/drafts/x", json=_draft(MARKET), headers=parent)).status_code == 403


async def test_can_author_answers_yes_for_an_operator(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    assert (await client.get("/library/can-author", headers=dev)).status_code == 204


async def test_unpublish_takes_it_off_the_shelf_and_delete_removes_it(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await client.put("/library/drafts/farm-day", json=_draft(MARKET), headers=dev)
    await client.post("/library/drafts/farm-day/publish", headers=dev)
    await client.post("/library/drafts/farm-day/unpublish", headers=dev)
    assert (await client.get("/library/books", headers=dev)).json()["books"] == []
    assert (await client.delete("/library/drafts/farm-day", headers=dev)).status_code == 204
    assert (await client.get("/library/drafts", headers=dev)).json()["books"] == []


async def test_ids_and_sizes_are_bounded(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    assert (await client.put("/library/drafts/Not An Id", json=_draft(MARKET), headers=dev)).status_code in (400, 404)
    huge = copy.deepcopy(MARKET)
    huge["sentences"] = huge["sentences"] * 20
    assert (await client.put("/library/drafts/huge", json=_draft(huge), headers=dev)).status_code == 413



async def test_page_pictures_are_kept_and_must_be_picture_keys(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = copy.deepcopy(MARKET)
    book["sentences"][0]["picture"] = "cat"
    book["sentences"][2]["picture"] = None  # "no picture on this page"
    saved = await client.put("/library/drafts/pics", json=_draft(book), headers=dev)
    assert saved.status_code == 200, saved.text
    sentences = saved.json()["draft"]["sentences"]
    assert sentences[0]["picture"] == "cat" and sentences[2]["picture"] is None

    bad = copy.deepcopy(MARKET)
    bad["sentences"][0]["picture"] = "<svg onload=x>"
    assert (await client.put("/library/drafts/pics", json=_draft(bad), headers=dev)).status_code == 400
    cover = copy.deepcopy(MARKET)
    cover["picture"] = "Not A Key"
    assert (await client.put("/library/drafts/pics", json=_draft(cover), headers=dev)).status_code == 400


PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


async def test_a_photo_is_stored_by_its_hash_and_shown_to_readers(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    up = await client.post("/library/images", json={"mime": "image/png", "data": base64.b64encode(PNG).decode()}, headers=dev)
    assert up.status_code == 200, up.text
    image_id = up.json()["id"]
    assert image_id == hashlib.sha256(PNG).hexdigest()
    got = await client.get(f"/library/images/{image_id}", headers=dev)
    assert got.status_code == 200 and got.content == PNG
    assert got.headers["content-type"] == "image/png" and got.headers["x-content-type-options"] == "nosniff"


async def test_ai_pictures_are_listed_newest_first_and_found_by_description(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    plain = await client.post("/library/images", json={"mime": "image/png", "data": base64.b64encode(PNG).decode()}, headers=dev)
    assert plain.status_code == 200
    assert (await client.get("/library/images", headers=dev)).json() == {"images": []}

    first = PNG + b"\x01"
    second = PNG + b"\x02"
    for data, prompt in ((first, "A mango tree"), (second, "A school in Cambodia")):
        body = {"mime": "image/png", "data": base64.b64encode(data).decode(), "source": "ai", "prompt": prompt}
        up = await client.post("/library/images", json=body, headers=dev)
        assert up.status_code == 200, up.text

    listed = (await client.get("/library/images", headers=dev)).json()["images"]
    assert [i["prompt"] for i in listed] == ["A school in Cambodia", "A mango tree"]
    assert listed[1]["id"] == hashlib.sha256(first).hexdigest() and "data" not in listed[1]
    found = (await client.get("/library/images", params={"q": "mango"}, headers=dev)).json()["images"]
    assert [i["prompt"] for i in found] == ["A mango tree"]

    # A plain photo later made again by AI is labelled too.
    blank = {"mime": "image/png", "data": base64.b64encode(PNG).decode()}
    await client.post("/library/images", json={**blank, "source": "ai", "prompt": "Blank"}, headers=dev)
    assert len((await client.get("/library/images", headers=dev)).json()["images"]) == 3
    every = (await client.get("/library/images", params={"source": "all"}, headers=dev)).json()["images"]
    assert len(every) == 3
    refused = await client.post("/library/images", json={**blank, "source": "other"}, headers=dev)
    assert refused.status_code in (400, 422)


async def test_only_real_photos_are_accepted(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    svg = base64.b64encode(b"<svg onload='x'/>").decode()
    assert (await client.post("/library/images", json={"mime": "image/svg+xml", "data": svg}, headers=dev)).status_code == 415
    assert (await client.post("/library/images", json={"mime": "image/png", "data": svg}, headers=dev)).status_code == 415


async def test_a_page_photo_and_its_place_are_kept_and_must_exist_to_publish(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = copy.deepcopy(MARKET)
    missing = "photo-" + "a" * 64
    book["sentences"][0].update({"picture": missing, "pictureAt": "left"})
    saved = await client.put("/library/drafts/photo-book", json=_draft(book), headers=dev)
    assert saved.status_code == 200, saved.text
    assert saved.json()["draft"]["sentences"][0]["pictureAt"] == "left"
    refused = await client.post("/library/drafts/photo-book/publish", headers=dev)
    assert refused.status_code == 422 and "question counts" in refused.text

    up = await client.post("/library/images", json={"mime": "image/png", "data": base64.b64encode(PNG).decode()}, headers=dev)
    book["sentences"][0]["picture"] = "photo-" + up.json()["id"]
    await client.put("/library/drafts/photo-book", json=_draft(book), headers=dev)
    assert (await client.post("/library/drafts/photo-book/publish", headers=dev)).status_code == 422

    book["sentences"][0]["pictureAt"] = "middle"
    assert (await client.put("/library/drafts/photo-book", json=_draft(book), headers=dev)).status_code == 400


async def test_an_author_page_break_is_kept_and_must_be_true_or_false(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = copy.deepcopy(MARKET)
    book["sentences"][1]["pageBreak"] = True
    saved = await client.put("/library/drafts/break-book", json=_draft(book), headers=dev)
    assert saved.status_code == 200, saved.text
    assert saved.json()["draft"]["sentences"][1]["pageBreak"] is True

    book["sentences"][1]["pageBreak"] = "yes"
    assert (await client.put("/library/drafts/break-book", json=_draft(book), headers=dev)).status_code == 400


async def test_a_page_text_size_and_alignment_are_kept_and_checked(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = copy.deepcopy(MARKET)
    book["sentences"][0].update({"textSize": "huge", "textAlign": "center"})
    saved = await client.put("/library/drafts/text-book", json=_draft(book), headers=dev)
    assert saved.status_code == 200, saved.text
    assert saved.json()["draft"]["sentences"][0]["textSize"] == "huge"
    assert saved.json()["draft"]["sentences"][0]["textAlign"] == "center"

    book["sentences"][0]["textSize"] = "giant"
    assert (await client.put("/library/drafts/text-book", json=_draft(book), headers=dev)).status_code == 400
    book["sentences"][0].update({"textSize": "large", "textAlign": "justify"})
    assert (await client.put("/library/drafts/text-book", json=_draft(book), headers=dev)).status_code == 400


async def test_reading_help_is_saved_and_bounded(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = copy.deepcopy(MARKET)
    design = {"why": "They went to buy fruit.", "recap": "They walked to the market."}
    book["sentences"][0]["pageDesign"] = design
    book["wordNotes"] = {"mango": {"meaning": "A sweet fruit."}}
    url = "/library/drafts/reading-help-book"

    saved = await client.put(url, json=_draft(book), headers=dev)
    assert saved.status_code == 200, saved.text
    draft = (await client.get(url, headers=dev)).json()["draft"]
    assert draft["sentences"][0]["pageDesign"] == design
    assert draft["wordNotes"] == book["wordNotes"]

    for field, bad in (("why", False), ("recap", "x" * 401)):
        book["sentences"][0]["pageDesign"] = {**design, field: bad}
        assert (await client.put(url, json=_draft(book), headers=dev)).status_code == 400


# ------------------------------------------------------------- the studio list


async def _shelf_of(client, dev, n: int, **over) -> None:
    for i in range(n):
        book = {**copy.deepcopy(MARKET), **over, "title": f"{over.get('title', 'Book')} {i:02d}"}
        await client.put(f"/library/drafts/{over.get('prefix', 'book')}-{i:02d}", json=_draft(book), headers=dev)


async def test_the_studio_list_pages_and_counts_in_the_database(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await _shelf_of(client, dev, 12)
    page = (await client.get("/library/drafts?pageSize=5&page=3", headers=dev)).json()
    assert page["total"] == 12 and page["pages"] == 3 and page["page"] == 3
    assert len(page["books"]) == 2
    row = page["books"][0]
    # A summary, never the story.
    assert "draft" not in row and "sentences" in row and isinstance(row["sentences"], int)
    assert row["sentences"] == len(MARKET["sentences"]) and row["questions"] == len(MARKET["questions"])
    assert {k: page["stats"][k] for k in ("all", "draft", "published", "changed", "reported")} == {
        "all": 12, "draft": 12, "published": 0, "changed": 0, "reported": 0}

    titles = [b["title"] for b in (await client.get("/library/drafts?sort=title&pageSize=100", headers=dev)).json()["books"]]
    assert titles == sorted(titles)


async def test_the_studio_list_searches_filters_and_offers_only_real_options(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await _shelf_of(client, dev, 3, title="Farm", prefix="farm")
    await _shelf_of(client, dev, 2, title="Rain", prefix="rain", category="Weather & play", band="B")
    await client.put("/library/drafts/km-one", json=_draft(MARKET_KM), headers=dev)

    got = (await client.get("/library/drafts?q=rain", headers=dev)).json()
    assert {b["id"] for b in got["books"]} == {"rain-00", "rain-01"}
    assert (await client.get("/library/drafts?q=FARM-0", headers=dev)).json()["total"] == 3  # the id matches too
    assert (await client.get("/library/drafts?q=.*", headers=dev)).json()["total"] == 0  # a pattern is text, not a regex
    assert (await client.get("/library/drafts?language=km", headers=dev)).json()["total"] == 1
    assert (await client.get("/library/drafts?band=B&category=Weather %26 play", headers=dev)).json()["total"] == 2

    facets = (await client.get("/library/drafts", headers=dev)).json()["facets"]
    assert {f["value"]: f["count"] for f in facets["languages"]} == {"en": 5, "km": 1}
    assert {f["value"] for f in facets["categories"]} >= {"Weather & play"}


async def test_each_filter_counts_within_the_other_filters(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await _shelf_of(client, dev, 3, title="Farm", prefix="farm", band="A")
    await _shelf_of(client, dev, 2, title="Rain", prefix="rain", category="Weather & play", band="B")
    await client.put("/library/drafts/km-one", json=_draft({**MARKET_KM, "band": "B"}), headers=dev)

    def counts(page, menu):
        return {f["value"]: f["count"] for f in page["facets"][menu]}

    everything = (await client.get("/library/drafts", headers=dev)).json()
    assert sum(counts(everything, "categories").values()) == 6

    level_b = (await client.get("/library/drafts?band=B", headers=dev)).json()
    # The shelf and language menus count only Level B books, and add up to the list.
    assert sum(counts(level_b, "categories").values()) == level_b["total"] == 3
    assert counts(level_b, "languages") == {"en": 2, "km": 1}
    # The level menu ignores its own choice, so every level stays there to switch to.
    assert counts(level_b, "bands") == {"A": 3, "B": 3}

    # Search and status narrow the counts too.
    rain = (await client.get("/library/drafts?q=rain", headers=dev)).json()
    assert counts(rain, "categories") == {"Weather & play": 2}
    assert (await client.get("/library/drafts?status=published", headers=dev)).json()["facets"]["categories"] == []

    # A choice the other filters leave empty stays in its menu, at 0.
    empty = (await client.get("/library/drafts?band=A&category=Weather %26 play", headers=dev)).json()
    assert empty["total"] == 0 and counts(empty, "categories")["Weather & play"] == 0


async def test_the_studio_list_knows_published_changed_and_reported(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await _shelf_of(client, dev, 3)
    for i in (0, 1):
        assert (await client.post(f"/library/drafts/book-0{i}/publish", headers=dev)).status_code == 422
    await client.put("/library/drafts/book-01", json=_draft({**MARKET, "title": "Book 01 again"}), headers=dev)  # saved after publishing
    await client.post("/library/books/book-00/reports", json={"rev": 1, "reason": "other", "note": ""}, headers=dev)

    stats = (await client.get("/library/drafts", headers=dev)).json()["stats"]
    assert {k: stats[k] for k in ("all", "draft", "published", "changed", "reported")} == {
        "all": 3, "draft": 3, "published": 0, "changed": 0, "reported": 1}
    changed = (await client.get("/library/drafts?status=changed", headers=dev)).json()["books"]
    assert changed == []
    reported = (await client.get("/library/drafts?status=reported", headers=dev)).json()["books"]
    assert [(b["id"], b["reports"]) for b in reported] == [("book-00", 1)]
    assert len((await client.get("/library/reports?bookId=book-00", headers=dev)).json()["reports"]) == 1
    assert (await client.get("/library/reports?bookId=book-02", headers=dev)).json()["reports"] == []


async def test_one_book_loads_in_full_and_the_list_rejects_silly_requests(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await _shelf_of(client, dev, 1)
    full = (await client.get("/library/drafts/book-00", headers=dev)).json()
    assert full["draft"]["sentences"] == MARKET["sentences"]
    assert (await client.get("/library/drafts/nope", headers=dev)).status_code == 404
    assert (await client.get("/library/drafts?pageSize=1000", headers=dev)).status_code == 422
    assert (await client.get("/library/drafts?status=everything", headers=dev)).status_code == 422
    assert (await client.get("/library/drafts?sort=random", headers=dev)).status_code == 422
    meta = (await client.get("/library/studio/meta", headers=dev)).json()
    assert "Weather & play" in meta["categories"] and meta["pageSizeMax"] == 100 and "changed" in meta["statuses"]


async def test_an_author_can_start_a_shelf_of_their_own(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    # Tidied on the way in, then offered for every book after.
    await _shelf_of(client, dev, 1, prefix="sea", category="  Sea   life ")
    assert (await client.get("/library/drafts/sea-00", headers=dev)).json()["category"] == "Sea life"
    meta = (await client.get("/library/studio/meta", headers=dev)).json()
    assert "Sea life" in meta["categories"] and "Animals" in meta["categories"]

    for bad in ("   ", "x" * 41):
        book = {**copy.deepcopy(MARKET), "category": bad}
        assert (await client.put("/library/drafts/bad-shelf", json=_draft(book), headers=dev)).status_code == 400


async def test_the_units_to_record_come_from_every_khmer_book(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await client.put("/library/drafts/km-one", json=_draft(MARKET_KM), headers=dev)
    units = (await client.get("/library/studio/spelling-units", headers=dev)).json()["units"]
    words = [q["word"] for q in MARKET_KM["questions"] if q["kind"] == "spell"]
    assert set(units) == {u for w in words for u in tiles_of(w, "km")}

# ------------------------------------------------------------- recordings


WAV = b"RIFF" + b"\x00" * 40 + b"sound"


def _b64(data: bytes) -> str:
    import base64

    return base64.b64encode(data).decode()


async def test_recordings_upload_once_play_for_readers_and_stay_optional(client, db, signup_body):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    up = await client.post("/library/audio", json={"mime": "audio/wav", "data": _b64(WAV)}, headers=dev)
    assert up.status_code == 200, up.text
    clip = up.json()["id"]
    assert len(clip) == 64
    # The same bytes are the same clip.
    assert (await client.post("/library/audio", json={"mime": "audio/wav", "data": _b64(WAV)}, headers=dev)).json()["id"] == clip
    sizes = await client.post("/library/audio/sizes", json={"ids": [clip]}, headers=dev)
    assert sizes.status_code == 200
    stored = b"test-m4a:" + WAV
    assert sizes.json()["sizes"] == {clip: len(stored)}
    path = Path(settings().library_audio_dir) / clip[:2] / clip[2:4] / f"{clip}.m4a"
    assert path.read_bytes() == stored
    assert await db.library_audio.count_documents({}) == 0

    book = copy.deepcopy(MARKET)
    book["sentences"][0]["audio"] = clip
    await client.put("/library/drafts/farm-day", json=_draft(book), headers=dev)
    assert (await client.post("/library/drafts/farm-day/publish", headers=dev)).status_code == 422

    # A family device can play it; it is marked immutable so it can be kept offline.
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    parent = {"Authorization": f"Bearer {tokens['accessToken']}"}
    got = await client.get(f"/library/audio/{clip}", headers=parent)
    assert got.status_code == 200 and got.content == stored
    assert got.headers["content-type"].startswith("audio/mp4")
    assert "immutable" in got.headers["cache-control"]

    # …but may not upload.
    assert (await client.post("/library/audio", json={"mime": "audio/wav", "data": _b64(WAV)}, headers=parent)).status_code == 403


async def test_a_book_pointing_at_a_missing_recording_is_refused(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = copy.deepcopy(MARKET)
    book["sentences"][0]["audio"] = "f" * 64
    await client.put("/library/drafts/farm-day", json=_draft(book), headers=dev)
    refused = await client.post("/library/drafts/farm-day/publish", headers=dev)
    assert refused.status_code == 422 and refused.json()["error"]["code"] == "not_publishable"

    book["sentences"][0]["audio"] = "s1.m4a"
    await client.put("/library/drafts/farm-day", json=_draft(book), headers=dev)
    assert (await client.post("/library/drafts/farm-day/publish", headers=dev)).json()["error"]["code"] == "not_publishable"


@pytest.mark.parametrize("part", ["understand", "match", "words", "opposites", "spell"])
async def test_quiz_audio_requires_a_stored_clip_and_is_published(client, db, part):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = copy.deepcopy(MARKET)
    book["questionCounts"] = {"understand": 2, "words": 2, "spell": 3}
    if part == "match":
        question = copy.deepcopy(MATCH_SET)
        book["questions"].append(question)
        book["questionCounts"]["match"] = 1
    elif part == "opposites":
        book["notesInQuiz"] = {"opposite": True}
        book["wordNotes"] = {"hot": {"opposite": "cold"}, "sweet": {"opposite": "sour"}}
        question = book.setdefault("oppositeAudio", {})
    else:
        kind = {"understand": "comprehension", "words": "vocab", "spell": "spell"}[part]
        question = next(item for item in book["questions"] if item["kind"] == kind)
    field = "opposite-1" if part == "opposites" else "audio"
    question[field] = "quiz.m4a"
    assert (await client.put("/library/drafts/farm-day", json=_draft(book), headers=dev)).status_code == 400

    question[field] = "f" * 64
    assert (await client.put("/library/drafts/farm-day", json=_draft(book), headers=dev)).status_code == 200
    refused = await client.post("/library/drafts/farm-day/publish", headers=dev)
    assert refused.status_code == 422 and refused.json()["error"]["code"] == "missing_audio"

    up = await client.post("/library/audio", json={"mime": "audio/wav", "data": _b64(WAV)}, headers=dev)
    question[field] = up.json()["id"]
    assert (await client.put("/library/drafts/farm-day", json=_draft(book), headers=dev)).status_code == 200
    published = await client.post("/library/drafts/farm-day/publish", headers=dev)
    assert published.status_code == 200, published.text
    passage = published.json()["published"]
    kept = passage["oppositeAudio"] if part == "opposites" else q(passage, question["id"])
    assert kept[field] == question[field]


async def test_recordings_are_bounded(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    assert (await client.post("/library/audio", json={"mime": "text/html", "data": _b64(WAV)}, headers=dev)).status_code == 415
    assert (await client.post("/library/audio", json={"mime": "audio/wav", "data": "not base64!"}, headers=dev)).status_code == 400
    big = _b64(b"x" * (2 * 1024 * 1024 + 1))
    assert (await client.post("/library/audio", json={"mime": "audio/wav", "data": big}, headers=dev)).status_code == 413
    assert (await client.get("/library/audio/nope", headers=dev)).status_code == 404


# -------------------------------------------------------------------- reports


async def test_a_reader_reports_a_book_and_an_author_resolves_it(client, db, signup_body):
    # The admin: this book has no owner, and only `content:all` hears about those.
    dev = await _login(client, db, "dev@example.com", platform_role="core")
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    parent = {"Authorization": f"Bearer {tokens['accessToken']}"}

    made = await client.post(
        "/library/books/farm-day/reports",
        json={"rev": 2, "reason": "wrong_question", "note": "q2 has two right answers"},
        headers=parent,
    )
    assert made.status_code == 201, made.text

    # Only authors read the reports.
    assert (await client.get("/library/reports", headers=parent)).status_code == 403
    reports = (await client.get("/library/reports", headers=dev)).json()["reports"]
    assert [(r["bookId"], r["rev"], r["reason"], r["note"]) for r in reports] == [
        ("farm-day", 2, "wrong_question", "q2 has two right answers")
    ]

    assert (await client.post(f"/library/reports/{reports[0]['id']}/resolve", headers=dev)).status_code == 204
    assert (await client.get("/library/reports", headers=dev)).json()["reports"] == []
    assert (await client.post(f"/library/reports/{reports[0]['id']}/resolve", headers=dev)).status_code == 404


async def test_a_report_needs_a_known_reason(client, db, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    parent = {"Authorization": f"Bearer {tokens['accessToken']}"}
    assert (await client.post("/library/books/farm-day/reports", json={"reason": "spam"}, headers=parent)).status_code == 400


def test_khmer_marks_do_not_make_a_choice_look_longer():
    """ប៊ូប៊ូ is six code points but two letters wide, like ម៉ូក and បូបូ."""
    from app.library_verify import _looks_long

    assert [_looks_long(o) for o in ["ប៊ូប៊ូ", "ម៉ូក", "បូបូ"]] == [2, 2, 2]
    assert _looks_long("ក្បាល") == _looks_long("កាល") == 2  # the subscript rides on its letter
    assert _looks_long("The mango") == 9


# ----------------------------------------------------------------- matching (optional)

MATCH_SET = {
    "id": "m1",
    "kind": "match",
    "prompt": "Match each question to its answer.",
    "pairs": [
        {"left": "Where does Sokha go?", "right": "the market", "evidence": "s1"},
        {"left": "What is sweet?", "right": "the mango", "evidence": "s3"},
        {"left": "How do they get home?", "right": "walk", "evidence": "s4"},
    ],
}


def _with_set(s=MATCH_SET):
    p = copy.deepcopy(MARKET)
    p["questions"] = [*p["questions"], copy.deepcopy(s)]
    return p


def test_matching_is_optional_and_counted_apart_from_the_required_parts():
    plain = verify_passage(copy.deepcopy(MARKET), confirmed_split=True)
    assert plain.counts["match"] == 0 and plain.failures == []
    v = verify_passage(_with_set(), confirmed_split=True)
    assert v.failures == []
    assert v.counts["match"] == 1
    assert v.counts_match_band == plain.counts_match_band


def test_a_matching_answer_must_be_in_the_story_or_its_sentence():
    bad = copy.deepcopy(MATCH_SET)
    bad["pairs"][1] = {"left": "What is sweet?", "right": "a pineapple"}
    assert failing(_with_set(bad)) == [1]
    bad = copy.deepcopy(MATCH_SET)
    bad["pairs"][1]["evidence"] = "s4"
    assert failing(_with_set(bad)) == [1]


def test_a_matching_set_needs_three_to_five_distinct_full_pairs():
    few = copy.deepcopy(MATCH_SET)
    few["pairs"] = few["pairs"][:2]
    assert failing(_with_set(few)) == [0]
    empty = copy.deepcopy(MATCH_SET)
    empty["pairs"][0] = {"left": "", "right": "the market"}
    assert failing(_with_set(empty)) == [0]
    twice = copy.deepcopy(MATCH_SET)
    twice["pairs"][2] = dict(twice["pairs"][0])
    assert 0 in failing(_with_set(twice))


def test_two_matching_sets_cannot_ask_the_same_question():
    p = _with_set()
    p["questions"].append({**copy.deepcopy(MATCH_SET), "id": "m2"})
    assert failing(p) == [6]


def test_a_blank_matching_set_is_reported_as_empty_not_as_repeated():
    p = _with_set({**MATCH_SET, "pairs": [{"left": "", "right": ""}] * 3})
    messages = [c.message for c in verify_passage(p, confirmed_split=True).failures if c.question == "m1"]
    assert messages == ["every pair needs both sides filled in"]


async def test_a_book_says_who_it_is_for_before_it_is_published(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = copy.deepcopy(MARKET)

    # A draft may be saved before its ages are chosen…
    del book["ages"]
    saved = await client.put("/library/drafts/no-age", json=_draft(book), headers=dev)
    assert saved.status_code == 200, saved.text
    # …but it is not published without them, whatever else is ready.
    refused = await client.post("/library/drafts/no-age/publish", headers=dev)
    assert refused.status_code == 422 and refused.json()["error"]["code"] == "missing_ages"

    # Ages are whole years from 4 to 18, youngest first.
    for bad in ([7, 5], [2, 6], [5, 30], [5], "5-7"):
        book["ages"] = bad
        assert (await client.put("/library/drafts/no-age", json=_draft(book), headers=dev)).status_code == 400, bad

    book["ages"] = [6, 8]
    kept = await client.put("/library/drafts/no-age", json=_draft(book), headers=dev)
    assert kept.json()["draft"]["ages"] == [6, 8]


async def test_a_book_s_topics_come_from_the_shared_list(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = copy.deepcopy(MARKET)

    book["topics"] = ["food", "money", "food"]
    kept = await client.put("/library/drafts/topics", json=_draft(book), headers=dev)
    assert kept.status_code == 200, kept.text
    # Once each, in the list's order.
    assert kept.json()["draft"]["topics"] == ["money", "food"]

    book["topics"] = ["dragons"]
    refused = await client.put("/library/drafts/topics", json=_draft(book), headers=dev)
    assert refused.status_code == 400 and refused.json()["error"]["code"] == "invalid_topics"


async def test_the_shelf_index_and_batch_send_only_what_a_device_asks_for(client, db, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    reader = {"Authorization": f"Bearer {tokens['accessToken']}"}
    for book_id, rev in (("b-one", 2), ("a-two", 1)):
        await db.library_books.insert_one(
            {
                "id": book_id,
                "deletedAt": None,
                "draft": {"secret": "draft text"},
                "published": {"id": book_id, "rev": rev, "title": book_id},
            }
        )
    await db.library_books.insert_one({"id": "c-draft", "deletedAt": None, "draft": {"id": "c-draft"}, "published": None})
    await db.library_books.insert_one({"id": "d-gone", "deletedAt": "2026-01-01", "published": {"id": "d-gone", "rev": 1}})
    # Rows written straight to the database get their summary at the next start.
    from app.repos import library as library_repo

    assert await library_repo.backfill_summaries(db) == 4
    assert await library_repo.backfill_summaries(db) == 0

    index = (await client.get("/library/books/index", headers=reader)).json()
    assert index == {"books": [{"id": "a-two", "rev": 1}, {"id": "b-one", "rev": 2}]}

    batch = (await client.post("/library/books/batch", json={"ids": ["b-one", "c-draft", "d-gone", "nope"]}, headers=reader)).json()
    assert batch == {"books": [{"id": "b-one", "rev": 2, "title": "b-one"}]}

    # The whole-shelf answer older builds use: published copies only, never a draft.
    whole = (await client.get("/library/books", headers=reader)).json()["books"]
    assert [b["id"] for b in whole] == ["a-two", "b-one"]
    assert "secret" not in str(whole)

    too_many = await client.post("/library/books/batch", json={"ids": [f"x{i}" for i in range(101)]}, headers=reader)
    assert too_many.status_code == 422


def _review_book():
    book = copy.deepcopy(MARKET)
    book["questionCounts"] = {"understand": 2, "words": 2, "spell": 3}
    return book


@pytest.mark.parametrize("location", ["word", "choice"])
async def test_missing_quiz_photo_blocks_publish(client, db, location):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    book = _review_book()
    photo = "photo-" + "a" * 64
    if location == "word":
        book["pictures"]["sweet"] = photo
    else:
        question = next(item for item in book["questions"] if item["kind"] == "vocab")
        question["options"][(question["answer"] + 1) % 3] = photo
    path = "/library/drafts/review"
    assert (await client.put(path, json=_draft(book), headers=dev)).status_code == 200
    result = await client.post(path + "/publish", headers=dev)
    assert result.status_code == 422
    assert result.json()["error"]["code"] == "missing_photo"


@pytest.mark.parametrize("edited", [False, True])
async def test_publish_after_interrupted_revision(client, db, edited):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    path = "/library/drafts/review"
    saved = await client.put(path, json=_draft(_review_book()), headers=dev)
    frozen = {**saved.json()["draft"], "rev": 1}
    if edited:
        frozen["title"] = "Earlier draft"
    await db.library_revisions.insert_one({"bookId": "review", "rev": 1, "passage": frozen})
    result = await client.post(path + "/publish", headers=dev)
    assert result.status_code == 200
    assert result.json()["rev"] == (2 if edited else 1)
    assert result.json()["published"]["title"] == MARKET["title"]
    first = await db.library_revisions.find_one({"bookId": "review", "rev": 1})
    assert first["passage"] == frozen


async def test_versioned_saves_and_publish_preserve_other_edits(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    path = "/library/drafts/review"
    book = _review_book()
    create = _draft(book, expectedVersion=-1)
    first = await client.put(path, json=create, headers=dev)
    assert first.json()["draftVersion"] == 1
    assert (await client.put(path, json=create, headers=dev)).status_code == 409
    second = await client.put(path, json=_draft({**book, "title": "Later"}, expectedVersion=1), headers=dev)
    assert second.json()["draftVersion"] == 2
    assert (await client.put(path, json=_draft(book, expectedVersion=1), headers=dev)).status_code == 409
    assert (await client.post(path + "/publish?expectedVersion=1", headers=dev)).status_code == 409
    assert (await client.get(path, headers=dev)).json()["draft"]["title"] == "Later"
    assert (await client.post(path + "/publish?expectedVersion=2", headers=dev)).status_code == 200
