"""Documents both ways: revisions, conflicts, tombstones, and the progress merge."""

from datetime import timedelta

import pytest

from app.models.common import now
from app.plan_defaults import DEFAULT_PLANS
from app.repos import plans as plans_repo
from app.repos import subscriptions as subs_repo


async def _room_for_siblings(db, family_id: str) -> None:
    """Lift the free plan's one-child limit.

    A test about two children has to buy the second one first: the limit is
    enforced where a family grows, which is exactly `POST /learners`.
    """
    for plan in DEFAULT_PLANS:
        await plans_repo.seed_default(db, plan)
    await subs_repo.set_plan(
        db,
        family_id,
        plan_id="family",
        status="active",
        current_period_end=now() + timedelta(days=30),
        actor_id="test",
    )


@pytest.fixture
async def parent(client, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


@pytest.fixture
async def second_device(client, signup_body):
    """The same family on another device — a phone beside the tablet."""
    await client.post("/auth/signup", json=signup_body())
    tokens = (
        await client.post(
            "/auth/login", json={"email": "parent@example.com", "password": "correct horse battery"}
        )
    ).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


def mutation(op_id: str, **overrides) -> dict:
    base = {
        "opId": op_id,
        "kind": "skill",
        "key": "counting",
        "body": {"isEnabled": True, "thumbnail": "counting-quest"},
        "baseRev": 0,
    }
    base.update(overrides)
    return base


def refused(response) -> dict:
    """A push whose one record was refused: the push itself went through, that record did not."""
    assert response.status_code == 200, response.text
    out = response.json()
    assert out["accepted"] == 0, out
    assert len(out["rejected"]) == 1, out
    return out["rejected"][0]


async def test_a_setting_reaches_the_other_device(client, parent, second_device):
    r = await client.post("/sync/push", json={"mutations": [mutation("op_1")]}, headers=parent)
    assert r.status_code == 200, r.text
    assert r.json()["accepted"] == 1
    assert r.json()["conflicts"] == []

    changes = (await client.get("/sync/changes?since=0", headers=second_device)).json()
    assert len(changes["docs"]) == 1
    doc = changes["docs"][0]
    assert doc["kind"] == "skill"
    assert doc["key"] == "counting"
    assert doc["body"]["thumbnail"] == "counting-quest"
    assert doc["rev"] == 1


async def test_an_edit_against_a_stale_revision_loses_and_is_told_so(client, parent):
    await client.post("/sync/push", json={"mutations": [mutation("op_1")]}, headers=parent)
    await client.post(
        "/sync/push",
        json={"mutations": [mutation("op_2", body={"thumbnail": "apple"}, baseRev=1)]},
        headers=parent,
    )

    # A device that still thinks the document is at rev 1.
    stale = await client.post(
        "/sync/push",
        json={"mutations": [mutation("op_3", body={"thumbnail": "grape"}, baseRev=1)]},
        headers=parent,
    )
    body = stale.json()
    assert body["accepted"] == 0
    assert len(body["conflicts"]) == 1
    assert body["conflicts"][0]["opId"] == "op_3"
    assert body["conflicts"][0]["doc"]["body"]["thumbnail"] == "apple", "the server's copy wins"


async def test_progress_merges_instead_of_clobbering(client, parent):
    """Two devices for one child must never take work off each other."""
    await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation("op_1", kind="progress", key="l_mia", body={"problemsSolved": 300, "dailyGoal": 5})
            ]
        },
        headers=parent,
    )

    # A tablet that was offline all day, still holding this morning's numbers.
    stale = await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation(
                    "op_2",
                    kind="progress",
                    key="l_mia",
                    body={"problemsSolved": 120, "dailyGoal": 8},
                    baseRev=0,
                )
            ]
        },
        headers=parent,
    )
    assert stale.json()["conflicts"] == [], "progress merges rather than conflicting"

    changes = (await client.get("/sync/changes?since=0", headers=parent)).json()
    body = changes["docs"][0]["body"]
    assert body["problemsSolved"] == 300, "the larger count survives"
    assert body["dailyGoal"] == 8, "a setting that is not a counter takes the later write"


async def test_a_stale_device_cannot_roll_the_streak_back(client, parent):
    """The later write is not the later day, and the streak follows the day."""
    await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation(
                    "op_1",
                    kind="progress",
                    key="l_mia",
                    body={
                        "streakDays": 9,
                        "lastStreakDay": "2026-09-12",
                        "longestStreak": 9,
                        "dailySolved": 3,
                        "lastPracticeDay": "2026-09-12",
                    },
                )
            ]
        },
        headers=parent,
    )

    # The tablet that has been shut in a drawer since Tuesday, waking up.
    await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation(
                    "op_2",
                    kind="progress",
                    key="l_mia",
                    body={
                        "streakDays": 5,
                        "lastStreakDay": "2026-09-08",
                        "longestStreak": 5,
                        "dailySolved": 1,
                        "lastPracticeDay": "2026-09-08",
                    },
                    baseRev=0,
                )
            ]
        },
        headers=parent,
    )

    changes = (await client.get("/sync/changes?since=0", headers=parent)).json()
    body = changes["docs"][0]["body"]
    assert body["streakDays"] == 9, "an older day's figure does not win on arrival order"
    assert body["lastStreakDay"] == "2026-09-12"
    assert body["longestStreak"] == 9, "a best-ever run is never taken away"
    assert body["dailySolved"] == 3
    assert body["lastPracticeDay"] == "2026-09-12"


async def test_a_streak_that_has_moved_on_takes_the_newer_day(client, parent):
    """The rule is the day, not the size: a restarted run must still land."""
    await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation(
                    "op_1",
                    kind="progress",
                    key="l_mia",
                    body={"streakDays": 9, "lastStreakDay": "2026-09-01", "longestStreak": 9},
                )
            ]
        },
        headers=parent,
    )
    await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation(
                    "op_2",
                    kind="progress",
                    key="l_mia",
                    body={"streakDays": 1, "lastStreakDay": "2026-09-12", "longestStreak": 9},
                    baseRev=0,
                )
            ]
        },
        headers=parent,
    )

    changes = (await client.get("/sync/changes?since=0", headers=parent)).json()
    body = changes["docs"][0]["body"]
    assert body["streakDays"] == 1, "a lapsed run that restarted is the truth, not a rollback"
    assert body["lastStreakDay"] == "2026-09-12"
    assert body["longestStreak"] == 9, "and the best-ever run is still nine"


async def test_two_devices_on_the_same_day_keep_the_fuller_count(client, parent):
    await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation(
                    "op_1",
                    kind="progress",
                    key="l_mia",
                    body={"dailySolved": 4, "lastPracticeDay": "2026-09-12"},
                )
            ]
        },
        headers=parent,
    )
    await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation(
                    "op_2",
                    kind="progress",
                    key="l_mia",
                    body={"dailySolved": 2, "lastPracticeDay": "2026-09-12"},
                    baseRev=0,
                )
            ]
        },
        headers=parent,
    )

    changes = (await client.get("/sync/changes?since=0", headers=parent)).json()
    assert changes["docs"][0]["body"]["dailySolved"] == 4


async def test_a_delete_travels_as_a_tombstone(client, parent, second_device):
    await client.post("/sync/push", json={"mutations": [mutation("op_1")]}, headers=parent)
    await client.post(
        "/sync/push",
        json={"mutations": [mutation("op_2", baseRev=1, deleted=True)]},
        headers=parent,
    )

    changes = (await client.get("/sync/changes?since=0", headers=second_device)).json()
    assert changes["docs"][0]["deleted"] is True
    assert changes["docs"][0]["body"] == {}


async def test_a_cursor_only_returns_what_is_new(client, parent):
    first = await client.post("/sync/push", json={"mutations": [mutation("op_1")]}, headers=parent)
    cursor = (await client.get("/sync/changes?since=0", headers=parent)).json()["cursor"]
    assert cursor >= first.json()["cursor"] - 1

    empty = (await client.get(f"/sync/changes?since={cursor}", headers=parent)).json()
    assert empty["docs"] == []

    await client.post(
        "/sync/push",
        json={"mutations": [mutation("op_2", key="addition", baseRev=0)]},
        headers=parent,
    )
    later = (await client.get(f"/sync/changes?since={cursor}", headers=parent)).json()
    assert [d["key"] for d in later["docs"]] == ["addition"]


async def test_one_family_never_sees_another_families_settings(client, signup_body):
    a = (await client.post("/auth/signup", json=signup_body("a@example.com"))).json()
    b = (await client.post("/auth/signup", json=signup_body("b@example.com"))).json()

    await client.post(
        "/sync/push",
        json={"mutations": [mutation("op_1")]},
        headers={"Authorization": f"Bearer {a['accessToken']}"},
    )

    seen = await client.get(
        "/sync/changes?since=0", headers={"Authorization": f"Bearer {b['accessToken']}"}
    )
    assert seen.json()["docs"] == []


async def test_an_unknown_kind_is_refused_rather_than_stored(client, parent):
    r = await client.post(
        "/sync/push", json={"mutations": [mutation("op_1", kind="whatever")]}, headers=parent
    )
    assert refused(r)["code"] == "unknown_kind"


async def test_art_syncs_like_any_other_document(client, parent):
    svg = "<svg viewBox='0 0 10 10'><circle cx='5' cy='5' r='4'/></svg>"
    r = await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation("op_art", kind="art", key="red-apple",
                         body={"markup": svg, "category": "fruits"})
            ]
        },
        headers=parent,
    )
    assert r.status_code == 200
    assert r.json()["accepted"] == 1

    docs = (await client.get("/sync/changes?since=0", headers=parent)).json()["docs"]
    art = [d for d in docs if d["kind"] == "art"][0]
    assert art["key"] == "red-apple"
    assert art["body"]["markup"] == svg


async def test_oversized_art_is_refused_with_a_useful_message(client, parent):
    """A 64 KB ceiling: bigger is usually a bitmap that should not be an SVG."""
    huge = "<svg viewBox='0 0 10 10'>" + ("<path d='M0 0h1v1z'/>" * 4000) + "</svg>"
    r = await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation("op_big", kind="art", key="huge", body={"markup": huge, "category": "x"})
            ]
        },
        headers=parent,
    )
    why = refused(r)
    assert why["code"] == "art_too_large"
    assert "KB" in why["message"]


async def test_a_pull_can_ask_for_settings_without_dragging_the_art(client, parent):
    """Art bodies dwarf a settings blob; a device fetching a toggle says so."""
    await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation("op_1"),
                mutation("op_art", kind="art", key="apple",
                         body={"markup": "<svg viewBox='0 0 1 1'/>", "category": "fruits"}),
            ]
        },
        headers=parent,
    )

    everything = (await client.get("/sync/changes?since=0", headers=parent)).json()["docs"]
    assert {d["kind"] for d in everything} == {"skill", "art"}

    settings_only = (
        await client.get("/sync/changes?since=0&kinds=skill,scoring", headers=parent)
    ).json()["docs"]
    assert {d["kind"] for d in settings_only} == {"skill"}


async def test_deleting_art_travels_as_a_tombstone(client, parent, second_device):
    await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation("op_art", kind="art", key="apple",
                         body={"markup": "<svg viewBox='0 0 1 1'/>", "category": "fruits"})
            ]
        },
        headers=parent,
    )
    await client.post(
        "/sync/push",
        json={"mutations": [mutation("op_del", kind="art", key="apple", baseRev=1, deleted=True)]},
        headers=parent,
    )

    docs = (await client.get("/sync/changes?since=0", headers=second_device)).json()["docs"]
    art = [d for d in docs if d["kind"] == "art"][0]
    assert art["deleted"] is True


async def test_the_reward_rules_are_not_family_documents_any_more(client, parent):
    """Scoring, the streak rule, coins and the shop belong to the deployment.

    One operator sets what a star is worth, and every family inherits it — so a family device pushing one is not a permission
    failure, it is a kind the store no longer holds. Refused loudly rather than
    stored quietly, because a row nothing reads back is worse than an error.
    """
    for kind in ("scoring", "streak", "badges", "coins", "shop"):
        r = await client.post(
            "/sync/push",
            json={"mutations": [mutation(f"op_{kind}", kind=kind, key="default", body={"x": 1})]},
            headers=parent,
        )
        assert refused(r)["code"] == "unknown_kind"


async def test_a_parent_reads_the_deployment_rules_but_cannot_set_them(
    client, parent, signup_body, db
):
    """Every device needs the rates to score a round, so reading is nobody's secret.

    Writing is `system:write`, which no family role holds and no grant hands
    out — an owner runs their family, an operator runs the service.
    """
    from app.repos import memberships, users
    from app.security import passwords

    readable = await client.get("/defaults", headers=parent)
    assert readable.status_code == 200
    assert "defaults" in readable.json()

    refused_put = await client.put(
        "/defaults/scoring", json={"value": {"threeStarAt": 0.1}}, headers=parent
    )
    assert refused_put.status_code == 403
    assert "system write" in refused_put.json()["error"]["message"]

    family = (await client.get("/family/members", headers=parent)).json()["familyId"]
    dad = await users.create(db, "dad@example.com", passwords.hash_password("correct horse battery"))
    await memberships.add(db, dad["_id"], family, role="parent")
    token = (
        await client.post(
            "/auth/login", json={"email": "dad@example.com", "password": "correct horse battery"}
        )
    ).json()["accessToken"]
    headers = {"Authorization": f"Bearer {token}"}

    allowed = await client.post("/sync/push", json={"mutations": [mutation("op_s3")]}, headers=headers)
    assert allowed.status_code == 200, "skills are still a parent's"
    assert allowed.json()["accepted"] == 1


async def test_learning_grade_sync_is_owned_by_the_learner(db, client, parent):
    await _room_for_siblings(db, (await client.get("/auth/me", headers=parent)).json()["familyId"])
    mia = (await client.post("/learners", headers=parent, json={"displayName": "Mia"})).json()
    sam = (await client.post("/learners", headers=parent, json={"displayName": "Sam"})).json()
    child = (await client.post(f"/auth/switch/{mia['id']}", headers=parent)).json()
    as_child = {"Authorization": f"Bearer {child['accessToken']}"}

    async def set_grade(headers, key, grade, op, rev=0):
        return await client.post(
            "/sync/push",
            headers=headers,
            json={"mutations": [mutation(op, kind="learningGrade", key=key, body={"grade": grade}, baseRev=rev)]},
        )

    written = await set_grade(as_child, mia["id"], 6, "op_grade_1")
    assert written.status_code == 200, written.text
    assert written.json()["accepted"] == 1
    assert refused(await set_grade(as_child, sam["id"], 2, "op_grade_2"))["code"] == "forbidden"
    assert refused(await set_grade(as_child, mia["id"], 7, "op_grade_3", 1))["code"] == "invalid_learning_grade"

    pulled = await client.get("/sync/changes?since=0&kinds=learningGrade", headers=parent)
    grade = pulled.json()["docs"][0]
    assert grade["learnerId"] == mia["id"]
    assert grade["body"] == {"grade": 6}
    cleared = await set_grade(parent, mia["id"], None, "op_grade_4", grade["rev"])
    assert cleared.status_code == 200, cleared.text
    # 0 is Kindergarten and -1 is Pre-K; nothing is below that.
    kindergarten = await set_grade(parent, sam["id"], 0, "op_grade_5")
    assert kindergarten.json()["accepted"] == 1, kindergarten.text
    pre_k = await set_grade(parent, sam["id"], -1, "op_grade_6", 1)
    assert pre_k.json()["accepted"] == 1, pre_k.text
    assert refused(await set_grade(parent, sam["id"], -2, "op_grade_7", 2))["code"] == "invalid_learning_grade"
    assert cleared.json()["accepted"] == 1


async def test_a_level_check_reaches_the_parent(db, client, parent):
    await _room_for_siblings(db, (await client.get("/auth/me", headers=parent)).json()["familyId"])
    mia = (await client.post("/learners", headers=parent, json={"displayName": "Mia"})).json()
    sam = (await client.post("/learners", headers=parent, json={"displayName": "Sam"})).json()
    child = (await client.post(f"/auth/switch/{mia['id']}", headers=parent)).json()
    as_child = {"Authorization": f"Bearer {child['accessToken']}"}

    async def place(key, body, op):
        return await client.post(
            "/sync/push",
            headers=as_child,
            json={"mutations": [mutation(op, kind="placement", key=key, body=body, baseRev=0)]},
        )

    start = {"addition": {"level": 32, "at": 1798250000000}}
    assert refused(await place(sam["id"], start, "op_place_1"))["code"] == "forbidden"
    assert refused(await place(mia["id"], {"addition": 32}, "op_place_2"))["code"] == "invalid_placement"
    written = await place(mia["id"], start, "op_place_3")
    assert written.json()["accepted"] == 1, written.text
    pulled = await client.get("/sync/changes?since=0&kinds=placement", headers=parent)
    assert pulled.json()["docs"][0]["learnerId"] == mia["id"]
    assert pulled.json()["docs"][0]["body"] == start


async def test_a_parent_sets_what_the_child_may_not(client, parent):
    """The rule the `childSettings` kind exists to hold.

    A time cap a child can lift is not a cap. Both halves are checked here:
    the parent writing it, and the child's own device being refused — because
    the child *does* receive the document (it is where the rule is enforced)
    and receiving it must never imply being able to change it.
    """
    mia = (
        await client.post("/learners", headers=parent, json={"displayName": "Mia"})
    ).json()

    settings = {"sessionMinutes": 20, "aiHelpEnabled": False}
    written = await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation("op_1", kind="childSettings", key=mia["id"], learnerId=mia["id"],
                         body=settings)
            ]
        },
        headers=parent,
    )
    assert written.status_code == 200, written.text
    assert written.json()["accepted"] == 1

    # The child's own session: the settings reach the tablet they are enforced on.
    child = (await client.post(f"/auth/switch/{mia['id']}", headers=parent)).json()
    as_child = {"Authorization": f"Bearer {child['accessToken']}"}

    pulled = (await client.get("/sync/changes?since=0", headers=as_child)).json()["docs"]
    theirs = [d for d in pulled if d["kind"] == "childSettings"]
    assert len(theirs) == 1, "a child must receive the rules their device enforces"
    assert theirs[0]["body"] == settings

    # …and cannot lift them.
    refused_push = await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation("op_2", kind="childSettings", key=mia["id"], learnerId=mia["id"],
                         body={"sessionMinutes": 999}, baseRev=1)
            ]
        },
        headers=as_child,
    )
    assert refused(refused_push)["code"] == "forbidden"


async def test_a_learner_cannot_write_settings_for_a_sibling(db, client, parent):
    """`learner:update` says a student may set settings; not whose."""
    await _room_for_siblings(db, (await client.get("/auth/me", headers=parent)).json()["familyId"])
    mia = (await client.post("/learners", headers=parent, json={"displayName": "Mia"})).json()
    sam = (await client.post("/learners", headers=parent, json={"displayName": "Sam"})).json()

    child = (await client.post(f"/auth/switch/{mia['id']}", headers=parent)).json()
    # Granted the right a student holds, so the test turns on the *key* rather
    # than on the permission — which is the thing LEARNER_OWNED_KINDS guards.
    await client.get("/auth/me", headers={"Authorization": f"Bearer {child['accessToken']}"})

    refused_push = await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation("op_1", kind="childSettings", key=sam["id"], learnerId=sam["id"],
                         body={"sessionMinutes": 999})
            ]
        },
        headers={"Authorization": f"Bearer {child['accessToken']}"},
    )
    assert refused(refused_push)["code"] == "forbidden"


async def test_child_settings_are_one_document_per_child(db, client, parent):
    """Two children, two documents — never one shared blob."""
    await _room_for_siblings(db, (await client.get("/auth/me", headers=parent)).json()["familyId"])
    mia = (await client.post("/learners", headers=parent, json={"displayName": "Mia"})).json()
    sam = (await client.post("/learners", headers=parent, json={"displayName": "Sam"})).json()

    await client.post(
        "/sync/push",
        json={
            "mutations": [
                mutation("op_1", kind="childSettings", key=mia["id"], learnerId=mia["id"],
                         body={"sessionMinutes": 20}),
                mutation("op_2", kind="childSettings", key=sam["id"], learnerId=sam["id"],
                         body={"sessionMinutes": 45}),
            ]
        },
        headers=parent,
    )

    docs = (await client.get("/sync/changes?since=0&kinds=childSettings", headers=parent)).json()
    by_key = {d["key"]: d["body"]["sessionMinutes"] for d in docs["docs"]}
    assert by_key == {mia["id"]: 20, sam["id"]: 45}


async def test_interests_are_learner_owned(client, parent):
    learner = (await client.post("/learners", headers=parent, json={"displayName": "Mia"})).json()["id"]
    token = (await client.post(f"/auth/switch/{learner}", headers=parent)).json()["accessToken"]
    child = {"Authorization": f"Bearer {token}"}

    async def choose(key, topics, op):
        return await client.post(
            "/sync/push",
            headers=child,
            json={"mutations": [mutation(op, kind="interests", key=key, learnerId=key, body={"topics": topics})]},
        )

    assert (await choose(learner, ["animals"], "op_interest1")).status_code == 200
    assert refused(await choose("other", ["nature"], "op_interest2"))["code"] == "forbidden"
    assert refused(await choose(learner, ["unknown"], "op_interest3"))["code"] == "invalid_topics"


async def test_xp_from_an_older_app_is_dropped_without_holding_back_its_batch(client, parent):
    """XP left Koda; a phone that has not updated yet still sends its counters."""
    pushed = await client.post(
        "/sync/push",
        headers=parent,
        json={"mutations": [
            mutation("op_xp", kind="xpDevice", key="l_mia:tablet", body={"total": 20, "days": {"2026-12-26": 20}}),
            mutation("op_progress", kind="progress", key="l_mia", body={"problemsSolved": 4}),
        ]},
    )
    assert pushed.status_code == 200, pushed.text
    assert pushed.json()["conflicts"] == []
    docs = (await client.get("/sync/changes?since=0", headers=parent)).json()["docs"]
    assert [doc["kind"] for doc in docs] == ["progress"]


async def test_one_refused_record_does_not_hold_back_the_rest(client, parent):
    """A phone's queue with someone else's record in it still delivers its own coins.

    A refusal is about one record. Raising it for the whole push kept a child's
    coins and progress off the server for days behind one record from
    another child who had used the same phone.
    """
    mia = (await client.post("/learners", headers=parent, json={"displayName": "Mia"})).json()
    child = (await client.post(f"/auth/switch/{mia['id']}", headers=parent)).json()
    as_child = {"Authorization": f"Bearer {child['accessToken']}"}
    pushed = await client.post(
        "/sync/push",
        headers=as_child,
        json={"mutations": [
            mutation("op_not_mine", kind="interests", key="someone_else", body={"topics": ["animals"]}),
            mutation("op_bad", kind="whatever"),
            mutation("op_coins", kind="coinDevice", key=f"{mia['id']}:phone", body={"earned": 30, "spent": 0}),
        ]},
    )
    assert pushed.status_code == 200, pushed.text
    out = pushed.json()
    assert out["accepted"] == 1
    assert {r["opId"]: r["code"] for r in out["rejected"]} == {"op_not_mine": "forbidden", "op_bad": "unknown_kind"}

    pulled = await client.get("/sync/changes?since=0&kinds=coinDevice,interests", headers=parent)
    docs = pulled.json()["docs"]
    assert [d["kind"] for d in docs] == ["coinDevice"]
    assert docs[0]["body"]["earned"] == 30


async def test_companion_is_private_to_each_learner(db, client, parent):
    await _room_for_siblings(db, (await client.get("/auth/me", headers=parent)).json()["familyId"])

    async def child(name):
        learner = (await client.post("/learners", headers=parent, json={"displayName": name})).json()["id"]
        token = (await client.post(f"/auth/switch/{learner}", headers=parent)).json()["accessToken"]
        return learner, {"Authorization": f"Bearer {token}"}

    mia, first = await child("Mia")
    sam, second = await child("Sam")
    choice = {"avatar": "fox", "intro": "completed"}

    async def save(headers, key, body, op):
        return await client.post("/sync/push", headers=headers, json={"mutations": [
            mutation(op, kind="companion", key=key, learnerId=key, body=body),
        ]})

    assert (await save(first, mia, choice, "op_meet_mia")).status_code == 200
    # The chosen character is the child's picture for everyone.
    assert (await client.get("/auth/me", headers=first)).json()["avatarSeed"] == "koda:fox"
    seen = {row["id"]: row["avatarSeed"] for row in (await client.get("/learners", headers=parent)).json()["learners"]}
    assert seen == {mia: "koda:fox", sam: "koda:bear"}
    assert refused(await save(second, mia, choice, "op_meet_wrong"))["code"] == "forbidden"
    assert refused(await save(parent, sam, choice, "op_meet_parent"))["code"] == "forbidden"
    for field in ("intro", "avatar", "unexpected"):
        bad = await save(second, sam, {**choice, field: "bad"}, f"op_meet_{field}")
        assert refused(bad)["code"] == "invalid_companion"
    url = "/sync/changes?since=0&kinds=companion"
    assert (await client.get(url, headers=second)).json()["docs"] == []
    assert (await client.get(url, headers=first)).json()["docs"][0]["body"] == choice
