"""Events up: idempotent, rolled up, and scoped to the family that sent them."""

from datetime import UTC, datetime, timedelta

import pytest


@pytest.fixture
async def parent(client, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


def event(event_id: str, **overrides) -> dict:
    base = {
        "id": event_id,
        "ts": "2026-08-19T09:00:00.000Z",
        "type": "answer_submitted",
        "sessionId": "s_1",
        "learnerId": "l_mia",
        "seq": 1,
        "skillId": "counting",
        "activityId": "counting-quest",
        "lessonId": "count-in-a-row",
        "conceptKey": "corresponder",
        "localDay": "2026-08-19",
        "correct": True,
        "attempt": 1,
        "responseMs": 2400,
        "supportsUsed": 0,
    }
    base.update(overrides)
    return base


async def test_a_batch_lands_and_rolls_up(client, parent):
    body = {
        "schemaVersion": 1,
        "events": [
            event("e_1"),
            event("e_2", correct=False, errorKind="off_by_one", responseMs=5200),
            event("e_3", type="support_used", support="hint"),
            event("e_4", type="lesson_completed", questionsAnswered=2, correctFirstTry=1),
        ],
    }
    r = await client.post("/sync/push", json=body, headers=parent)
    assert r.status_code == 200, r.text
    assert r.json()["accepted"] == 4
    assert r.json()["duplicates"] == 0

    profile = (await client.get("/sync/profile/l_mia", headers=parent)).json()
    assert profile["eventsStored"] == 4

    totals = profile["concepts"][0]
    assert totals["conceptKey"] == "corresponder"
    assert totals["questionsAnswered"] == 2
    assert totals["correctFirstTry"] == 1
    assert totals["supportsUsed"] == 1
    assert totals["lessonsCompleted"] == 1
    assert totals["errors"] == {"off_by_one": 1}
    assert totals["practisedOn"] == ["2026-08-19"]
    assert totals["skillIds"] == ["counting"]


async def test_replaying_a_batch_changes_nothing(client, parent):
    """The acceptance test for the whole design: a retry must not inflate totals."""
    body = {"schemaVersion": 1, "events": [event("e_1"), event("e_2")]}

    first = await client.post("/sync/push", json=body, headers=parent)
    assert first.json()["accepted"] == 2

    second = await client.post("/sync/push", json=body, headers=parent)
    assert second.json()["accepted"] == 0
    assert second.json()["duplicates"] == 2

    profile = (await client.get("/sync/profile/l_mia", headers=parent)).json()
    assert profile["eventsStored"] == 2
    assert profile["concepts"][0]["questionsAnswered"] == 2


async def test_a_partly_seen_batch_only_counts_the_new_half(client, parent):
    await client.post("/sync/push", json={"events": [event("e_1")]}, headers=parent)
    r = await client.post(
        "/sync/push", json={"events": [event("e_1"), event("e_2")]}, headers=parent
    )
    assert r.json()["accepted"] == 1
    assert r.json()["duplicates"] == 1

    profile = (await client.get("/sync/profile/l_mia", headers=parent)).json()
    assert profile["concepts"][0]["questionsAnswered"] == 2


async def test_out_of_order_arrival_does_not_move_last_seen_backwards(client, parent):
    await client.post(
        "/sync/push",
        json={"events": [event("e_late", ts="2026-08-19T12:00:00.000Z")]},
        headers=parent,
    )
    await client.post(
        "/sync/push",
        json={"events": [event("e_early", ts="2026-08-19T08:00:00.000Z")]},
        headers=parent,
    )
    profile = (await client.get("/sync/profile/l_mia", headers=parent)).json()
    assert profile["concepts"][0]["lastSeenTs"] == "2026-08-19T12:00:00.000Z"


async def test_unknown_fields_ride_along_instead_of_being_refused(client, parent):
    """An older server must never lock out a newer tablet."""
    r = await client.post(
        "/sync/push",
        json={"events": [event("e_new", somethingAddedLater={"nested": True})]},
        headers=parent,
    )
    assert r.status_code == 200
    assert r.json()["accepted"] == 1


async def test_one_family_cannot_read_another_learner(client, signup_body):
    a = (await client.post("/auth/signup", json=signup_body("a@example.com"))).json()
    b = (await client.post("/auth/signup", json=signup_body("b@example.com"))).json()

    await client.post(
        "/sync/push",
        json={"events": [event("e_1")]},
        headers={"Authorization": f"Bearer {a['accessToken']}"},
    )

    seen_by_b = await client.get(
        "/sync/profile/l_mia", headers={"Authorization": f"Bearer {b['accessToken']}"}
    )
    assert seen_by_b.status_code == 200
    assert seen_by_b.json()["eventsStored"] == 0
    assert seen_by_b.json()["concepts"] == []


async def test_staff_cannot_push_into_a_family(client, db):
    from app.repos import users
    from app.security import passwords

    await users.create(db, "admin@example.com", passwords.hash_password("123456"),
                       platform_role="admin")
    tokens = (
        await client.post("/auth/login", json={"email": "admin@example.com", "password": "123456"})
    ).json()

    r = await client.post(
        "/sync/push",
        json={"events": [event("e_1")]},
        headers={"Authorization": f"Bearer {tokens['accessToken']}"},
    )
    assert r.status_code == 403


async def test_retries_do_not_count_as_new_questions(client, parent):
    """The client folds first attempts only; the server must agree exactly."""
    body = {
        "events": [
            event("e_try1", correct=False, attempt=1, errorKind="off_by_one", responseMs=3000),
            event("e_try2", correct=True, attempt=2, responseMs=1500),
        ]
    }
    await client.post("/sync/push", json=body, headers=parent)

    totals = (await client.get("/sync/profile/l_mia", headers=parent)).json()["concepts"][0]
    assert totals["questionsAnswered"] == 1, "a retry is not a second question"
    assert totals["correctFirstTry"] == 0, "right on the second go is not first-try"
    assert totals["totalResponseMs"] == 3000, "only the first attempt's time counts"
    assert totals["errors"] == {"off_by_one": 1}


async def test_a_correct_answer_after_a_hint_is_not_first_try(client, parent):
    await client.post(
        "/sync/push",
        json={"events": [event("e_1", correct=True, attempt=1, supportsUsed=1)]},
        headers=parent,
    )
    totals = (await client.get("/sync/profile/l_mia", headers=parent)).json()["concepts"][0]
    assert totals["questionsAnswered"] == 1
    assert totals["correctFirstTry"] == 0


async def test_a_koda_conversation_lands_with_the_words_the_child_used(client, parent, db):
    """A conversation reaches Mongo, fields and all.

    The event carries things no other event does — the child's own questions,
    which character answered, how many turns — and none of them are in
    `KNOWN_FIELDS`, so they travel as extras. That is the fragile part: a type
    the server does not know is rejected outright, and an extra the repo drops
    is lost silently. Both are asserted here rather than assumed.
    """
    # The shape the client really sends: no skillId, because a conversation on
    # the home page belongs to no skill. The first version of this test reused
    # the lesson fixture, which always supplies one — so it passed while the
    # real client got 422 "skillId: Field required" on every push.
    body = {
        "schemaVersion": 1,
        "events": [
            event(
                "kc_1",
                type="koda_conversation",
                skillId=None,
                activityId=None,
                lessonId=None,
                mode="voice",
                personaId="puck",
                turns=3,
                durationMs=94000,
                asked=["why is it thirteen not threeteen", "is 14 more than 20"],
                afterWrongAnswer=True,
            )
        ],
    }
    r = await client.post("/sync/push", json=body, headers=parent)
    assert r.status_code == 200, r.text
    assert r.json()["accepted"] == 1

    stored = await db.events.find_one({"eventId": "kc_1"})
    assert stored is not None, "the conversation never reached the database"
    assert stored["type"] == "koda_conversation"
    # The parts a recommendation is actually made from.
    assert stored["asked"] == ["why is it thirteen not threeteen", "is 14 more than 20"]
    assert stored["personaId"] == "puck"
    assert stored["mode"] == "voice"
    assert stored["turns"] == 3
    assert stored["afterWrongAnswer"] is True


async def test_an_unknown_event_type_is_still_refused(client, parent):
    """Adding one type must not turn the allowlist into a free-for-all."""
    body = {"schemaVersion": 1, "events": [event("x_1", type="koda_daydream")]}

    r = await client.post("/sync/push", json=body, headers=parent)

    assert r.status_code == 422, r.text


async def test_a_conversation_with_no_concept_is_kept_but_rolls_up_into_nothing(client, parent, db):
    """A conversation on the home page belongs to no concept.

    It is still a record worth keeping — it is what the child asked — but it is
    not evidence about any one concept, and folding it into a bucket it does not
    belong to would move a child's mastery on the strength of a question.
    """
    body = {
        "schemaVersion": 1,
        "events": [
            event(
                "kc_loose",
                type="koda_conversation",
                skillId=None,
                activityId=None,
                lessonId=None,
                conceptKey=None,
                mode="chat",
                turns=1,
                asked=["what is a number"],
            )
        ],
    }
    r = await client.post("/sync/push", json=body, headers=parent)
    assert r.status_code == 200, r.text
    assert r.json()["accepted"] == 1

    # Kept...
    assert await db.events.find_one({"eventId": "kc_loose"}) is not None
    # ...and rolled up into no concept at all.
    profile = (await client.get("/sync/profile/l_mia", headers=parent)).json()
    assert all(c.get("conceptKey") for c in profile["concepts"])


async def test_a_learner_s_conversations_can_be_read_back(client, parent):
    """The point of storing these is reading them later.

    The device keeps a capped ring, so the long view — "she has asked about teen
    numbers on four different days" — only exists on the server. A recommendation
    that cannot fetch it cannot be made.
    """
    await client.post(
        "/sync/push",
        json={
            "schemaVersion": 1,
            "events": [
                event(
                    "kc_a", type="koda_conversation", skillId=None, lessonId=None,
                    ts="2026-08-19T09:00:00.000Z", mode="chat", personaId="aoede",
                    turns=2, asked=["why is it thirteen not threeteen"],
                ),
                event(
                    "kc_b", type="koda_conversation", skillId=None, lessonId=None,
                    ts="2026-08-20T09:00:00.000Z", mode="voice", personaId="puck",
                    turns=1, asked=["is 14 more than 20"],
                ),
            ],
        },
        headers=parent,
    )

    r = await client.get("/sync/conversations/l_mia", headers=parent)
    assert r.status_code == 200, r.text
    rows = r.json()["conversations"]

    assert len(rows) == 2
    # Newest first, so a recommender reads the most recent thinking first.
    assert rows[0]["asked"] == ["is 14 more than 20"]
    assert rows[0]["personaId"] == "puck"
    assert rows[1]["asked"] == ["why is it thirteen not threeteen"]
    # Never leaks the tenancy key back out.
    assert "familyId" not in rows[0]


async def test_conversations_are_scoped_to_the_family_that_had_them(client, parent, signup_body):
    """A child's questions are the last thing that may cross a family boundary."""
    await client.post(
        "/sync/push",
        json={
            "schemaVersion": 1,
            "events": [
                event("kc_mine", type="koda_conversation", skillId=None, lessonId=None,
                      mode="chat", turns=1, asked=["a private question"])
            ],
        },
        headers=parent,
    )

    other = (await client.post("/auth/signup", json=signup_body(email="other@example.com"))).json()
    other_auth = {"Authorization": f"Bearer {other['accessToken']}"}

    r = await client.get("/sync/conversations/l_mia", headers=other_auth)

    assert r.status_code == 200
    assert r.json()["conversations"] == []


def baseline(rev: int = 0, **totals) -> dict:
    """One device's account of work it could not send, as a document."""
    body = {
        "conceptKey": "corresponder",
        "skillIds": ["counting"],
        "questionsAnswered": 0,
        "correctFirstTry": 0,
        "supportsUsed": 0,
        "lessonsCompleted": 0,
        "lessonsAbandoned": 0,
        "totalResponseMs": 0,
        "errors": {},
        "practisedOn": ["2026-07-01"],
        "lastSeenTs": "2026-07-01T09:00:00.000Z",
    }
    body.update(totals)
    return {
        "opId": f"op_{rev}",
        "kind": "conceptBaseline",
        "key": "l_mia:device-1",
        "learnerId": "l_mia",
        "baseRev": rev,
        "body": {"concepts": {"corresponder": body}},
    }


async def test_a_baseline_counts_towards_the_learner_s_totals(client, parent):
    """A tablet three weeks offline drops events; what they proved still counts.

    The outbox has a ceiling, so a long spell away sends the oldest events over
    the side. The device folds them into a running total first and sends that
    instead — this is the half of the bargain the server keeps.
    """
    r = await client.post(
        "/sync/push",
        json={"mutations": [baseline(questionsAnswered=40, correctFirstTry=34, lessonsCompleted=5)]},
        headers=parent,
    )
    assert r.status_code == 200, r.text
    assert r.json()["conflicts"] == []

    profile = (await client.get("/sync/profile/l_mia", headers=parent)).json()
    totals = profile["concepts"][0]
    assert totals["questionsAnswered"] == 40
    assert totals["correctFirstTry"] == 34
    assert totals["lessonsCompleted"] == 5
    assert totals["practisedOn"] == ["2026-07-01"]
    # No events were stored: a baseline is evidence about work, not the work.
    assert profile["eventsStored"] == 0


async def test_resending_a_baseline_changes_nothing(client, parent):
    """The same acceptance test the events half has, for the same reason."""
    body = baseline(questionsAnswered=40)

    await client.post("/sync/push", json={"mutations": [body]}, headers=parent)
    again = await client.post("/sync/push", json={"mutations": [body]}, headers=parent)
    # The revision has moved on, so an unchanged re-send comes back as a
    # conflict rather than a second helping — either way the totals hold.
    assert again.status_code == 200

    profile = (await client.get("/sync/profile/l_mia", headers=parent)).json()
    assert profile["concepts"][0]["questionsAnswered"] == 40


async def test_a_growing_baseline_adds_only_the_difference(client, parent):
    """The body is cumulative, so what it adds is what is new in it."""
    await client.post(
        "/sync/push", json={"mutations": [baseline(questionsAnswered=40)]}, headers=parent
    )
    await client.post(
        "/sync/push", json={"mutations": [baseline(rev=1, questionsAnswered=65)]}, headers=parent
    )

    profile = (await client.get("/sync/profile/l_mia", headers=parent)).json()
    assert profile["concepts"][0]["questionsAnswered"] == 65


async def test_a_baseline_and_the_events_it_does_not_cover_add_up(client, parent):
    """Absorbed or acknowledged, never both — so the two halves simply sum."""
    await client.post("/sync/push", json={"events": [event("e_1"), event("e_2")]}, headers=parent)
    await client.post(
        "/sync/push", json={"mutations": [baseline(questionsAnswered=40)]}, headers=parent
    )

    profile = (await client.get("/sync/profile/l_mia", headers=parent)).json()
    assert profile["concepts"][0]["questionsAnswered"] == 42


def reading_event(event_id: str, **fields) -> dict:
    """The shape `ReadingRecorder` sends: the book's context, no answer fields."""
    e = event(event_id, **{"skillId": "koda-library", "activityId": "reading", "lessonId": "starter-market@1",
                           "conceptKey": "read-and-answer", "entry": "picker", "readId": "r_1", **fields})
    for answer_field in ("correct", "attempt", "responseMs", "supportsUsed"):
        if answer_field not in fields:
            e.pop(answer_field)
    return e


async def test_a_book_read_lands_page_by_page_and_counts_as_a_day_practised(client, parent, db):
    """Reading is traced like a lesson: the four types are accepted, the page
    details survive as extras, and the rollup takes the day but no totals."""
    body = {
        "schemaVersion": 1,
        "events": [
            reading_event("rd_1", type="reading_started", pageCount=4),
            reading_event("rd_2", type="page_read", page=1, pageCount=4, dwellMs=12000, readAloud=1, wordsTapped=["mango"]),
            reading_event("rd_3", type="page_read", page=2, pageCount=4, dwellMs=3000, readAloud=0, wordsTapped=[]),
            reading_event("rd_4", type="reading_finished", pageCount=4, pagesSeen=2, durationMs=15000, readAloudPages=1, wordsTapped=1),
            reading_event("rd_5", type="reading_abandoned", readId="r_2", pageCount=4, furthestPage=1, pagesSeen=1, durationMs=4000),
        ],
    }
    r = await client.post("/sync/push", json=body, headers=parent)
    assert r.status_code == 200, r.text
    assert r.json()["accepted"] == 5

    page = await db.events.find_one({"eventId": "rd_2"})
    assert page["type"] == "page_read"
    assert page["readId"] == "r_1"
    assert (page["page"], page["dwellMs"], page["readAloud"], page["wordsTapped"]) == (1, 12000, 1, ["mango"])
    finished = await db.events.find_one({"eventId": "rd_4"})
    assert (finished["pagesSeen"], finished["readAloudPages"]) == (2, 1)

    totals = (await client.get("/sync/profile/l_mia", headers=parent)).json()["concepts"][0]
    assert totals["conceptKey"] == "read-and-answer"
    assert totals["practisedOn"] == ["2026-08-19"]
    assert totals["questionsAnswered"] == 0
    assert totals.get("lessonsCompleted", 0) == 0


async def test_reading_report_separates_page_activity_and_first_try_quiz_scores(client, parent, db):
    today = datetime.now(UTC) - timedelta(minutes=1)
    yesterday = (today - timedelta(days=1)).date().isoformat()
    await db.library_revisions.insert_many([
        {"bookId": "starter-market", "rev": 1, "passage": {"title": "A Trip to the Market"}},
        {"bookId": "starter-market", "rev": 2, "passage": {"title": "The Morning Market"}},
        {"bookId": "starter-market", "rev": 3, "passage": {"title": "Market Day"}},
        {"bookId": "garden", "rev": 1, "passage": {"title": "The Garden"}},
    ])

    def recent(event_id, kind, seq, days_ago=0, **fields):
        at = today - timedelta(days=days_ago)
        return reading_event(event_id, type=kind, seq=seq, ts=at.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
                             localDay=at.date().isoformat(), **fields)

    def quiz(event_id, kind, seq, **fields):
        return recent(event_id, kind, seq, activityId="passage", **fields)

    body = {"events": [
        recent("rd_cover", "reading_started", 1, days_ago=2),
        recent("rd_page", "page_read", 2, days_ago=1, page=1),
        recent("rd_finish", "reading_finished", 3, days_ago=1),
        recent("rd_repeat", "reading_finished", 4, lessonId="starter-market@2", readId="r_2"),
        recent("rd_old", "reading_finished", 5, days_ago=31, lessonId="older-book@1"),
        recent("rd_other_learner", "reading_finished", 6, learnerId="l_other", lessonId="other-book@1"),
        recent("rd_preview", "page_read", 7, entry="preview", days_ago=3),
        quiz("qz_start", "lesson_started", 8),
        quiz("qz_understand", "question_presented", 9, questionId="q1", taskKind="comprehension_choice"),
        quiz("qz_right", "answer_submitted", 10, questionId="q1", attempt=1, correct=True, supportsUsed=0),
        quiz("qz_spell", "question_presented", 11, questionId="q2", taskKind="spell_word_in_sentence"),
        quiz("qz_helped", "answer_submitted", 12, questionId="q2", attempt=1, correct=True, supportsUsed=1),
        quiz("qz_words", "question_presented", 13, questionId="q3", taskKind="vocab_match"),
        quiz("qz_wrong", "answer_submitted", 14, questionId="q3", attempt=1, correct=False, supportsUsed=0),
        quiz("qz_retry", "answer_submitted", 15, questionId="q3", attempt=2, correct=True, supportsUsed=0),
        quiz("qz_preview", "lesson_started", 16, entry="preview"),
        quiz("qz_preview_question", "question_presented", 17, questionId="q4", taskKind="match_pairs"),
        quiz("qz_preview_answer", "answer_submitted", 18, questionId="q4", attempt=1, correct=True, supportsUsed=0),
        recent("rd_garden", "page_read", 19, days_ago=1, lessonId="garden@1", page=1),
        quiz("qz_start_second", "lesson_started", 20),
        quiz("qz_story_help", "question_presented", 21, questionId="q5", taskKind="comprehension_choice"),
        quiz("qz_story_help_answer", "answer_submitted", 22, questionId="q5", attempt=1, correct=True, supportsUsed=1),
        quiz("qz_story_miss", "question_presented", 23, questionId="q6", taskKind="comprehension_choice"),
        quiz("qz_story_miss_answer", "answer_submitted", 24, questionId="q6", attempt=1, correct=False, supportsUsed=0),
        quiz("qz_story_retry", "answer_submitted", 25, questionId="q6", attempt=2, correct=True, supportsUsed=0),
    ]}
    for _ in range(2):
        response = await client.post("/sync/push", json=body, headers=parent)
        assert response.status_code == 200, response.text

    response = await client.get("/sync/profile/l_mia", headers=parent)
    assert response.status_code == 200, response.text
    assert response.json()["reading"] == {
        "days": 30, "readingDays": 2, "booksFinished": 1, "pageVisits": 2,
        "readingDates": [yesterday, today.date().isoformat()],
        "quiz": {
            "comprehension": {"answered": 3, "correctFirstTry": 1},
            "spelling": {"answered": 1, "correctFirstTry": 0},
            "vocabulary": {"answered": 1, "correctFirstTry": 0},
        },
        "books": [
            {
                "bookId": "starter-market", "title": "The Morning Market", "lastReadDay": today.date().isoformat(), "finished": True,
                "comprehension": {"answered": 3, "correctFirstTry": 1, "correctWithHelp": 1, "incorrectFirstTry": 1},
            },
            {"bookId": "garden", "title": "The Garden", "lastReadDay": yesterday, "finished": False, "comprehension": None},
        ],
    }


def trace_event(event_id: str, **fields) -> dict:
    """What `src/trace/learning.ts` sends: Koda Trace through the ordinary lesson events."""
    return event(event_id, skillId="koda-trace", activityId="writing", lessonId="ka", conceptKey="trace-write-khmer", **fields)


async def test_writing_lands_as_lessons_and_counts_towards_its_concept(client, parent, db):
    body = {
        "events": [
            trace_event("t_1", type="lesson_started", entry="picker", ageBand=[6, 8]),
            trace_event("t_2", correct=False, given="direction", errorKind="unknown", taskKind="trace_guided"),
            trace_event("t_3", type="support_used", support="walkthrough"),
            trace_event("t_4", attempt=1, correct=True, given="91"),
            trace_event("t_5", type="lesson_completed", questionsAnswered=2, correctFirstTry=1, stars=3, xpEarned=40, milestone="canDo"),
        ]
    }
    r = await client.post("/sync/push", json=body, headers=parent)
    assert r.status_code == 200, r.text
    assert r.json()["accepted"] == 5

    totals = (await client.get("/sync/profile/l_mia", headers=parent)).json()["concepts"][0]
    assert totals["conceptKey"] == "trace-write-khmer"
    assert totals["skillIds"] == ["koda-trace"]
    assert totals["lessonsCompleted"] == 1
    assert totals["supportsUsed"] == 1
    assert totals["practisedOn"] == ["2026-08-19"]

    # The milestone rides along for the parent summary to read.
    stored = await db.events.find_one({"eventId": "t_5"})
    assert stored["milestone"] == "canDo"


async def test_the_journal_returns_a_learner_s_reading_and_rounds_with_book_titles(client, parent, db, signup_body):
    today = datetime.now(UTC) - timedelta(minutes=1)
    await db.library_revisions.insert_many([
        {"bookId": "starter-market", "rev": 1, "passage": {"title": "A Trip to the Market"}},
        {"bookId": "starter-market", "rev": 2, "passage": {"title": "The Morning Market"}},
    ])

    def at(days_ago: int) -> dict:
        when = today - timedelta(days=days_ago)
        return {"ts": when.isoformat(timespec="milliseconds").replace("+00:00", "Z"), "localDay": when.date().isoformat()}

    body = {"events": [
        reading_event("j_page", type="page_read", seq=1, page=1, pageCount=4, dwellMs=30000, readAloud=0, wordsTapped=[], **at(1)),
        reading_event("j_done", type="reading_finished", seq=2, lessonId="starter-market@2", pageCount=4, pagesSeen=4,
                      durationMs=90000, readAloudPages=0, wordsTapped=0, **at(0)),
        event("j_round", type="lesson_completed", seq=3, questionsAnswered=10, correctFirstTry=8, firstTryAccuracy=0.8,
              medianResponseMs=2000, supportsUsed=1, durationMs=240000, **at(0)),
        event("j_answer", seq=4, **at(0)),
        event("j_preview", type="lesson_completed", seq=5, entry="preview", questionsAnswered=5, correctFirstTry=5,
              firstTryAccuracy=1, medianResponseMs=1000, supportsUsed=0, durationMs=60000, **at(0)),
        event("j_old", type="lesson_completed", seq=6, questionsAnswered=5, correctFirstTry=5, firstTryAccuracy=1,
              medianResponseMs=1000, supportsUsed=0, durationMs=60000, **at(20)),
        event("j_sibling", type="lesson_completed", seq=7, learnerId="l_sam", questionsAnswered=5, correctFirstTry=5,
              firstTryAccuracy=1, medianResponseMs=1000, supportsUsed=0, durationMs=60000, **at(0)),
    ]}
    response = await client.post("/sync/push", json=body, headers=parent)
    assert response.status_code == 200, response.text

    response = await client.get("/sync/journal/l_mia", params={"days": 7}, headers=parent)
    assert response.status_code == 200, response.text
    journal = response.json()
    assert journal["days"] == 7
    assert [row["id"] for row in journal["events"]] == ["j_page", "j_done", "j_round"]
    assert journal["events"][2]["questionsAnswered"] == 10
    assert journal["titles"] == {"starter-market@1": "A Trip to the Market", "starter-market@2": "The Morning Market"}

    other = (await client.post("/auth/signup", json=signup_body("other@example.com"))).json()
    response = await client.get("/sync/journal/l_mia", headers={"Authorization": f"Bearer {other['accessToken']}"})
    assert response.status_code == 200
    assert response.json()["events"] == []


async def test_khmer_path_rounds_count_as_writing(db):
    """Learning the Khmer letters sits with tracing under Write, not under Think."""
    from app.repos import events as events_repo

    base = {"familyId": "f_1", "learnerId": "l_mia", "type": "lesson_completed", "localDay": "2026-12-01"}
    await db.events.insert_many(
        [
            {**base, "eventId": "k1", "skillId": "koda-khmer-path"},
            {**base, "eventId": "k2", "skillId": "koda-trace"},
            {**base, "eventId": "k3", "skillId": "counting"},
            {**base, "eventId": "k4", "skillId": "koda-library"},
        ]
    )
    mix = await events_repo.rounds_by_category(db, "f_1", "l_mia", ["2026-12-01"])
    assert mix == {"think": 1, "read": 1, "write": 2}


async def test_a_language_course_counts_under_write(db):
    """Any language course's rounds sit with the Khmer Path's under Write."""
    from app.repos import events as events_repo

    base = {"familyId": "f_1", "learnerId": "l_mia", "type": "lesson_completed", "localDay": "2026-12-01"}
    await db.events.insert_many([{**base, "eventId": "e1", "skillId": "koda-path-en"}, {**base, "eventId": "e2", "skillId": "counting"}])
    mix = await events_repo.rounds_by_category(db, "f_1", "l_mia", ["2026-12-01"])
    assert mix == {"think": 1, "read": 0, "write": 1}


async def test_counting_help_in_parent_report_is_scoped_and_aggregated(client, parent, signup_body):
    today = datetime.now(UTC) - timedelta(minutes=2)
    yesterday = today - timedelta(days=1)
    aid = {"method": "demonstration", "version": 2, "strategyId": "rows", "language": "en"}

    def example(seq, question, when=yesterday, **fields):
        return event(
            f"teach_{seq}", seq=seq, questionId=question, taskKind="count_row",
            localDay=when.date().isoformat(), ts=when.isoformat(timespec="milliseconds").replace("+00:00", "Z"), **fields,
        )

    body = {"events": [
        example(1, "a", type="support_used", teaching=aid),
        example(2, "a", supportsUsed=1, attempt=2),
        example(3, "b", correct=False, entry="preview"),
        example(4, "c", correct=False, group=True),
        example(5, "d", correct=False, practice=True),
        example(6, "e", correct=False, learnerId="l_sam"),
        example(7, "f"),
        example(8, "g", today, correct=False),
        example(9, "h", today),
    ]}
    for _ in range(2):
        pushed = await client.post("/sync/push", json=body, headers=parent)
        assert pushed.status_code == 200, pushed.text
    url = "/sync/journal/l_mia"
    assert "teaching" not in (await client.get(url, headers=parent)).json()
    result = (await client.get(url, params={"teaching": True}, headers=parent)).json()
    assert result["events"] == []
    assert result["teaching"] == [{
        "day": yesterday.date().isoformat(), "skillId": "counting",
        "shown": 1, "helpedCorrect": 1, "checks": 1, "independent": 1, "reviews": 1, "retained": 0,
    }]
    other = (await client.post("/auth/signup", json=signup_body("different@example.com"))).json()
    response = await client.get(url, params={"teaching": True}, headers={"Authorization": f"Bearer {other['accessToken']}"})
    assert response.json()["teaching"] == []
