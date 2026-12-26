"""The free offer: who gets it, until when, and that a promise is kept."""

import json
from datetime import UTC, datetime, timedelta

import pytest

from app.models.common import now
from app.plan_defaults import DEFAULT_PLANS
from app.repos import plans as plans_repo
from app.repos import subscriptions as subs_repo
from app.repos import system as system_repo
from app.services.entitlements import entitlements
from app.services.free_offer import SETTING, add_months, load
from app.services.payway import CAMBODIA
from app.system_defaults import DEFAULT_SETTINGS


def _day(offset: int = 0) -> str:
    return (now().astimezone(CAMBODIA).date() + timedelta(days=offset)).isoformat()


async def _offer(db, **changes) -> None:
    value = {"on": True, "who": "new", "planId": "family", "months": 3, "start": _day(), "until": None, **changes}
    await system_repo.set_value(db, SETTING, json.dumps(value), "test")


@pytest.fixture
async def family(db, client, signup_body):
    for plan in DEFAULT_PLANS:
        await plans_repo.seed_default(db, plan)
    await system_repo.seed_default(db, next(s for s in DEFAULT_SETTINGS if s["settingId"] == SETTING))
    tokens = (await client.post("/auth/signup", json=signup_body(email="parent@example.com"))).json()
    auth = {"Authorization": f"Bearer {tokens['accessToken']}"}
    return (await client.get("/auth/me", headers=auth)).json()["familyId"]


async def _joined(db, family: str, days_ago: int) -> datetime:
    joined = now() - timedelta(days=days_ago)
    await db.families.update_one({"_id": family}, {"$set": {"createdAt": joined}})
    return joined


async def _held(db, family: str) -> dict:
    return await entitlements(db, family)


def test_months_end_on_a_day_that_exists():
    assert add_months(datetime(2026, 11, 30, tzinfo=UTC), 3) == datetime(2027, 2, 28, tzinfo=UTC)
    assert add_months(datetime(2026, 12, 26, tzinfo=UTC), 12) == datetime(2027, 12, 26, tzinfo=UTC)


@pytest.mark.asyncio
async def test_off_by_default_and_the_landing_page_promises_nothing(db, client, family):
    assert (await client.get("/free-offer")).json() is None
    assert (await _held(db, family))["planId"] == "free"
    assert await db.subscriptions.count_documents({}) == 0


@pytest.mark.asyncio
async def test_a_new_family_gets_months_from_the_day_it_joined_and_keeps_them(db, client, family):
    joined = await _joined(db, family, 2)
    await _offer(db, start=_day(-5), until=_day(5))
    assert (await client.get("/free-offer")).json() == {"who": "new", "months": 3, "until": _day(5)}

    held = await _held(db, family)
    assert (held["planId"], held["source"], held["learnerLimit"]) == ("family", "offer", 3)
    assert abs(datetime.fromisoformat(held["renewsAt"]) - add_months(joined, 3)) < timedelta(seconds=1)

    await _offer(db, on=False)
    assert (await client.get("/free-offer")).json() is None
    assert (await _held(db, family))["planId"] == "family"


@pytest.mark.asyncio
async def test_new_families_get_it_once(db, family):
    await _offer(db, start=_day(-5))
    await _held(db, family)
    await db.subscriptions.update_one({"_id": family}, {"$set": {"currentPeriodEnd": now() - timedelta(days=1)}})
    assert (await _held(db, family))["planId"] == "free"


@pytest.mark.asyncio
@pytest.mark.parametrize(("days_ago", "start", "until"), [(10, -5, None), (3, -9, -5), (0, 2, None), (200, -300, None)])
async def test_a_family_outside_the_dates_or_past_its_months_gets_nothing(db, family, days_ago, start, until):
    await _joined(db, family, days_ago)
    await _offer(db, start=_day(start), until=None if until is None else _day(until))
    assert (await _held(db, family))["planId"] == "free"


@pytest.mark.asyncio
async def test_everyone_gets_it_until_the_last_day_even_after_a_plan_ran_out(db, family):
    await _joined(db, family, 400)
    await subs_repo.set_plan(
        db, family, plan_id="family", status="active", current_period_end=now() - timedelta(days=1), actor_id="t"
    )
    await _offer(db, who="everyone", start=_day(-1), until=_day(3))
    held = await _held(db, family)
    assert held["planId"] == "family"
    assert held["renewsAt"].startswith(_day(3))  # midnight in Cambodia is 17:00 UTC of the last day


@pytest.mark.asyncio
async def test_what_an_operator_or_a_payment_decided_stands(db, family):
    await _offer(db, who="everyone", start=_day(-1), until=_day(3))
    ends = now() + timedelta(days=90)
    for plan, status, expected in [("family", "active", "family"), ("family", "cancelled", "free"), ("free", "active", "free")]:
        await subs_repo.set_plan(db, family, plan_id=plan, status=status, current_period_end=ends, actor_id="t")
        held = await _held(db, family)
        assert (held["planId"], held["source"]) == (expected, "manual")


@pytest.mark.asyncio
async def test_an_offer_that_makes_no_sense_is_refused_and_an_unreadable_one_is_none(db, client, family):
    from tests.test_billing import _operator

    admin = await _operator(db, client)

    async def save(**changes):
        value = {"on": True, "who": "new", "planId": "family", "months": 3, "start": _day(), "until": None, **changes}
        return (await client.patch(f"/system/settings/{SETTING}", headers=admin, json={"value": json.dumps(value)})).status_code

    assert await save() == 200
    assert (await load(db)).months == 3
    for bad in ({"planId": "free"}, {"planId": "nope"}, {"months": 0}, {"until": _day(-1)}, {"who": "everyone"}):
        assert await save(**bad) == 400
    await system_repo.set_value(db, SETTING, "not json", "test")
    assert await load(db) is None


@pytest.mark.asyncio
async def test_free_is_one_child_and_the_offer_is_three_until_it_ends(db, client, signup_body, family):
    tokens = (await client.post("/auth/login", json={"email": "parent@example.com", "password": signup_body()["password"]})).json()
    auth = {"Authorization": f"Bearer {tokens['accessToken']}"}

    async def add(name: str) -> int:
        return (await client.post("/learners", headers=auth, json={"displayName": name})).status_code

    assert [await add("A"), await add("B")] == [201, 402]
    await _offer(db, start=_day(-1))
    assert [await add("B"), await add("C"), await add("D")] == [201, 201, 402]

    await db.subscriptions.update_one({"_id": family}, {"$set": {"currentPeriodEnd": now() - timedelta(days=1)}})
    held = await _held(db, family)
    # Nobody is removed when it ends; another child cannot be added.
    assert (held["planId"], held["learnerLimit"], held["learnersUsed"], held["canAddLearner"]) == ("free", 1, 3, False)
    assert await add("E") == 402


@pytest.mark.asyncio
async def test_removing_a_child_makes_room_for_another_and_signs_out_their_device(db, client, signup_body, family):
    tokens = (await client.post("/auth/login", json={"email": "parent@example.com", "password": signup_body()["password"]})).json()
    auth = {"Authorization": f"Bearer {tokens['accessToken']}"}

    async def add(name: str):
        return await client.post("/learners", headers=auth, json={"displayName": name})

    first = (await add("A")).json()["id"]
    code = (await client.post(f"/learners/{first}/join-code", headers=auth)).json()["code"]
    device = (await client.post("/auth/join", json={"code": code, "deviceName": "Tablet"})).json()
    assert (await add("B")).status_code == 402

    assert (await client.delete(f"/learners/{first}", headers=auth)).status_code == 204
    assert (await client.delete(f"/learners/{first}", headers=auth)).status_code == 404
    refreshed = await client.post("/auth/refresh", json={"refreshToken": device["refreshToken"]})
    assert refreshed.status_code in (401, 403)
    state = (await client.get("/billing/me", headers=auth)).json()
    assert (state["learnersUsed"], state["canAddLearner"]) == (0, True)

    second = await add("B")
    assert second.status_code == 201
    assert [row["displayName"] for row in (await client.get("/learners", headers=auth)).json()["learners"]] == ["B"]
