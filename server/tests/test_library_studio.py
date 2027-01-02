"""The Book Studio's jobs: what waits, review marks, questions, words, many books at once."""

from __future__ import annotations

import copy

from app import library_facts
from app.repos import library as library_repo
from tests.test_library import MARKET, MARKET_KM, _draft, _login, _review_book


def _ready(**over):
    return {**_review_book(), **over}


async def _put(client, dev, book_id, book, **extra):
    got = await client.put(f"/library/drafts/{book_id}", json=_draft(book, **extra), headers=dev)
    assert got.status_code == 200, got.text
    return got.json()


async def _row(client, dev, book_id):
    books = (await client.get("/library/drafts?pageSize=100", headers=dev)).json()["books"]
    return next(b for b in books if b["id"] == book_id)


async def _jobs(client, dev):
    return (await client.get("/library/studio/jobs", headers=dev)).json()


def test_pages_break_where_the_reader_breaks_them():
    line = {"text": "x" * 60, "words": ["x"]}
    assert [len(p) for p in library_facts.pages_of({"band": "A", "sentences": [line] * 5})] == [2, 2, 1]
    assert [len(p) for p in library_facts.pages_of({"band": "C", "sentences": [line] * 5})] == [3, 2]
    long = {"text": "x" * 160, "words": ["x"]}
    assert [len(p) for p in library_facts.pages_of({"band": "A", "sentences": [long, long]})] == [1, 1]
    own = [{**line, "pageBreak": True}, {**line, "pageBreak": True}, {**line, "pageBreak": False}, {**line, "pageBreak": False}]
    assert [len(p) for p in library_facts.pages_of({"band": "A", "sentences": own})] == [1, 3]


def test_a_page_told_to_have_no_picture_is_not_a_gap():
    page = [{"text": "A mango", "words": ["A", "mango."]}]
    assert library_facts.has_picture(page, {"language": "en", "pictures": {"mango": "mango"}})
    assert not library_facts.has_picture(page, {"language": "en", "pictures": {}})
    assert library_facts.has_picture([{**page[0], "picture": None}], {"language": "en", "pictures": {}})
    # The words of a heading never choose a page's picture, as in the reader.
    titled = [{"text": "Mango: We eat.", "words": ["Mango:", "We", "eat."]}]
    assert not library_facts.has_picture(titled, {"language": "en", "pictures": {"mango": "mango"}})


async def test_the_list_says_what_each_book_still_needs(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await _put(client, dev, "ready", _ready())
    await _put(client, dev, "short", copy.deepcopy(MARKET))
    ready, short = await _row(client, dev, "ready"), await _row(client, dev, "short")
    assert ready["stops"] == [] and ready["short"] == {}
    assert ready["lines"] == ready["sentences"] + ready["questions"] == ready["silent"]
    assert "counts" in short["stops"] and short["short"]
    assert ready["words"] >= ready["noMeaning"] > 0

    stats = (await client.get("/library/drafts", headers=dev)).json()["stats"]
    assert stats["read"] == 1 and stats["fix"] == 1 and stats["short"] == 1 and stats["silent"] == 2
    found = (await client.get("/library/drafts?status=read", headers=dev)).json()["books"]
    assert [b["id"] for b in found] == ["ready"]


async def test_the_list_finds_words_inside_the_story(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await _put(client, dev, "one", {**copy.deepcopy(MARKET), "title": "Nothing like it"})
    word = MARKET["sentences"][0]["text"].split()[-1].strip(".")
    assert (await client.get(f"/library/drafts?q={word.upper()}", headers=dev)).json()["total"] == 1
    assert (await client.get("/library/drafts?q=zzzz", headers=dev)).json()["total"] == 0


async def test_a_review_mark_lasts_until_what_was_read_changes(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    saved = await _put(client, dev, "b", _ready())
    before = (await _row(client, dev, "b"))["updatedAt"]
    mark = {"mark": "right", "expectedVersion": saved["draftVersion"]}
    assert (await client.put("/library/drafts/b/review", json=mark, headers=dev)).status_code == 204
    row = await _row(client, dev, "b")
    assert row["review"] == "right" and row["updatedAt"] == before  # a mark is not an edit
    jobs = await _jobs(client, dev)
    assert jobs["review"] == [] and jobs["waiting"]["right"]["count"] == jobs["waiting"]["right"]["ready"] == 1

    # A meaning and a new shelf change nothing that was read.
    noted = _ready(wordNotes={"mango": {"meaning": "A sweet fruit."}}, category="Food")
    saved = await _put(client, dev, "b", noted, expectedVersion=saved["draftVersion"])
    assert (await _row(client, dev, "b"))["review"] == "right"

    changed = copy.deepcopy(noted)
    changed["title"] = "Another title"
    await _put(client, dev, "b", changed, expectedVersion=saved["draftVersion"])
    assert (await _row(client, dev, "b"))["review"] is None
    assert (await _jobs(client, dev))["review"] == [{"band": changed["band"], "count": 1}]
    # A mark for a version nobody is looking at any more is refused.
    assert (await client.put("/library/drafts/b/review", json=mark, headers=dev)).status_code == 409


async def test_marking_a_live_book_does_not_make_it_look_edited(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    saved = await _put(client, dev, "b", _ready())
    assert (await client.post("/library/drafts/b/publish", headers=dev)).status_code == 200
    await client.put("/library/drafts/b/review", json={"mark": "work", "expectedVersion": saved["draftVersion"]}, headers=dev)
    assert (await _row(client, dev, "b"))["changed"] is False


async def test_many_books_are_published_and_each_refusal_is_named(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await _put(client, dev, "good", _ready())
    await _put(client, dev, "bad", copy.deepcopy(MARKET))
    ask = {"do": "publish", "ids": ["good", "bad", "none", "good"]}
    got = (await client.post("/library/studio/bulk", json=ask, headers=dev)).json()["results"]
    assert [(r["id"], r["ok"], r["code"]) for r in got] == [
        ("good", True, None),
        ("bad", False, "not_publishable"),
        ("none", False, "book_not_found"),
    ]
    again = (await client.post("/library/studio/bulk", json={"do": "publish", "ids": ["good"]}, headers=dev)).json()["results"]
    assert again[0]["code"] == "already_live"
    assert (await _row(client, dev, "good"))["status"] == "published"

    off = (await client.post("/library/studio/bulk", json={"do": "unpublish", "ids": ["good", "bad"]}, headers=dev)).json()["results"]
    assert [r["code"] for r in off] == [None, "not_live"]

    shelf = {"do": "shelf", "ids": ["good", "bad"], "category": " Sea  life ", "ages": [7, 8]}
    assert all(r["ok"] for r in (await client.post("/library/studio/bulk", json=shelf, headers=dev)).json()["results"])
    draft = (await client.get("/library/drafts/bad", headers=dev)).json()["draft"]
    assert draft["category"] == "Sea life" and draft["ages"] == [7, 8] and "rev" not in draft
    assert (await client.post("/library/studio/bulk", json={"do": "shelf", "ids": ["good"]}, headers=dev)).status_code == 400


async def test_questions_of_every_book_are_searched_and_counted(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await _put(client, dev, "a", copy.deepcopy(MARKET))
    await _put(client, dev, "empty", {**copy.deepcopy(MARKET), "title": "Empty", "questions": []})
    every = (await client.get("/library/studio/questions", headers=dev)).json()
    assert every["total"] == 1 and every["questions"] == len(MARKET["questions"])
    first = next(q for q in every["books"][0]["questions"] if q["question"]["kind"] == "comprehension")
    assert first["page"] >= 1 and first["from"] in [s["text"] for s in MARKET["sentences"]]

    spell = (await client.get("/library/studio/questions?kind=spell", headers=dev)).json()
    assert {q["question"]["kind"] for q in spell["books"][0]["questions"]} == {"spell"}
    assert spell["questions"] == len(spell["books"][0]["questions"])
    prompt = first["question"]["prompt"]
    found = (await client.get("/library/studio/questions", params={"q": prompt}, headers=dev)).json()
    assert [q["question"]["id"] for q in found["books"][0]["questions"]] == [first["question"]["id"]] and found["questions"] == 1
    # A search is text, never a pattern.
    assert (await client.get("/library/studio/questions", params={"q": ".*"}, headers=dev)).json()["total"] == 0
    # "Books that need some" keeps the book that has none at all.
    assert (await client.get("/library/studio/questions?show=short", headers=dev)).json()["total"] == 2


async def test_a_meaning_is_written_once_for_the_ticked_books(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    notes = {"mango": {"reading": "man go"}}
    await _put(client, dev, "a", _ready(wordNotes=notes))
    await _put(client, dev, "b", _ready(wordNotes=notes, title="B"))
    await _put(client, dev, "c", _ready(wordNotes={"mango": {"meaning": "Its own"}}, title="C"))
    assert (await client.post("/library/drafts/a/publish", headers=dev)).status_code == 200

    async def word(show="all"):
        got = (await client.get(f"/library/studio/words?show={show}&q=mango", headers=dev)).json()
        return next((w for w in got["words"] if w["word"] == "mango"), None)

    need = await word("need")
    assert {b["id"]: b["meaning"] for b in need["books"]} == {"a": None, "b": None, "c": "Its own"}
    assert need["books"][0]["reading"] == "man go"

    body = {"language": "en", "word": "mango", "meaning": " A sweet fruit. ", "bookIds": ["a", "b"]}
    assert all(r["ok"] for r in (await client.post("/library/studio/words", json=body, headers=dev)).json()["results"])
    now = await word()
    assert {b["id"]: b["meaning"] for b in now["books"]} == {"a": "A sweet fruit.", "b": "A sweet fruit.", "c": "Its own"}
    assert now["books"][0]["reading"] == "man go"  # what was not sent is left alone
    assert await word("need") is None and await word("different") is not None

    row = await _row(client, dev, "a")
    assert row["status"] == "published" and row["changed"]  # children see it once it is published
    # "" takes a part away again, which is how the Studio undoes.
    await client.post("/library/studio/words", json={**body, "meaning": "", "bookIds": ["b"]}, headers=dev)
    assert next(b for b in (await word())["books"] if b["id"] == "b")["meaning"] is None


async def test_a_word_of_another_language_is_refused_and_an_opposite_clears_its_old_voice(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await _put(client, dev, "km", copy.deepcopy(MARKET_KM))
    body = {"language": "en", "word": "mango", "meaning": "x", "bookIds": ["km"]}
    got = await client.post("/library/studio/words", json=body, headers=dev)
    assert got.json()["results"][0]["code"] == "other_language"

    from app.repos.library_studio import with_note

    book = {"wordNotes": {"big": {"opposite": "small"}}, "oppositeAudio": {"opposite-1": "a" * 64}}
    assert "oppositeAudio" in with_note(book, "big", {"meaning": "Large."})
    assert "oppositeAudio" not in with_note(book, "big", {"opposite": "little"})
    spoken = with_note(book, "Big", {"audio": "b" * 64})
    assert spoken["wordAudio"] == {"big": "b" * 64} and with_note(spoken, "big", {"audio": ""})["wordAudio"] == {}


async def test_a_creator_works_only_on_their_own_books(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    saved = await _put(client, dev, "b", _ready())
    await db.library_books.update_one({"id": "b"}, {"$set": {"ownerId": "someone-else"}})
    from app.repos import library_studio as repo

    mine = {"ownerId": "me"}
    assert (await repo.jobs(db, mine))["total"] == 0
    assert (await repo.questions(db, mine))["total"] == 0
    assert (await repo.words(db, mine, show="all"))["total"] == 0
    assert saved["id"] == "b"


async def test_a_parent_has_no_door_into_the_studio_jobs(client, db, signup_body):
    parent = (await client.post("/auth/signup", json=signup_body())).json()
    headers = {"Authorization": f"Bearer {parent['accessToken']}"}
    for path in ("jobs", "questions", "words"):
        assert (await client.get(f"/library/studio/{path}", headers=headers)).status_code == 403
    assert (await client.post("/library/studio/bulk", json={"do": "unpublish", "ids": ["a"]}, headers=headers)).status_code == 403


async def test_rows_counted_the_old_way_are_redone_at_start(client, db):
    dev = await _login(client, db, "dev@example.com", platform_role="developer")
    await _put(client, dev, "b", _ready())
    await db.library_books.update_one({"id": "b"}, {"$set": {"summary.v": 1}, "$unset": {"summary.lines": ""}})
    assert await library_repo.backfill_summaries(db) == 1
    assert (await _row(client, dev, "b"))["lines"] > 0
    assert await library_repo.backfill_summaries(db) == 0
