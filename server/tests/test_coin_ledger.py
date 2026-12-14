"""Coins as per-device records: devices add up, and one write cannot claim a fortune."""

from app.services import coin_ledger

DAY = "2026-12-07"


def auth(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


async def family_with_child(client, signup_body, email="coins@example.com"):
    parent = (await client.post("/auth/signup", json=signup_body(email))).json()
    learner = (await client.post("/learners", headers=auth(parent), json={"displayName": "Mia"})).json()
    child = (await client.post(f"/auth/switch/{learner['id']}", headers=auth(parent))).json()
    return parent, learner["id"], child


def wallet(op: str, learner: str, device: str, body: dict, rev=0) -> dict:
    return {
        "opId": op,
        "kind": "coinDevice",
        "key": f"{learner}:{device}",
        "learnerId": learner,
        "body": body,
        "baseRev": rev,
    }


async def push(client, headers, *mutations):
    r = await client.post("/sync/push", json={"mutations": list(mutations)}, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


async def doc(client, headers, key: str) -> dict:
    docs = (await client.get("/sync/changes?since=0&limit=500", headers=headers)).json()["docs"]
    return next(d for d in docs if d["kind"] == "coinDevice" and d["key"] == key)


def test_a_copy_only_ever_grows_and_joins_bonuses():
    merged = coin_ledger.merge_counter(
        {"earned": 50, "spent": 0, "days": {DAY: 30}, "paid": {"welcome": "*"}},
        {"earned": 40, "spent": 10, "days": {DAY: 40}, "paid": {f"firstRound:{DAY}": DAY}},
        cap=120,
    )
    assert merged["earned"] == 50
    assert merged["spent"] == 10
    assert merged["days"] == {DAY: 40}
    assert merged["paid"] == {"welcome": "*", f"firstRound:{DAY}": DAY}


def test_a_day_is_held_to_the_cap_and_earned_to_what_the_days_allow():
    merged = coin_ledger.merge_counter({}, {"earned": 99999, "days": {DAY: 5000}}, cap=120)
    assert merged["days"] == {DAY: 120}
    assert merged["earned"] == 120 + coin_ledger.BONUS_ROOM


async def test_two_devices_keep_their_own_records(client, signup_body):
    _, mia, child = await family_with_child(client, signup_body)
    await push(client, auth(child), wallet("a", mia, "phone", {"earned": 65, "days": {DAY: 10}}))
    await push(client, auth(child), wallet("b", mia, "tablet", {"earned": 30, "days": {DAY: 30}}))
    assert (await doc(client, auth(child), f"{mia}:phone"))["body"]["earned"] == 65
    assert (await doc(client, auth(child), f"{mia}:tablet"))["body"]["earned"] == 30


async def test_a_stale_copy_never_takes_coins_off(client, signup_body):
    _, mia, child = await family_with_child(client, signup_body)
    await push(client, auth(child), wallet("a", mia, "phone", {"earned": 80, "spent": 50, "days": {DAY: 30}}))
    await push(client, auth(child), wallet("b", mia, "phone", {"earned": 60, "spent": 0, "days": {DAY: 10}}))
    body = (await doc(client, auth(child), f"{mia}:phone"))["body"]
    assert (body["earned"], body["spent"], body["days"][DAY]) == (80, 50, 30)


async def test_a_child_cannot_write_another_childs_wallet(client, signup_body):
    _, _, child = await family_with_child(client, signup_body)
    r = await client.post(
        "/sync/push",
        json={"mutations": [wallet("x", "l_someone_else", "phone", {"earned": 500})]},
        headers=auth(child),
    )
    assert r.status_code == 200, r.text
    assert r.json()["accepted"] == 0 and [x["code"] for x in r.json()["rejected"]] == ["forbidden"]


def test_merge_keeps_what_was_bought_used_and_worn():
    a = {
        "earned": 300,
        "spent": 100,
        "items": {"streak-freeze": 1, "frame-emerald": 1},
        "used": {"freeze:2026-12-01": "2026-12-03"},
        "equipped": {"frame": {"id": "frame-emerald", "at": "2026-12-05T10:00:00.000Z"}},
    }
    b = {
        "earned": 300,
        "spent": 150,
        "items": {"streak-freeze": 2, "bad": -1},
        "used": {"freeze:2026-12-04": "2026-12-06"},
        "equipped": {"frame": {"id": "frame-rose", "at": "2026-12-06T10:00:00.000Z"}, "x": {"id": 3}},
    }
    merged = coin_ledger.merge_counter(a, b, 120)
    assert merged["items"] == {"streak-freeze": 2, "frame-emerald": 1}
    assert sorted(merged["used"]) == ["freeze:2026-12-01", "freeze:2026-12-04"]
    assert merged["equipped"] == {"frame": {"id": "frame-rose", "at": "2026-12-06T10:00:00.000Z"}}
    assert merged["spent"] == 150
