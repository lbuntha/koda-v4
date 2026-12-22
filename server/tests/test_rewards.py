"""Parent rewards: a child meets a goal, Koda tells the parent, the parent gives a reward."""

from datetime import UTC, date, datetime, time, timedelta

import pytest

from app.models.common import now
from app.services import rewards
from tests.test_coin_ledger import auth, family_with_child, push

TODAY = now().date()


@pytest.fixture(autouse=True)
def _same_day(monkeypatch):
    """Rewards judge "today" on the server clock. A run that crossed midnight UTC
    (7:00 in Cambodia) used to see a different today than TODAY above, and the
    careful goal judged a day as over too soon. Here the rewards clock starts at
    noon on TODAY and runs on, so a test run can never cross midnight."""
    start, noon = now(), datetime.combine(TODAY, time(12), tzinfo=UTC)
    monkeypatch.setattr(rewards, "now", lambda: noon + (now() - start))


def day(n: int = 0) -> str:
    return (TODAY - timedelta(days=n)).isoformat()


def event(i: str, learner: str, kind: str, on: str, **extra) -> dict:
    return {
        "id": i,
        "ts": f"{on}T09:00:00.000Z",
        "type": kind,
        "sessionId": "s_1",
        "learnerId": learner,
        "seq": 1,
        "skillId": "counting",
        "activityId": "counting-quest",
        "lessonId": "count-in-a-row",
        "conceptKey": "corresponder",
        "localDay": on,
        **extra,
    }


async def send(client, child, events):
    r = await client.post("/sync/push", json={"events": events}, headers=auth(child))
    assert r.status_code == 200, r.text


def answers(learner, on, right, wrong, tag="a"):
    out = [event(f"{tag}{on}r{i}", learner, "answer_submitted", on, correct=True, attempt=1) for i in range(right)]
    return out + [event(f"{tag}{on}w{i}", learner, "answer_submitted", on, correct=False, attempt=1) for i in range(wrong)]


def plan(learner, steps, done, on=None):
    keys = [s.get("ref") and f"lesson:{s['ref']}" or s["kind"] for s in steps]
    return {
        "opId": "p" + str(done) + str(len(steps)),
        "kind": "todayPlan",
        "key": learner,
        "learnerId": learner,
        "body": {
            "day": on or day(),
            "createdAt": f"{on or day()}T01:00:00.000Z",
            "reviewOn": True,
            "steps": steps,
            "done": {k: f"{on or day()}T02:00:00.000Z" for k in keys[:done]},
        },
        "baseRev": 0,
    }


STEPS = [{"kind": "lesson", "ref": "a"}, {"kind": "lesson", "ref": "b"}, {"kind": "trace"}, {"kind": "puzzle"}]


async def view(client, who, learner, on=None):
    r = await client.get(f"/rewards/{learner}" + (f"?day={on}" if on else ""), headers=auth(who))
    assert r.status_code == 200, r.text
    return r.json()


async def wins(client, who, learner):
    return [(w["goal"], w["day"], w["status"]) for w in (await view(client, who, learner))["wins"]]


async def settings(client, parent, learner, **change):
    r = await client.get(f"/rewards/{learner}/settings", headers=auth(parent))
    assert r.status_code == 200, r.text
    current = {k: r.json()[k] for k in ("off", "hidden", "own", "goalsOff")}
    return await client.put(f"/rewards/{learner}/settings", json={**current, **change}, headers=auth(parent))


async def give(client, who, learner, win, reward="story"):
    body = {"answer": "give", "rewardId": reward} if reward else {"answer": "notNow"}
    return await client.post(f"/rewards/wins/{learner}/{win}", json=body, headers=auth(who))


async def test_child_sees_four_goals_and_koda_rewards(client, signup_body):
    _, learner, child = await family_with_child(client, signup_body)
    got = await view(client, child, learner, day())
    assert got["enabled"] is True
    assert [g["id"] for g in got["goals"]] == ["plan", "time", "careful", "days"]
    assert [r["id"] for r in got["rewards"]] == ["cartoon", "story", "movie", "icecream"]
    assert "price" not in got["rewards"][0]
    assert got["wins"] == []


async def test_plan_goal_needs_seventy_percent_and_wins_once(client, signup_body, db):
    _, learner, child = await family_with_child(client, signup_body)
    await push(client, auth(child), plan(learner, STEPS, 2))
    assert await wins(client, child, learner) == []
    await push(client, auth(child), {**plan(learner, STEPS, 3), "baseRev": 1})
    assert await wins(client, child, learner) == [("plan", day(), "waiting")]
    await view(client, child, learner, day())
    assert await db.reward_wins.count_documents({}) == 1
    rows = await db.notifications.find({"kind": "family.reward_ask"}).to_list(length=None)
    assert len(rows) == 1
    assert "Mia" in rows[0]["title"] and "70% of today's plan" in rows[0]["body"]


async def test_time_goal_from_the_daily_limit_event(client, signup_body):
    _, learner, child = await family_with_child(client, signup_body)
    await send(client, child, [event("lim1", learner, "daily_limit_reached", day(), limitMinutes=15)])
    assert await wins(client, child, learner) == [("time", day(), "waiting")]


async def test_time_goal_from_free_plan_minutes_across_devices(client, signup_body):
    _, learner, child = await family_with_child(client, signup_body)
    played = {"opId": "pt1", "kind": "playTime", "key": learner, "learnerId": learner, "baseRev": 0}
    await push(client, auth(child), {**played, "body": {"day": day(), "devices": {"phone": 600, "tab": 239}}})
    stand = {g["id"]: g for g in (await view(client, child, learner, day()))["goals"]}
    assert stand["time"] == {"id": "time", "coins": 20, "met": False, "minutes": 13, "cap": 15}
    await push(client, auth(child), {**played, "opId": "pt2", "baseRev": 1, "body": {"day": day(), "devices": {"phone": 600, "tab": 300}}})
    assert await wins(client, child, learner) == [("time", day(), "waiting")]


async def test_careful_goal_judged_only_when_the_day_is_over(client, signup_body):
    _, learner, child = await family_with_child(client, signup_body)
    await send(client, child, answers(learner, day(), 20, 0))
    assert await wins(client, child, learner) == []
    stand = {g["id"]: g for g in (await view(client, child, learner, day()))["goals"]}
    assert stand["careful"]["answers"] == 20 and stand["careful"]["met"] is False
    await send(client, child, answers(learner, day(1), 16, 4))  # 20 answers, 4 wrong: met
    await send(client, child, answers(learner, day(2), 15, 5))  # 5 wrong: not met
    await send(client, child, answers(learner, day(3), 19, 0))  # too few answers
    assert await wins(client, child, learner) == [("careful", day(1), "waiting")]


async def test_days_goal_on_every_fifth_day_in_a_row(client, signup_body):
    _, learner, child = await family_with_child(client, signup_body)
    done = [event(f"c{n}", learner, "lesson_completed", day(n)) for n in range(1, 5)]
    await send(client, child, done)
    assert await wins(client, child, learner) == []
    await send(client, child, [event("c0", learner, "lesson_completed", day(0))])
    assert await wins(client, child, learner) == [("days", day(0), "waiting")]


async def test_parent_gives_a_reward_once(client, signup_body):
    parent, learner, child = await family_with_child(client, signup_body)
    await send(client, child, [event("lim1", learner, "daily_limit_reached", day())])
    win = (await view(client, parent, learner))["wins"][0]["id"]
    assert (await give(client, child, learner, win)).status_code == 403
    assert (await give(client, parent, learner, win, "nope")).json()["error"]["code"] == "no_reward"
    r = await give(client, parent, learner, win)
    assert r.status_code == 200, r.text
    assert r.json()["win"]["reward"]["name"]["en"] == "Bedtime story"
    assert (await give(client, parent, learner, win, None)).status_code == 409
    assert (await view(client, child, learner))["wins"][0]["status"] == "given"


async def test_not_now(client, signup_body):
    parent, learner, child = await family_with_child(client, signup_body)
    await send(client, child, [event("lim1", learner, "daily_limit_reached", day())])
    win = (await view(client, parent, learner))["wins"][0]["id"]
    r = await give(client, parent, learner, win, None)
    assert r.json()["win"]["status"] == "notNow" and r.json()["win"]["reward"] is None


async def test_parent_overrides(client, signup_body):
    parent, learner, child = await family_with_child(client, signup_body)
    r = await settings(client, parent, learner, hidden=["movie"], own=[{"id": "own-park", "name": "Trip to the park"}], goalsOff=["time"])
    assert r.status_code == 200, r.text
    got = await view(client, child, learner)
    assert [r["id"] for r in got["rewards"]] == ["cartoon", "story", "icecream", "own-park"]
    assert [g["id"] for g in got["goals"]] == ["plan", "careful", "days"]
    await send(client, child, [event("lim1", learner, "daily_limit_reached", day())])
    assert await wins(client, child, learner) == []
    await send(client, child, [event("c0", learner, "lesson_completed", day())])
    assert (await settings(client, parent, learner, goalsOff=[])).status_code == 200
    win = (await view(client, parent, learner))["wins"][0]["id"]
    assert (await give(client, parent, learner, win, "own-park")).json()["win"]["reward"]["name"] == "Trip to the park"
    week = (await client.get(f"/rewards/{learner}/settings", headers=auth(parent))).json()["week"]
    assert week == {"won": 1, "given": 1}


async def test_switched_off_child_or_plan_gets_no_wins(client, signup_body, db):
    parent, learner, child = await family_with_child(client, signup_body)
    assert (await settings(client, parent, learner, off=True)).status_code == 200
    await send(client, child, [event("lim1", learner, "daily_limit_reached", day())])
    got = await view(client, child, learner)
    assert got["enabled"] is False and got["goals"] == [] and got["wins"] == []
    await settings(client, parent, learner, off=False)
    await db.defaults.insert_one({"_id": "shop", "value": {"rewards": {"free": False, "paid": True}}})
    assert (await view(client, child, learner))["enabled"] is False
    assert await db.reward_wins.count_documents({}) == 0


async def test_admin_numbers_change_the_goals(client, signup_body, db):
    _, learner, child = await family_with_child(client, signup_body)
    goals = {"plan": {"on": True, "percent": 50}, "days": {"on": False}}
    await db.defaults.insert_one({"_id": "shop", "value": {"rewards": {"goals": goals}}})
    await push(client, auth(child), plan(learner, STEPS, 2))
    got = await view(client, child, learner)
    assert [g["id"] for g in got["goals"]] == ["plan", "time", "careful"]
    assert [w["goal"] for w in got["wins"]] == ["plan"]


async def test_old_wins_drop_off_and_cannot_be_answered(client, signup_body, db):
    parent, learner, child = await family_with_child(client, signup_body)
    await send(client, child, [event("lim1", learner, "daily_limit_reached", day())])
    win = (await view(client, parent, learner))["wins"][0]["id"]
    await db.reward_wins.update_one({"_id": win}, {"$set": {"createdAt": now() - timedelta(days=8)}})
    assert (await view(client, parent, learner, day()))["wins"] == []
    assert (await give(client, parent, learner, win)).status_code == 409


async def test_sweep_finds_a_careful_day_after_it_ends(client, signup_body, db):
    _, learner, child = await family_with_child(client, signup_body)
    await send(client, child, answers(learner, day(), 20, 0))
    assert await db.reward_wins.count_documents({}) == 0
    tomorrow = now() + timedelta(days=1)
    await db.events.update_many({}, {"$set": {"tzOffsetMinutes": 0}})
    import app.services.rewards as mod

    real = mod.now
    mod.now = lambda: tomorrow
    try:
        got = await rewards.sweep(db, at=tomorrow)
    finally:
        mod.now = real
    assert got == {"wins": 1}
    assert (await db.reward_wins.find_one({}))["goal"] == "careful"


def test_khmer_goal_text_uses_khmer_digits():
    assert rewards.GOAL_TEXT["km"]["days"].format(days=5).translate(rewards._KM_DIGITS) == "រៀន ៥ ថ្ងៃជាប់ៗគ្នា"
    assert date.fromisoformat(day())


async def test_a_goal_pays_koda_coins_to_the_child_once(client, signup_body, db):
    from tests.test_coin_ledger import doc

    _, learner, child = await family_with_child(client, signup_body)
    await send(client, child, [event("lim1", learner, "daily_limit_reached", day())])
    await view(client, child, learner, day())
    body = (await doc(client, auth(child), f"{learner}:shop"))["body"]
    assert body["earned"] == 20
    assert body["history"][-1]["why"] == "goal" and body["history"][-1]["ref"] == "time"
    assert (await view(client, child, learner))["wins"][0]["coins"] == 20
    await db.defaults.insert_one({"_id": "shop", "value": {"rewards": {"goals": {"days": {"coins": 75}}}}})
    await send(client, child, [event(f"c{n}", learner, "lesson_completed", day(n)) for n in range(5)])
    body = (await doc(client, auth(child), f"{learner}:shop"))["body"]
    assert body["earned"] == 95


async def test_plan_counts_a_book_the_device_swapped_in(client, signup_body):
    """A phone may swap the plan's book; the server's copy keeps the first one. Any book read counts."""
    _, learner, child = await family_with_child(client, signup_body)
    steps = [{"kind": "read", "bookId": "rainy-day"}, {"kind": "puzzle"}]
    body = plan(learner, steps, 0)
    body["body"]["done"] = {"puzzle": f"{day()}T02:00:00.000Z", "read:bridge-that-bent": f"{day()}T03:00:00.000Z"}
    await push(client, auth(child), body)
    assert await wins(client, child, learner) == [("plan", day(), "waiting")]
