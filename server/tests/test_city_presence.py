from datetime import timedelta
from uuid import uuid4

import pytest
from test_buddies import auth, connect, family_with_child, two_learners

from app.errors import Conflict
from app.services.city_presence import AWAY_SECONDS, ENTRY_SECONDS, CityPresence
from app.settings import settings


async def command(client, tokens, action, **values):
    return await client.post(
        "/presence", headers=auth(tokens), json={"version": 1, "action": action, **values}
    )


async def snapshot(client, tokens, generation):
    return await client.get(
        "/presence", headers={**auth(tokens), "X-City-Session": generation}
    )


@pytest.fixture
def demo(monkeypatch):
    def enable(first, second):
        monkeypatch.setattr(settings(), "city_presence_enabled", True)
        monkeypatch.setattr(settings(), "city_presence_demo_pair", f"{first[1]['id']},{second[1]['id']}")

    return enable


async def test_buddies_see_only_the_current_trip_and_confirmed_entry(client, signup_body, demo):
    first, second = await two_learners(client, signup_body)
    _, relationship = await connect(client, first, second)
    demo(first, second)
    a, b = first[2], second[2]
    a_gen = (await command(client, a, "join")).json()["generation"]
    b_gen = (await command(client, b, "join")).json()["generation"]
    peers = await snapshot(client, a, a_gen)
    assert peers.headers["cache-control"] == "no-store"
    assert [friend["generation"] for friend in peers.json()["friends"]] == [b_gen]

    for sequence, state, place in [
        (1, "walking", "school"),
        (2, "walking", "shop"),
        (1, "arrived", "school"),
        (3, "idle", None),
        (4, "arrived", "shop"),
        (5, "entered", "shop"),
    ]:
        updated = await command(
            client, a, "update", generation=a_gen, sequence=sequence, state=state, place=place
        )
        assert updated.status_code == 204
        if sequence == 1 and state == "arrived":
            current = (await snapshot(client, b, b_gen)).json()["friends"][0]
            assert (current["generation"], current["revision"], current["place"]) == (a_gen, 2, "shop")

    assert (await command(client, a, "leave", generation=a_gen)).status_code == 204
    assert (await snapshot(client, b, b_gen)).json()["friends"] == [{
        "id": relationship["relationshipId"],
        "generation": a_gen,
        "revision": 5,
        "state": "entered",
        "place": "shop",
    }]

    new_gen = (await command(client, a, "join")).json()["generation"]
    assert new_gen != a_gen
    stale = await command(client, a, "leave", generation=a_gen)
    assert stale.json()["error"]["code"] == "presence_replaced"
    assert (await snapshot(client, b, b_gen)).json()["friends"][0]["generation"] == new_gen


@pytest.mark.parametrize("loss", ["remove", "block"])
async def test_ongoing_presence_denied_after_buddy_access_changes(client, signup_body, demo, loss):
    first, second = await two_learners(client, signup_body)
    _, relationship = await connect(client, first, second)
    demo(first, second)
    generation = (await command(client, second[2], "join")).json()["generation"]
    assert (await snapshot(client, second[2], generation)).status_code == 200

    path = f"/leaderboard/buddies/{first[1]['id']}/{relationship['relationshipId']}"
    if loss == "block":
        response = await client.post(f"{path}/block", headers=auth(first[0]))
    else:
        response = await client.delete(path, headers=auth(first[0]))
    assert response.status_code == 204
    assert (await snapshot(client, second[2], generation)).status_code == 404
    assert (await command(client, first[2], "join")).status_code == 404


async def test_only_the_configured_active_learners_can_join(client, db, signup_body, demo, monkeypatch):
    first, second = await two_learners(client, signup_body)
    outsider = await family_with_child(client, signup_body, "third@example.com", "Lee")
    await connect(client, first, second)
    assert (await command(client, first[2], "join")).status_code == 404
    demo(first, second)
    assert (await command(client, outsider[2], "join")).status_code == 404
    assert (await command(client, first[0], "join", learnerId=first[1]["id"])).status_code == 404
    assert (await command(client, first[2], "join", learnerId=second[1]["id"])).status_code == 400
    assert (await snapshot(client, first[2], str(uuid4()))).status_code == 409
    large = await client.post("/presence", headers=auth(first[2]), content="x" * 1025)
    assert large.status_code == 413
    gen = (await command(client, first[2], "join")).json()["generation"]
    invalid = await command(client, first[2], "update", generation=gen, sequence=1, state="walking", place="library")
    assert invalid.status_code == 400

    other = (await command(client, second[2], "join")).json()["generation"]
    await db.devices.update_one({"_id": first[2]["deviceId"]}, {"$set": {"revokedAt": True}})
    assert (await snapshot(client, first[2], gen)).status_code == 404
    assert (await snapshot(client, second[2], other)).json()["friends"] == []

    monkeypatch.setattr(settings(), "access_ttl_minutes", -1)
    expired = (await client.post(f"/auth/switch/{second[1]['id']}", headers=auth(second[0]))).json()
    assert (await command(client, expired, "join")).json()["error"]["code"] == "token_expired"


def test_lease_renews_expires_and_can_rejoin_after_restart():
    moment = timedelta(0)
    store = CityPresence(lambda: moment.total_seconds())
    lease = store.join("one", "device", 60)
    moment += timedelta(seconds=AWAY_SECONDS)
    assert store.is_away(lease)
    moment += timedelta(seconds=58 - AWAY_SECONDS)
    store.renew(lease, 60)
    assert not store.is_away(lease)
    moment += timedelta(seconds=58)
    assert store.find("one") is lease

    store.update(lease, 1, "entered", "shop", 60)
    store.leave(lease)
    assert store.find("one") is lease
    moment += timedelta(seconds=ENTRY_SECONDS)
    assert store.find("one") is None
    for empty in (store, CityPresence()):
        with pytest.raises(Conflict) as error:
            empty.owned("one", "device", lease.generation)
        assert error.value.code == "presence_rejoin"
