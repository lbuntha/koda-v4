"""How much Koda a child has used today, against what their plan allows.

The tutor server claims writing and talk time here before it spends a Gemini
call, so these are the rules that stand between a $5 plan and an open-ended
bill: one count per child per day, shared by every device, never negative.
"""

import asyncio
from datetime import UTC, datetime, timedelta

import pytest

from app.models.common import now
from app.plan_defaults import DEFAULT_PLANS
from app.repos import plans as plans_repo
from app.repos import subscriptions as subs_repo
from tests.test_billing import _family, _operator

SERVICE = "test-tutor-service-token"


@pytest.fixture(autouse=True)
def tutor_configured():
    from app.settings import settings

    cfg = settings()
    before = cfg.tutor_service_token
    cfg.tutor_service_token = SERVICE
    yield
    cfg.tutor_service_token = before


async def _seed(db):
    for plan in DEFAULT_PLANS:
        await plans_repo.seed_default(db, plan)


async def _child(client, db, signup_body, *, plan="free", email="parent@example.com"):
    """A family on `plan` with one child, and that child's own token."""
    auth, family_id = await _family(client, signup_body, email=email)
    if plan != "free":
        await subs_repo.set_plan(
            db,
            family_id,
            plan_id=plan,
            status="active",
            current_period_end=now() + timedelta(days=30),
            actor_id="test",
        )
    learner = (await client.post("/learners", headers=auth, json={"displayName": "Mia"})).json()
    tokens = (await client.post(f"/auth/switch/{learner['id']}", headers=auth)).json()
    child = {"Authorization": f"Bearer {tokens['accessToken']}"}
    return auth, child, learner["id"]


def _svc(headers):
    return {**headers, "X-Service-Token": SERVICE}


async def _write(client, headers, **extra):
    body = {"tzOffsetMinutes": 0, **extra}
    return (await client.post("/koda/usage/writing", headers=_svc(headers), json=body)).json()


async def test_writing_claims_until_limit(db, client, signup_body):
    await _seed(db)
    _, child, _ = await _child(client, db, signup_body)

    answers = [await _write(client, child) for _ in range(10)]
    assert [a["left"] for a in answers] == list(range(9, -1, -1))
    assert all(a["allowed"] for a in answers)

    refused = await _write(client, child)
    assert refused == {"allowed": False, "left": 0, "reason": "used_up"}


async def test_writing_not_in_plan_when_zero(db, client, signup_body):
    await _seed(db)
    await db.plans.update_one({"_id": "free"}, {"$set": {"kodaWritingPerDay": 0}})
    _, child, _ = await _child(client, db, signup_body)

    assert await _write(client, child) == {"allowed": False, "left": 0, "reason": "not_in_plan"}


async def test_racing_claims_at_last_question_allow_one(db, client, signup_body):
    await _seed(db)
    _, child, _ = await _child(client, db, signup_body)
    for _ in range(9):
        await _write(client, child)

    both = await asyncio.gather(_write(client, child), _write(client, child))

    assert sorted(a["allowed"] for a in both) == [False, True]


async def test_limit_lowered_below_use_reports_zero_left(db, client, signup_body):
    await _seed(db)
    _, child, _ = await _child(client, db, signup_body)
    for _ in range(6):
        await _write(client, child)
    await db.plans.update_one({"_id": "free"}, {"$set": {"kodaWritingPerDay": 3}})

    assert await _write(client, child) == {"allowed": False, "left": 0, "reason": "used_up"}
    today = (await client.get("/koda/usage/today?tzOffsetMinutes=0", headers=child)).json()
    assert today["writingLeft"] == 0


async def _seed_with_talk(db):
    """No plan ships with talk any more; one that is given it still counts down."""
    await _seed(db)
    await db.plans.update_one({"_id": "family"}, {"$set": {"kodaTalkMinutesPerDay": 5}})


async def test_talk_start_and_ticks_count_down(db, client, signup_body):
    await _seed_with_talk(db)
    _, child, _ = await _child(client, db, signup_body, plan="family")

    start = (
        await client.post("/koda/usage/talk/start", headers=_svc(child), json={"tzOffsetMinutes": 0})
    ).json()
    assert start["allowed"] is True and start["secondsLeft"] == 300

    tick = await client.post(
        "/koda/usage/talk/tick",
        headers=_svc(child),
        json={"sessionDay": start["sessionDay"], "seconds": 60, "tokensIn": 1500, "tokensOut": 1500},
    )
    assert tick.json() == {"secondsLeft": 240}


async def test_talk_not_in_free_plan(db, client, signup_body):
    await _seed(db)
    _, child, _ = await _child(client, db, signup_body)

    start = (
        await client.post("/koda/usage/talk/start", headers=_svc(child), json={"tzOffsetMinutes": 0})
    ).json()
    assert (start["allowed"], start["secondsLeft"], start["reason"]) == (False, 0, "not_in_plan")


async def test_talk_tick_uses_session_day_across_midnight(db, client, signup_body):
    """A call begun before midnight is charged to the day it began."""
    await _seed_with_talk(db)
    _, child, learner_id = await _child(client, db, signup_body, plan="family")
    yesterday = (datetime.now(UTC) - timedelta(days=1)).date().isoformat()

    await client.post(
        "/koda/usage/talk/tick",
        headers=_svc(child),
        json={"sessionDay": yesterday, "seconds": 120, "tokensIn": 0, "tokensOut": 0},
    )

    today = (await client.get("/koda/usage/today?tzOffsetMinutes=0", headers=child)).json()
    assert today["talkSecondsLeft"] == 300
    row = await db.koda_usage.find_one({"_id": f"{learner_id}:{yesterday}"})
    assert row["talkSeconds"] == 120


async def test_staff_unlimited(db, client):
    await _seed(db)
    staff = await _operator(db, client)

    for _ in range(12):
        answer = await _write(client, staff)
        assert answer == {"allowed": True, "left": None, "reason": None}
    start = (
        await client.post("/koda/usage/talk/start", headers=_svc(staff), json={"tzOffsetMinutes": 0})
    ).json()
    assert (start["allowed"], start["secondsLeft"]) == (True, None)


async def test_other_familys_learner_refused_403(db, client, signup_body):
    await _seed(db)
    _, _, theirs = await _child(client, db, signup_body, email="a@example.com")
    parent, _, _ = await _child(client, db, signup_body, email="b@example.com")

    refused = await client.post(
        "/koda/usage/writing", headers=_svc(parent), json={"tzOffsetMinutes": 0, "learnerId": theirs}
    )
    assert refused.status_code == 403


async def test_parent_session_with_own_child_counts_for_that_child(db, client, signup_body):
    await _seed(db)
    parent, child, learner_id = await _child(client, db, signup_body)

    await _write(client, parent, learnerId=learner_id)

    today = (await client.get("/koda/usage/today?tzOffsetMinutes=0", headers=child)).json()
    assert today["writingLeft"] == 9


@pytest.mark.parametrize(
    "path,body",
    [
        ("/koda/usage/writing", {"tzOffsetMinutes": 0}),
        ("/koda/usage/talk/start", {"tzOffsetMinutes": 0}),
        ("/koda/usage/talk/tick", {"sessionDay": "2026-12-11", "seconds": 1, "tokensIn": 0, "tokensOut": 0}),
        ("/koda/usage/tokens", {"tzOffsetMinutes": 0, "kind": "writing", "tokensIn": 1, "tokensOut": 1}),
    ],
)
async def test_missing_service_token_refused_403(db, client, signup_body, path, body):
    await _seed(db)
    _, child, _ = await _child(client, db, signup_body)

    assert (await client.post(path, headers=child, json=body)).status_code == 403


async def test_today_reports_left_for_active_child(db, client, signup_body):
    await _seed(db)
    _, child, _ = await _child(client, db, signup_body)
    # Same offset both ways: from 17:00 UTC, Cambodia is already on the next day.
    await _write(client, child, tzOffsetMinutes=420)

    today = (await client.get("/koda/usage/today?tzOffsetMinutes=420", headers=child)).json()
    assert today == {
        "talkSecondsLeft": 0,
        "writingLeft": 9,
        "talkInPlan": False,
        "writingInPlan": True,
        "writingUsed": 1,
    }


async def test_summary_rolls_up_by_plan(db, client, signup_body):
    await _seed(db)
    _, child, _ = await _child(client, db, signup_body)
    await _write(client, child)
    await client.post(
        "/koda/usage/tokens",
        headers=_svc(child),
        json={"tzOffsetMinutes": 0, "kind": "writing", "tokensIn": 800, "tokensOut": 200},
    )

    summary = (await client.get("/koda/usage/summary?days=30", headers=await _operator(db, client))).json()
    free = next(row for row in summary["plans"] if row["planId"] == "free")
    assert (free["learners"], free["writing"], free["writingTokensIn"], free["writingTokensOut"]) == (
        1,
        1,
        800,
        200,
    )


async def test_summary_needs_operator(db, client, signup_body):
    await _seed(db)
    parent, _, _ = await _child(client, db, signup_body)

    assert (await client.get("/koda/usage/summary", headers=parent)).status_code == 403
