"""The weekly star board never widen the Phase 1/2 privacy boundary."""

from datetime import UTC, datetime, timedelta

from app.models.common import now
from app.services.leaderboard import sanitise_rules, stars_for_event, week_bounds
from app.services.sharing import ANIMALS


def auth(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


async def family_with_child(client, signup_body, email: str, name: str):
    parent = (await client.post("/auth/signup", json=signup_body(email))).json()
    learner = (
        await client.post(
            "/learners", headers=auth(parent), json={"displayName": name}
        )
    ).json()
    child = (
        await client.post(f"/auth/switch/{learner['id']}", headers=auth(parent))
    ).json()
    return parent, learner, child


async def opt_in(client, family, nickname: str):
    parent, learner, _ = family
    response = await client.patch(
        f"/leaderboard/privacy/{learner['id']}",
        headers=auth(parent),
        json={"sharingEnabled": True, "nickname": nickname, "confirmed": True},
    )
    assert response.status_code == 200, response.text


async def opt_in_public(client, family, nickname: str, cheers_from: str | None = None):
    parent, learner, _ = family
    response = await client.patch(
        f"/leaderboard/privacy/{learner['id']}",
        headers=auth(parent),
        json={
            "visibility": "public",
            "nickname": nickname,
            "confirmed": True,
            "publicConfirmed": True,
            **({"cheersFrom": cheers_from} if cheers_from else {}),
        },
    )
    assert response.status_code == 200, response.text


async def connect(client, first, second):
    invite = (
        await client.post(
            f"/leaderboard/buddies/{first[1]['id']}/invites",
            headers=auth(first[0]),
        )
    ).json()
    response = await client.post(
        "/leaderboard/buddies/accept",
        headers=auth(second[0]),
        json={"learnerId": second[1]["id"], "code": invite["code"]},
    )
    assert response.status_code == 201, response.text
    approved = await client.post(
        f"/leaderboard/buddies/{first[1]['id']}/{response.json()['relationshipId']}/approve",
        headers=auth(first[0]),
    )
    assert approved.status_code == 200, approved.text
    return approved.json()


async def completed(db, family, *, day: str, correct: int, total: int, **extra):
    parent, learner, _ = family
    row = {
        "familyId": parent["familyId"],
        "learnerId": learner["id"],
        "eventId": f"e_{learner['id']}_{await db.events.count_documents({})}",
        "type": "lesson_completed",
        "localDay": day,
        "questionsAnswered": total,
        "correctFirstTry": correct,
        "receivedAt": now(),
        **extra,
    }
    await db.events.insert_one(row)


async def test_private_requester_gets_an_empty_board(client, signup_body):
    first = await family_with_child(client, signup_body, "one@example.com", "Mia")
    second = await family_with_child(client, signup_body, "two@example.com", "Sam")
    await connect(client, first, second)
    await opt_in(client, second, "SunnySam")

    response = await client.get(
        f"/leaderboard/{first[1]['id']}", headers=auth(first[0])
    )

    assert response.status_code == 200, response.text
    assert response.json()["sharingEnabled"] is False
    assert response.json()["rows"] == []


async def test_public_requires_separate_confirmation(client, db, signup_body):
    family = await family_with_child(client, signup_body, "one@example.com", "Mia")
    response = await client.patch(
        f"/leaderboard/privacy/{family[1]['id']}",
        headers=auth(family[0]),
        json={"visibility": "public", "nickname": "StarFox", "confirmed": True},
    )
    assert response.status_code == 422
    assert await db.leaderboard_privacy.count_documents({}) == 0


async def test_public_board_is_top_twenty_plus_self(client, db, signup_body):
    family = await family_with_child(client, signup_body, "one@example.com", "Mia")
    await opt_in_public(client, family, "SwiftWhale")
    await db.learners.update_one({"_id": family[1]["id"]}, {"$set": {"birthYear": now().year - 9}})
    start, _ = week_bounds(now(), 0)
    await completed(db, family, day=start.isoformat(), correct=5, total=5)

    for index in range(21):
        family_id = f"f_public_{index:02d}"
        learner_id = f"l_public_{index:02d}"
        # Picked names that sort before the viewer's, all the viewer's age.
        nickname = f"Bouncy{ANIMALS[index]}" if index < 20 else "BraveFox"
        await db.learners.insert_one(
            {
                "_id": learner_id,
                "familyId": family_id,
                "displayName": f"Real {index}",
                "avatarSeed": f"avatar_{index}",
                "birthYear": now().year - 9,
                "createdAt": now(),
                "updatedAt": now(),
            }
        )
        await db.leaderboard_privacy.insert_one(
            {
                "_id": learner_id,
                "familyId": family_id,
                "learnerId": learner_id,
                "sharingEnabled": True,
                "visibility": "public",
                "nickname": nickname,
            }
        )
        await db.events.insert_one(
            {
                "familyId": family_id,
                "learnerId": learner_id,
                "eventId": f"public_{index}",
                "type": "lesson_completed",
                "localDay": start.isoformat(),
                "questionsAnswered": 5,
                "correctFirstTry": 5,
                "receivedAt": now(),
            }
        )

    body = (
        await client.get(
            f"/leaderboard/public/{family[1]['id']}", headers=auth(family[0])
        )
    ).json()
    assert body["scope"] == "public"
    assert body["sharingEnabled"] is True
    assert len(body["rows"]) == 21
    assert [row["rank"] for row in body["rows"]] == [*range(1, 21), 22]
    # 22 on the board, though only 21 rows are sent: "#22 of 22".
    assert body["total"] == 22
    assert body["rows"][-1]["isYou"] is True
    assert body["rows"][-1]["nickname"] == "SwiftWhale"
    assert all(row["nickname"] != "BraveFox" for row in body["rows"])


async def test_buddies_only_opt_in_never_appears_public(client, db, signup_body):
    first = await family_with_child(client, signup_body, "one@example.com", "Mia")
    second = await family_with_child(client, signup_body, "two@example.com", "Sam")
    for family in (first, second):
        await db.learners.update_one({"_id": family[1]["id"]}, {"$set": {"birthYear": now().year - 9}})
    await opt_in(client, first, "BuddyOnly")
    await opt_in_public(client, second, "HappyPanda")

    body = (
        await client.get(
            f"/leaderboard/public/{first[1]['id']}", headers=auth(first[0])
        )
    ).json()
    assert body["sharingEnabled"] is False
    assert [row["nickname"] for row in body["rows"]] == ["HappyPanda"]


async def test_public_board_requires_a_signed_in_learner(client):
    response = await client.get("/leaderboard/public/l_anything")
    assert response.status_code == 401


async def test_board_has_only_self_and_opted_in_accepted_buddies(
    client, db, signup_body
):
    first = await family_with_child(client, signup_body, "one@example.com", "Mia")
    second = await family_with_child(client, signup_body, "two@example.com", "Sam")
    opted_out = await family_with_child(
        client, signup_body, "three@example.com", "Private child"
    )
    non_buddy = await family_with_child(
        client, signup_body, "four@example.com", "Not connected"
    )
    await connect(client, first, second)
    await connect(client, first, opted_out)
    await opt_in(client, first, "StarFox")
    await opt_in(client, second, "SunnySam")
    await opt_in(client, non_buddy, "Outside")

    start, _ = week_bounds(now(), 0)
    await completed(db, first, day=start.isoformat(), correct=5, total=5)
    await completed(db, second, day=start.isoformat(), correct=4, total=5)
    await completed(db, opted_out, day=start.isoformat(), correct=5, total=5)
    await completed(db, non_buddy, day=start.isoformat(), correct=5, total=5)
    body = (
        await client.get(
            f"/leaderboard/{first[1]['id']}", headers=auth(first[0])
        )
    ).json()

    assert body["sharingEnabled"] is True
    assert [(row["nickname"], row["weeklyStars"]) for row in body["rows"]] == [
        ("StarFox", 3),
        ("SunnySam", 2),
    ]
    assert body["rows"][0]["isYou"] is True
    assert body["rows"][1]["isYou"] is False
    serialized = str(body)
    for forbidden in (
        first[1]["id"],
        second[1]["id"],
        first[0]["familyId"],
        "one@example.com",
        "Mia",
    ):
        assert forbidden not in serialized


async def test_scores_ignore_claimed_stars_and_nonqualifying_events(
    client, db, signup_body
):
    family = await family_with_child(client, signup_body, "one@example.com", "Mia")
    await opt_in(client, family, "BlueComet")
    start, _ = week_bounds(now(), 0)
    await completed(
        db,
        family,
        day=start.isoformat(),
        correct=0,
        total=5,
        stars=999,
    )
    await completed(
        db,
        family,
        day=(start - timedelta(days=1)).isoformat(),
        correct=5,
        total=5,
    )
    await db.events.insert_one(
        {
            "familyId": family[0]["familyId"],
            "learnerId": family[1]["id"],
            "eventId": "abandoned",
            "type": "lesson_abandoned",
            "localDay": start.isoformat(),
            "questionsAnswered": 5,
            "correctFirstTry": 5,
            "receivedAt": now(),
        }
    )

    body = (
        await client.get(
            f"/leaderboard/{family[1]['id']}", headers=auth(family[0])
        )
    ).json()
    assert body["rows"][0]["weeklyStars"] == 1


async def test_replayed_sync_event_is_counted_once(client, db, signup_body):
    family = await family_with_child(client, signup_body, "one@example.com", "Mia")
    await opt_in(client, family, "BlueComet")
    start, _ = week_bounds(now(), 0)
    event = {
        "id": "weekly-replay-1",
        "ts": now().isoformat(),
        "type": "lesson_completed",
        "sessionId": "session-1",
        "learnerId": family[1]["id"],
        "skillId": "addition",
        "activityId": "count-tray",
        "lessonId": "lesson-1",
        "conceptKey": "addition.within-10",
        "localDay": start.isoformat(),
        "questionsAnswered": 5,
        "correctFirstTry": 5,
        "stars": 500_000,
    }
    first = await client.post(
        "/sync/push", headers=auth(family[2]), json={"events": [event]}
    )
    replay = await client.post(
        "/sync/push", headers=auth(family[2]), json={"events": [event]}
    )
    assert first.status_code == 200, first.text
    assert first.json()["accepted"] == 1
    assert replay.status_code == 200, replay.text
    assert replay.json()["duplicates"] == 1

    body = (
        await client.get(
            f"/leaderboard/{family[1]['id']}", headers=auth(family[0])
        )
    ).json()
    assert body["rows"][0]["weeklyStars"] == 3
    assert await db.events.count_documents({"eventId": event["id"]}) == 1


async def test_removal_and_revocation_hide_a_buddy_immediately(
    client, signup_body
):
    first = await family_with_child(client, signup_body, "one@example.com", "Mia")
    second = await family_with_child(client, signup_body, "two@example.com", "Sam")
    relationship = await connect(client, first, second)
    await opt_in(client, first, "StarFox")
    await opt_in(client, second, "SunnySam")
    path = f"/leaderboard/{first[1]['id']}"
    assert len((await client.get(path, headers=auth(first[0]))).json()["rows"]) == 2

    await client.patch(
        f"/leaderboard/privacy/{second[1]['id']}",
        headers=auth(second[0]),
        json={"sharingEnabled": False},
    )
    assert len((await client.get(path, headers=auth(first[0]))).json()["rows"]) == 1

    await opt_in(client, second, "SunnySam")
    removed = await client.delete(
        f"/leaderboard/buddies/{first[1]['id']}/{relationship['relationshipId']}",
        headers=auth(first[0]),
    )
    assert removed.status_code == 204
    assert len((await client.get(path, headers=auth(first[0]))).json()["rows"]) == 1


async def test_board_is_family_scoped_and_a_child_can_only_read_self(
    client, signup_body
):
    first = await family_with_child(client, signup_body, "one@example.com", "Mia")
    second = await family_with_child(client, signup_body, "two@example.com", "Sam")

    cross_family = await client.get(
        f"/leaderboard/{first[1]['id']}", headers=auth(second[0])
    )
    child_other = await client.get(
        f"/leaderboard/{second[1]['id']}", headers=auth(first[2])
    )
    child_self = await client.get(
        f"/leaderboard/{first[1]['id']}", headers=auth(first[2])
    )

    assert cross_family.status_code == 404
    assert child_other.status_code == 404
    assert child_self.status_code == 200


def test_week_bounds_use_monday_in_the_requested_offset():
    sunday_utc = datetime(2026, 9, 20, 23, 30, tzinfo=UTC)
    assert week_bounds(sunday_utc, 0) == (
        datetime(2026, 9, 14).date(),
        datetime(2026, 9, 20).date(),
    )
    assert week_bounds(sunday_utc, 60) == (
        datetime(2026, 9, 21).date(),
        datetime(2026, 9, 27).date(),
    )


def test_stars_follow_the_deployment_rule_and_a_claim_can_only_lower_them():
    rules = sanitise_rules({"twoStarAt": 0.8, "threeStarAt": 0.7})
    assert (rules.two_star_at, rules.three_star_at) == (0.8, 0.8), "three stars is never easier than two"

    rules = sanitise_rules(None)

    def stars(correct, total, **extra):
        return stars_for_event({"questionsAnswered": total, "correctFirstTry": correct, **extra}, rules)

    assert [stars(5, 5), stars(3, 5), stars(0, 5), stars(0, 0)] == [3, 2, 1, 0]
    assert stars(9, 5) == 3, "more right answers than questions is still three"
    assert stars(0, 5, stars=3) == 1
    assert stars(1, 1, stars=0) == 0, "a word not found earns nothing"
    assert stars(True, 5) == 0


async def test_a_lesson_counts_once_a_day_at_its_best(client, db, signup_body):
    family = await family_with_child(client, signup_body, "one@example.com", "Mia")
    await opt_in(client, family, "BlueComet")
    start, _ = week_bounds(now(), 0)
    first, second = start.isoformat(), (start + timedelta(days=1)).isoformat()
    adding = {"skillId": "addition", "lessonId": "add-1"}
    await completed(db, family, day=first, correct=0, total=5, **adding)
    await completed(db, family, day=first, correct=5, total=5, **adding)
    await completed(db, family, day=first, correct=5, total=5, **adding)
    await completed(db, family, day=first, correct=3, total=5, skillId="addition", lessonId="add-2")
    await completed(db, family, day=second, correct=5, total=5, **adding)
    await completed(db, family, day=second, correct=5, total=5, skillId="x", lessonId="x", entry="preview")

    row = (await client.get(f"/leaderboard/{family[1]['id']}", headers=auth(family[0]))).json()["rows"][0]
    assert row["weeklyStars"] == 3 + 2 + 3
    # An app version from before the star board reads the old name.
    assert row["weeklyXp"] == row["weeklyStars"]
