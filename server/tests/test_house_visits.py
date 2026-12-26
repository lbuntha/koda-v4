from test_buddies import auth, connect, two_learners
from test_online_presence import share

from app.services.house_visits import HouseVisits
from app.settings import settings

PATH = "/house-visits"
STYLE = {"look": "khmer", "paint": {"living": "pink"}, "off": ["bath"], "put": {}}


async def ready(client, db, signup_body, monkeypatch, *, house=True):
    monkeypatch.setattr(settings(), "online_presence_enabled", True)
    await db.system_settings.update_one({"settingId": "world.house"}, {"$set": {"value": house}}, upsert=True)
    first, second = await two_learners(client, signup_body)
    _, relationship = await connect(client, first, second)
    await share(client, first)
    await share(client, second)
    return first, second, relationship


async def post(client, account, path, **body):
    return await client.post(f"{PATH}/{path}", headers=auth(account), json=body)


async def link(db):
    return (await db.buddy_relationships.find_one({"status": "accepted"}))["_id"]


async def test_a_friend_knocks_and_goes_in_only_when_let_in(client, db, signup_body, monkeypatch):
    first, second, _ = await ready(client, db, signup_body, monkeypatch)
    host, guest, rel = first[2], second[2], await link(db)
    # Nobody home: nothing of the house is shown.
    assert (await post(client, guest, "visit", friend=rel)).json() == {"state": "out"}
    assert (await post(client, host, "home", style=STYLE)).json() == {"guests": []}
    seen = (await post(client, guest, "visit", friend=rel, room="living", act={"n": 1, "kind": "wave"})).json()
    assert seen["state"] == "knocking"
    assert seen["house"] == {"style": STYLE, "built": ["bedroom"], "have": []}
    at_door = (await post(client, host, "home", style=STYLE, room="living")).json()["guests"]
    # Still outside, whatever the phone said; no name before the family approved one.
    assert at_door == [{"id": rel, "state": "knocking", "room": None, "act": {"n": 1, "kind": "wave"}}]
    assert (await post(client, host, "answer", friend=rel, allow=True)).status_code == 204
    seen = (await post(client, guest, "visit", friend=rel, room="living", appearance={"avatar": "fox", "items": []})).json()
    assert seen["state"] == "in" and seen["host"]["room"] == "living"
    await db.leaderboard_privacy.insert_one({
        "_id": second[1]["id"], "familyId": second[0]["familyId"], "sharingEnabled": True, "nickname": "Dara",
    })
    inside = (await post(client, host, "home", style=STYLE)).json()["guests"][0]
    assert (inside["state"], inside["room"], inside["nickname"], inside["appearance"]["avatar"]) == ("in", "living", "Dara", "fox")
    # Time to go home: they are out, and cannot ring again at once.
    await post(client, host, "answer", friend=rel, allow=False)
    assert (await post(client, guest, "visit", friend=rel)).json()["state"] == "no"
    await post(client, guest, "leave")
    assert (await post(client, guest, "visit", friend=rel)).json()["state"] == "no"
    assert (await post(client, host, "home", style=STYLE)).json() == {"guests": []}


async def test_the_house_shows_only_rooms_the_server_sold(client, db, signup_body, monkeypatch):
    first, second, _ = await ready(client, db, signup_body, monkeypatch)
    rel = await link(db)
    await db.docs.insert_one({
        "familyId": first[0]["familyId"], "key": f"{first[1]['id']}:shop", "kind": "coinDevice",
        "body": {"items": {"house-living": 1, "house-guest": 1, "room-bed-khmer": 1}},
    })
    await post(client, first[2], "home", style=STYLE)
    house = (await post(client, second[2], "visit", friend=rel)).json()["house"]
    # A guest room without the study below it does not stand.
    assert house["built"] == ["bedroom", "living"]
    assert house["have"] == ["bed:khmer"]


async def test_only_sharing_buddies_with_the_switch_on(client, db, signup_body, monkeypatch):
    first, second, _ = await ready(client, db, signup_body, monkeypatch)
    host, guest, rel = first[2], second[2], await link(db)
    await post(client, host, "home", style=STYLE)
    assert (await post(client, guest, "visit", friend="somebody-else")).status_code == 404
    assert (await post(client, host, "home", style={**STYLE, "look": "Hello there"})).status_code == 422
    assert (await post(client, guest, "visit", friend=rel)).json()["state"] == "knocking"
    await share(client, first, activity=False)
    assert (await post(client, guest, "visit", friend=rel)).status_code == 404
    await share(client, first)
    await share(client, second, activity=False)
    assert (await post(client, guest, "visit", friend=rel)).status_code == 403
    await share(client, second)
    await db.buddy_relationships.update_one({"_id": rel}, {"$set": {"status": "removed"}})
    assert (await post(client, guest, "visit", friend=rel)).status_code == 404
    await db.system_settings.update_one({"settingId": "world.house"}, {"$set": {"value": False}})
    assert (await post(client, host, "home", style=STYLE)).status_code == 404


def test_a_quiet_phone_ends_the_visit_and_a_small_house_gets_full():
    now = [0.0]
    store = HouseVisits(lambda: now[0])
    store.home("host")
    for i in range(4):
        store.visit(f"g{i}", "host", f"r{i}")
        store.answer("host", f"r{i}", True)
    assert [v.state for v in store.guests("host").values()] == ["in", "in", "in", "knocking"]
    now[0] = 8
    store.home("host")
    store.visit("g1", "host", "r1")
    now[0] = 12
    store.sweep()
    assert list(store.guests("host")) == ["g1"]
    # The host leaves: nobody stays behind in an empty house.
    store.leave("host")
    assert store.visit("g1", "host", "r1") is None and not store.visits
