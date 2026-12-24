import pytest
from test_buddies import auth, connect, family_with_child, two_learners

from app.settings import settings

PATH = "/online-presence"


def prefs(learner):
    return f"{PATH}/settings/{learner['id']}"


async def share(client, family, *, presence=True, activity=True):
    parent, learner, _ = family
    result = await client.patch(prefs(learner), headers=auth(parent), json={"presence": presence, "activity": activity})
    assert result.status_code == 200, result.text
    return result.json()


async def post(client, account, action, **values):
    return await client.post(PATH, headers=auth(account), json={"version": 1, "action": action, **values})


async def join(client, account):
    result = await post(client, account, "join")
    assert result.status_code == 200, result.text
    return result.json()["generation"]


async def poll(client, account, generation):
    return await client.get(PATH, headers={**auth(account), "X-City-Session": generation})


async def guests(client, account, generation):
    result = await poll(client, account, generation)
    assert result.status_code == 200, result.text
    return result.json()["friends"]


async def test_rollout_starts_private_and_only_decision_makers_may_change_settings(client, signup_body, monkeypatch):
    first, second = await two_learners(client, signup_body)
    adult, learner, child = first
    assert (await client.get(f"{PATH}/availability")).json() == {"enabled": False}
    assert (await client.get(prefs(learner), headers=auth(adult))).status_code == 404
    monkeypatch.setattr(settings(), "online_presence_enabled", True)
    assert (await client.get(prefs(learner), headers=auth(adult))).json() == {"presence": False, "activity": False}
    assert (await post(client, child, "join")).json()["error"]["code"] == "presence_opted_out"
    body = {"presence": True, "activity": True}
    assert (await client.patch(prefs(learner), headers=auth(child), json=body)).status_code == 403
    assert (await client.patch(prefs(learner), headers=auth(second[0]), json=body)).status_code == 404
    assert await share(client, first, presence=False) == {"presence": False, "activity": False}

    student = (await client.post("/auth/signup", json={**signup_body("solo@example.com"), "accountType": "student"})).json()
    me = (await client.get("/auth/me", headers=auth(student))).json()
    result = await client.patch(f"{PATH}/settings/{me['learnerId']}", headers=auth(student), json=body)
    assert result.json() == body


async def test_only_mutually_opted_in_buddies_see_approved_identity_and_activity(client, db, signup_body, monkeypatch):
    monkeypatch.setattr(settings(), "online_presence_enabled", True)
    first, second = await two_learners(client, signup_body)
    unrelated = await family_with_child(client, signup_body, "outside@example.com", "Third")
    _, relationship = await connect(client, first, second)
    a, b = first[2], second[2]
    await share(client, first)
    ag = await join(client, a)
    assert await guests(client, a, ag) == []
    await share(client, second, activity=False)
    await share(client, unrelated)
    bg = await join(client, b)
    cg = await join(client, unrelated[2])
    assert await guests(client, unrelated[2], cg) == []

    async def update(account, generation, sequence, state, **values):
        result = await post(client, account, "update", generation=generation, sequence=sequence, state=state, **values)
        assert result.status_code == 204, result.text

    await update(a, ag, 1, "walking", place="school")
    assert (await guests(client, b, bg))[0]["state"] == "online"
    await update(b, bg, 1, "entered", place="shop")
    assert (await guests(client, a, ag))[0]["state"] == "online"

    await share(client, second)
    assert (await poll(client, b, bg)).json()["error"]["code"] == "presence_rejoin"
    bg = await join(client, b)
    walking = (await guests(client, b, bg))[0]
    assert walking["state"] == "walking"
    assert walking["place"] == "school"
    assert "nickname" not in walking and "avatarSeed" not in walking
    await db.leaderboard_privacy.insert_one({
        "_id": first[1]["id"], "familyId": first[0]["familyId"],
        "sharingEnabled": True, "nickname": "Mango",
    })
    await update(a, ag, 2, "entered", place="school")
    entered = (await guests(client, b, bg))[0]
    assert (entered["id"], entered["state"], entered["nickname"]) == (relationship["relationshipId"], "entered", "Mango")
    assert entered["avatarSeed"].startswith("a_")

    await update(a, ag, 3, "online")
    generic = (await guests(client, b, bg))[0]
    assert generic["state"] == "online" and generic["away"] is False and "place" not in generic
    await share(client, first, activity=False)
    assert await guests(client, b, bg) == []
    ag = await join(client, a)
    assert (await guests(client, b, bg))[0]["state"] == "online"

    await share(client, first, presence=False)
    assert await guests(client, b, bg) == []
    assert (await poll(client, a, ag)).json()["error"]["code"] == "presence_opted_out"


async def test_away_clears_street_activity_even_if_a_poll_was_in_flight(client, signup_body, monkeypatch):
    monkeypatch.setattr(settings(), "online_presence_enabled", True)
    first, second = await two_learners(client, signup_body)
    await connect(client, first, second)
    await share(client, first)
    await share(client, second)
    a, b = first[2], second[2]
    ag, bg = await join(client, a), await join(client, b)
    walking = await post(client, a, "update", generation=ag, sequence=1, state="walking", place="school")
    assert walking.status_code == 204
    assert (await guests(client, b, bg))[0]["place"] == "school"

    away = await post(client, a, "away", generation=ag, sequence=2)
    assert away.status_code == 204
    assert (await poll(client, a, ag)).status_code == 200
    hidden = (await guests(client, b, bg))[0]
    assert hidden["away"] is True and hidden["state"] == "online" and "place" not in hidden

    arrived = await post(client, a, "update", generation=ag, sequence=1, state="arrived", place="school")
    assert arrived.status_code == 204
    assert (await guests(client, b, bg))[0]["away"] is True

    back = await post(client, a, "update", generation=ag, sequence=3, state="idle")
    assert back.status_code == 204
    returned = (await guests(client, b, bg))[0]
    assert returned["away"] is False and returned["state"] == "idle"


@pytest.mark.parametrize("operation", ["block", "remove"])
async def test_relationship_withdrawal_clears_both_rosters_on_next_poll(client, signup_body, monkeypatch, operation):
    monkeypatch.setattr(settings(), "online_presence_enabled", True)
    first, second = await two_learners(client, signup_body)
    _, relationship = await connect(client, first, second)
    await share(client, first)
    await share(client, second)
    a, b = first[2], second[2]
    ag, bg = await join(client, a), await join(client, b)
    assert len(await guests(client, a, ag)) == 1
    path = f"/leaderboard/buddies/{first[1]['id']}/{relationship['relationshipId']}"
    if operation == "block":
        result = await client.post(f"{path}/block", headers=auth(first[0]))
    else:
        result = await client.delete(path, headers=auth(first[0]))
    assert result.status_code == 204
    assert await guests(client, a, ag) == []
    assert await guests(client, b, bg) == []


async def test_street_appearance_requires_identity_activity_and_owned_cosmetics(client, db, signup_body, monkeypatch):
    monkeypatch.setattr(settings(), "online_presence_enabled", True)
    first, second = await two_learners(client, signup_body)
    await connect(client, first, second)
    await share(client, first)
    await share(client, second)
    a, b = first[2], second[2]
    ag, bg = await join(client, a), await join(client, b)
    learner, family = first[1]["id"], first[0]["familyId"]
    await db.defaults.update_one({"_id": "shop"}, {"$set": {"value": {"items": [
        {"id": "cap", "kind": "hat"}, {"id": "boots", "kind": "shoes"},
    ]}}}, upsert=True)
    await db.docs.insert_one({
        "familyId": family, "key": f"{learner}:shop", "kind": "coinDevice", "body": {"items": {"cap": 1}},
    })
    payload = {"generation": ag, "sequence": 1, "state": "walking", "place": "school"}
    closed = await post(client, a, "update", generation=ag, sequence=1, state="entered", place="ai")
    assert closed.status_code == 400
    bad = await post(client, a, "update", **payload, appearance={"avatar": "unknown", "items": []})
    assert bad.status_code == 400
    look = {"avatar": "fox", "items": ["cap", "boots", "unknown"]}
    assert (await post(client, a, "update", **payload, appearance=look)).status_code == 204
    assert "appearance" not in (await guests(client, b, bg))[0]
    await db.leaderboard_privacy.insert_one({"_id": learner, "familyId": family, "sharingEnabled": True})
    assert (await guests(client, b, bg))[0]["appearance"] == {"avatar": "fox", "items": ["cap"]}
    await post(client, a, "update", generation=ag, sequence=2, state="entered", place="library")
    visit = (await guests(client, b, bg))[0]
    assert visit["place"] == "library" and "appearance" not in visit
    await post(client, a, "update", generation=ag, sequence=3, state="online")
    assert "appearance" not in (await guests(client, b, bg))[0]


async def test_a_library_seat_and_look_reach_only_buddies_who_share_activity(client, db, signup_body, monkeypatch):
    monkeypatch.setattr(settings(), "online_presence_enabled", True)
    first, second = await two_learners(client, signup_body)
    await connect(client, first, second)
    await share(client, first)
    await share(client, second)
    a, b = first[2], second[2]
    ag, bg = await join(client, a), await join(client, b)
    learner, family = first[1]["id"], first[0]["familyId"]
    await db.leaderboard_privacy.insert_one({"_id": learner, "familyId": family, "sharingEnabled": True})
    look = {"avatar": "fox", "items": []}
    here = {"generation": ag, "state": "entered", "place": "library"}
    for wrong in ({**here, "place": "school", "spot": "tree"}, {**here, "spot": "roof"}, {**here, "place": "school", "appearance": look}):
        assert (await post(client, a, "update", sequence=1, **wrong)).status_code == 400
    assert (await post(client, a, "update", sequence=1, **here, spot="tree", appearance=look)).status_code == 204
    seen = (await guests(client, b, bg))[0]
    assert (seen["place"], seen["spot"], seen["appearance"]) == ("library", "tree", look)
    # Standing up again, then going home, leaves no seat behind.
    await post(client, a, "update", sequence=2, **here, appearance=look)
    assert "spot" not in (await guests(client, b, bg))[0]
    await post(client, a, "update", sequence=3, **here, spot="sofa")
    await share(client, second, activity=False)
    bg = await join(client, b)
    hidden = (await guests(client, b, bg))[0]
    assert hidden["state"] == "online" and not {"place", "spot", "appearance"} & set(hidden)


async def test_a_shop_stand_and_look_reach_buddies_and_only_shop_stands_are_allowed(client, db, signup_body, monkeypatch):
    monkeypatch.setattr(settings(), "online_presence_enabled", True)
    first, second = await two_learners(client, signup_body)
    await connect(client, first, second)
    await share(client, first)
    await share(client, second)
    a, b = first[2], second[2]
    ag, bg = await join(client, a), await join(client, b)
    await db.leaderboard_privacy.insert_one({"_id": first[1]["id"], "familyId": first[0]["familyId"], "sharingEnabled": True})
    look = {"avatar": "fox", "items": []}
    here = {"generation": ag, "state": "entered", "place": "shop"}
    for wrong in ({**here, "spot": "tree"}, {**here, "place": "library", "spot": "hat"}):
        assert (await post(client, a, "update", sequence=1, **wrong)).status_code == 400
    assert (await post(client, a, "update", sequence=1, **here, spot="hat", appearance=look)).status_code == 204
    seen = (await guests(client, b, bg))[0]
    assert (seen["place"], seen["spot"], seen["appearance"]) == ("shop", "hat", look)


async def test_availability_gives_admin_set_check_gaps(client, db, monkeypatch):
    monkeypatch.setattr(settings(), "online_presence_enabled", True)
    assert (await client.get(f"{PATH}/availability")).json() == {
        "enabled": True, "city": 1, "outside": 15, "sharingOff": 300,
    }
    await db.system_settings.update_one(
        {"settingId": "presence.outsideSeconds"}, {"$set": {"value": "30"}}, upsert=True,
    )
    assert (await client.get(f"{PATH}/availability")).json()["outside"] == 30


async def test_turning_sharing_on_works_at_once_despite_the_remembered_refusal(client, signup_body, monkeypatch):
    monkeypatch.setattr(settings(), "online_presence_enabled", True)
    first, second = await two_learners(client, signup_body)
    await connect(client, first, second)
    child = first[2]
    assert (await post(client, child, "join")).json()["error"]["code"] == "presence_opted_out"
    await share(client, first)
    assert (await post(client, child, "join")).status_code == 200
