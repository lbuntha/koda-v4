"""XP as per-device counters: two devices offline never lose each other's XP."""

from datetime import date

from app.services import xp_ledger
from app.services.leaderboard import weekly_xp


def auth(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


async def family_with_child(client, signup_body, email="xp@example.com"):
    parent = (await client.post("/auth/signup", json=signup_body(email))).json()
    learner = (await client.post("/learners", headers=auth(parent), json={"displayName": "Mia"})).json()
    child = (await client.post(f"/auth/switch/{learner['id']}", headers=auth(parent))).json()
    return parent, learner["id"], child


def counter(op: str, learner: str, device: str, total: int, days: dict, rev=0, **extra) -> dict:
    return {
        "opId": op,
        "kind": "xpDevice",
        "key": f"{learner}:{device}",
        "learnerId": learner,
        "body": {"total": total, "days": days, **extra},
        "baseRev": rev,
    }


def progress(op: str, learner: str, xp: int, rev=0, **extra) -> dict:
    return {
        "opId": op,
        "kind": "progress",
        "key": learner,
        "learnerId": learner,
        "body": {"xp": xp, "streakDays": 2, **extra},
        "baseRev": rev,
    }


async def push(client, headers, *mutations):
    r = await client.post("/sync/push", json={"mutations": list(mutations)}, headers=headers)
    assert r.status_code == 200, r.text
    return r.json()


async def doc(client, headers, kind: str, key: str) -> dict:
    docs = (await client.get("/sync/changes?since=0&limit=500", headers=headers)).json()["docs"]
    return next(d for d in docs if d["kind"] == kind and d["key"] == key)


def test_a_counter_copy_only_ever_grows():
    old = {"total": 50, "days": {"2026-12-01": 30, "2026-11-30": 20}}
    new = {"total": 40, "days": {"2026-12-01": 25, "2026-12-02": 10}}
    assert xp_ledger.merge_counter(old, new) == {
        "total": 50,
        "days": {"2026-11-30": 20, "2026-12-01": 30, "2026-12-02": 10},
    }


async def test_two_devices_offline_add_up_instead_of_cancelling(client, signup_body):
    """The bug: phone +50 and tablet +30 offline used to sync to max(), losing 30."""
    parent, mia, child = await family_with_child(client, signup_body)
    await push(client, auth(child), progress("p0", mia, 1000))

    # Both devices played offline, then reconnect in turn.
    await push(client, auth(child), counter("c1", mia, "phone", 50, {"2026-12-01": 50}, legacyXp=1000))
    await push(client, auth(child), counter("c2", mia, "tablet", 30, {"2026-12-01": 30}, legacyXp=1000))

    assert (await doc(client, auth(child), "progress", mia))["body"]["xp"] == 1080
    assert (await doc(client, auth(child), "xpBaseline", mia))["body"]["xp"] == 1000


async def test_a_resent_or_stale_counter_never_doubles_or_loses(client, signup_body):
    _, mia, child = await family_with_child(client, signup_body)
    await push(client, auth(child), progress("p0", mia, 0))
    await push(client, auth(child), counter("c1", mia, "phone", 40, {"2026-12-01": 40}))
    # The same upload replayed on a bad connection, then an older copy from before.
    await push(client, auth(child), counter("c2", mia, "phone", 40, {"2026-12-01": 40}))
    result = await push(client, auth(child), counter("c3", mia, "phone", 10, {"2026-12-01": 10}))

    assert result["conflicts"] == [], "a device's own counter merges rather than conflicting"
    assert (await doc(client, auth(child), "progress", mia))["body"]["xp"] == 40


async def test_no_child_goes_down_when_counters_start(client, signup_body):
    """A device that never synced its old total brings it along as legacyXp."""
    _, mia, child = await family_with_child(client, signup_body)
    await push(client, auth(child), progress("p0", mia, 700))
    await push(client, auth(child), counter("c1", mia, "tablet", 0, {}, legacyXp=900))
    assert (await doc(client, auth(child), "progress", mia))["body"]["xp"] == 900


async def test_the_server_sum_replaces_a_new_devices_xp_copy(client, signup_body):
    _, mia, child = await family_with_child(client, signup_body)
    await push(client, auth(child), progress("p0", mia, 100))
    await push(client, auth(child), counter("c1", mia, "phone", 20, {"2026-12-01": 20}, legacyXp=100))
    # A device whose display copy is behind (or ahead) of the real sum.
    await push(client, auth(child), progress("p1", mia, 5, xpLedger=True))
    body = (await doc(client, auth(child), "progress", mia))["body"]
    assert body["xp"] == 120
    assert body["streakDays"] == 2, "the rest of the record is the device's, as before"


async def test_an_old_app_build_keeps_xp_it_never_sent_as_a_counter(client, signup_body):
    """A tablet still running the previous build sends a plain total."""
    _, mia, child = await family_with_child(client, signup_body)
    await push(client, auth(child), progress("p0", mia, 100))
    await push(client, auth(child), counter("c1", mia, "phone", 20, {"2026-12-01": 20}, legacyXp=100))
    await push(client, auth(child), progress("p1", mia, 150))  # old build: 100 + 50 it earned itself
    assert (await doc(client, auth(child), "progress", mia))["body"]["xp"] == 150

    # And the phone keeps earning on top of that.
    await push(client, auth(child), counter("c2", mia, "phone", 30, {"2026-12-01": 30}))
    assert (await doc(client, auth(child), "progress", mia))["body"]["xp"] == 160


async def test_nobody_writes_a_baseline_or_another_learners_counter(client, signup_body):
    _, mia, child = await family_with_child(client, signup_body)
    r = await client.post(
        "/sync/push",
        json={"mutations": [{"opId": "b", "kind": "xpBaseline", "key": mia, "body": {"xp": 99999}, "baseRev": 0}]},
        headers=auth(child),
    )
    assert r.status_code == 200, r.text
    assert r.json()["accepted"] == 0 and [x["code"] for x in r.json()["rejected"]] == ["forbidden"]
    r = await client.post(
        "/sync/push",
        json={"mutations": [counter("c", "l_someone_else", "phone", 500, {})]},
        headers=auth(child),
    )
    assert r.status_code == 200, r.text
    assert r.json()["accepted"] == 0 and [x["code"] for x in r.json()["rejected"]] == ["forbidden"]


async def test_the_weekly_board_counts_every_device_from_the_counters(client, db, signup_body):
    parent, mia, child = await family_with_child(client, signup_body)
    await push(client, auth(child), progress("p0", mia, 0))
    await push(client, auth(child), counter("c1", mia, "phone", 70, {"2026-11-30": 20, "2026-12-01": 50}))
    await push(client, auth(child), counter("c2", mia, "tablet", 15, {"2026-12-01": 15}))
    subject = (parent["familyId"], mia)
    scores = await weekly_xp(db, [subject], date(2026, 11, 30), date(2026, 12, 6))
    assert scores[subject] == 85


async def test_a_device_whose_old_total_already_held_counters_adds_nothing(client, signup_body):
    """A tablet on the old build pulled the new total (with the phone's counter in
    it), then updated: its frozen legacyXp must not count the phone twice."""
    _, mia, child = await family_with_child(client, signup_body)
    await push(client, auth(child), progress("p0", mia, 1000))
    await push(client, auth(child), counter("c1", mia, "phone", 50, {"2026-12-01": 50}, legacyXp=1000))
    await push(client, auth(child), counter("c2", mia, "tablet", 5, {"2026-12-01": 5}, legacyXp=1050))
    assert (await doc(client, auth(child), "progress", mia))["body"]["xp"] == 1055
