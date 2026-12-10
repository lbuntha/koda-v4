"""Buddies share a picture they bought: the buddy buys their own copy at the sharer's discount."""

from tests.test_buddies import connect
from tests.test_buddies import family_with_child as family
from tests.test_coin_ledger import DAY, auth, push, wallet


async def coins(client, who, earned=2000):
    _, learner, child = who
    await push(client, auth(child), wallet("e" + learner["id"], learner["id"], "phone", {"earned": earned, "spent": 0, "days": {DAY: 100}}))


async def sell_robots(db, *art_ids, price=250, extra=None):
    for art in art_ids or ("lab-robot",):
        await db.art_images.insert_one({"id": art, "category": "shop-lab"})
    await db.defaults.insert_one(
        {"_id": "shop", "value": {"collections": [{"id": "c", "category": "shop-lab", "kind": "avatar", "price": price}], **(extra or {})}}
    )


async def buddies(client, signup_body):
    mia = await family(client, signup_body, "mia@example.com", "Mia")
    sam = await family(client, signup_body, "sam@example.com", "Sam")
    _, accepted = await connect(client, mia, sam)
    return mia, sam, accepted["relationshipId"]


async def buy(client, who, item, share=None):
    _, learner, child = who
    body = {"learnerId": learner["id"], "itemId": item, **({"shareId": share} if share else {})}
    return await client.post("/shop/buy", json=body, headers=auth(child))


async def share(client, who, rel, item="art:lab-robot", discount=50):
    _, learner, child = who
    body = {"learnerId": learner["id"], "relationshipId": rel, "itemId": item, "discount": discount}
    return await client.post("/shop/shares", json=body, headers=auth(child))


async def shares(client, who):
    _, learner, child = who
    r = await client.get(f"/shop/shares/{learner['id']}", headers=auth(child))
    assert r.status_code == 200, r.text
    return r.json()


def code(r):
    return r.json()["error"]["code"]


async def test_a_child_shares_a_bought_picture_with_a_buddy(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    assert (await buy(client, mia, "art:lab-robot")).status_code == 200
    r = await share(client, mia, rel)
    assert r.status_code == 201, r.text
    offers = (await shares(client, sam))["offers"]
    assert [(o["itemId"], o["discount"]) for o in offers] == [("art:lab-robot", 50)]
    assert offers[0]["from"] == {"nickname": None, "avatarSeed": None}
    assert [(m["itemId"], m["relationshipId"]) for m in (await shares(client, mia))["mine"]] == [("art:lab-robot", rel)]


async def test_cannot_share_what_you_did_not_buy(client, signup_body, db):
    mia, _, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    assert code(await share(client, mia, rel)) == "not_yours"
    assert (await buy(client, mia, "frame-violet")).status_code == 200
    assert code(await share(client, mia, rel, item="frame-violet")) == "not_shareable"
    assert (await buy(client, mia, "art:lab-robot")).status_code == 200
    assert (await share(client, mia, rel, discount=30)).status_code in (409, 422)


async def test_only_buddies_and_not_blocked(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await buy(client, mia, "art:lab-robot")
    assert code(await share(client, mia, "bud_nobody")) == "not_buddies"
    assert (await share(client, mia, rel)).status_code == 201
    parent, learner, _ = mia
    r = await client.post(f"/leaderboard/buddies/{learner['id']}/{rel}/block", headers=auth(parent))
    assert r.status_code == 204, r.text
    assert (await shares(client, sam))["offers"] == []


async def test_ten_open_shares_at_most_and_resend_replaces(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    pics = [f"bot-{i}" for i in range(11)]
    await sell_robots(db, *pics, price=10)
    await coins(client, mia)
    for p in pics:
        assert (await buy(client, mia, f"art:{p}")).status_code == 200
    for p in pics[:10]:
        assert (await share(client, mia, rel, item=f"art:{p}")).status_code == 201
    assert code(await share(client, mia, rel, item="art:bot-10")) == "too_many"
    assert (await share(client, mia, rel, item="art:bot-0", discount=100)).status_code == 201
    offers = {o["itemId"]: o["discount"] for o in (await shares(client, sam))["offers"]}
    assert len(offers) == 10 and offers["art:bot-0"] == 100


async def test_sharing_switch_off(client, signup_body, db):
    mia, _, rel = await buddies(client, signup_body)
    await sell_robots(db, extra={"share": {"enabled": False}})
    await coins(client, mia)
    await buy(client, mia, "art:lab-robot")
    assert code(await share(client, mia, rel)) == "sharing_off"


async def test_sharer_cancels(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await buy(client, mia, "art:lab-robot")
    shared = (await share(client, mia, rel)).json()
    _, sam_learner, sam_child = sam
    r = await client.delete(f"/shop/shares/{sam_learner['id']}/{shared['id']}", headers=auth(sam_child))
    assert r.status_code == 404
    _, mia_learner, mia_child = mia
    r = await client.delete(f"/shop/shares/{mia_learner['id']}/{shared['id']}", headers=auth(mia_child))
    assert r.status_code == 204
    assert (await shares(client, sam))["offers"] == []


async def record(client, who):
    _, learner, child = who
    docs = (await client.get("/sync/changes?since=0&limit=500", headers=auth(child))).json()["docs"]
    return next(d for d in docs if d["kind"] == "coinDevice" and d["key"] == f"{learner['id']}:shop")["body"]


async def test_buying_through_a_share_pays_the_discount(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await coins(client, sam)
    await buy(client, mia, "art:lab-robot")
    shared = (await share(client, mia, rel)).json()
    r = await buy(client, sam, "art:lab-robot", share=shared["id"])
    assert r.status_code == 200, r.text
    assert r.json()["price"] == 125 and (await record(client, sam))["spent"] == 125
    assert (await db.shop_shares.find_one({"_id": shared["id"]}))["usedAt"] is not None
    assert (await shares(client, sam))["offers"] == []


async def test_a_used_share_is_gone(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db, "a", "b")
    await coins(client, mia)
    await coins(client, sam)
    await buy(client, mia, "art:a")
    shared = (await share(client, mia, rel, item="art:a")).json()
    assert (await buy(client, sam, "art:a", share=shared["id"])).status_code == 200
    assert code(await buy(client, sam, "art:b", share=shared["id"])) == "offer_gone"


async def test_a_gift_costs_nothing_and_cannot_be_passed_on(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await buy(client, mia, "art:lab-robot")
    shared = (await share(client, mia, rel, discount=100)).json()
    r = await buy(client, sam, "art:lab-robot", share=shared["id"])
    assert r.status_code == 200, r.text
    body = await record(client, sam)
    assert r.json()["price"] == 0 and body["spent"] == 0 and body["items"] == {"art:lab-robot": 1}
    assert body["history"][-1]["why"] == "gift" and body["history"][-1]["coins"] == 0
    assert code(await share(client, sam, rel)) == "not_yours"


async def test_price_changed_after_sharing(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await coins(client, sam)
    await buy(client, mia, "art:lab-robot")
    shared = (await share(client, mia, rel)).json()
    await db.defaults.update_one({"_id": "shop"}, {"$set": {"value.collections.0.price": 300}})
    assert (await buy(client, sam, "art:lab-robot", share=shared["id"])).json()["price"] == 150


async def test_blocked_buddies_cannot_use_an_old_share(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await coins(client, sam)
    await buy(client, mia, "art:lab-robot")
    shared = (await share(client, mia, rel)).json()
    parent, learner, _ = mia
    await client.post(f"/leaderboard/buddies/{learner['id']}/{rel}/block", headers=auth(parent))
    assert code(await buy(client, sam, "art:lab-robot", share=shared["id"])) == "not_buddies"


async def test_cannot_share_what_the_buddy_already_has(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await coins(client, sam)
    await buy(client, mia, "art:lab-robot")
    shared = (await share(client, mia, rel)).json()
    assert (await buy(client, sam, "art:lab-robot", share=shared["id"])).status_code == 200
    # Sending again would revive a used share that can never be used and only takes a slot.
    assert code(await share(client, mia, rel)) == "they_have_it"
    assert (await shares(client, mia))["mine"] == []


async def test_sharing_off_stops_old_offers(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await coins(client, sam)
    await buy(client, mia, "art:lab-robot")
    shared = (await share(client, mia, rel)).json()
    await db.defaults.update_one({"_id": "shop"}, {"$set": {"value.share": {"enabled": False}}})
    assert (await shares(client, sam))["offers"] == []
    assert code(await buy(client, sam, "art:lab-robot", share=shared["id"])) == "sharing_off"


async def test_a_share_does_not_unlock_a_free_picture(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await coins(client, sam)
    await buy(client, mia, "art:lab-robot")
    shared = (await share(client, mia, rel)).json()
    free = {"value.collections.0.pictures": {"lab-robot": {"price": 0}}, "value.collections.0.price": 0}
    await db.defaults.update_one({"_id": "shop"}, {"$set": free})
    r = await buy(client, sam, "art:lab-robot", share=shared["id"])
    assert r.status_code == 409 and code(r) == "free"


async def activity(client, who):
    _, learner, child = who
    r = await client.get(f"/shop/shares/{learner['id']}/activity", headers=auth(child))
    assert r.status_code == 200, r.text
    return r.json()["activity"]


async def test_activity_shows_both_sides_and_what_happened(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db, "lab-robot", "lab-owl")
    await coins(client, mia)
    await coins(client, sam)
    await buy(client, mia, "art:lab-robot")
    await buy(client, mia, "art:lab-owl")
    taken = (await share(client, mia, rel, "art:lab-robot", 100)).json()
    stopped = (await share(client, mia, rel, "art:lab-owl", 50)).json()
    _, mia_learner, mia_child = mia
    await client.delete(f"/shop/shares/{mia_learner['id']}/{stopped['id']}", headers=auth(mia_child))
    assert (await buy(client, sam, "art:lab-robot", taken["id"])).status_code == 200

    out = {a["itemId"]: a for a in await activity(client, mia)}
    assert out["art:lab-robot"] == {**out["art:lab-robot"], "direction": "out", "state": "taken", "discount": 100, "who": None}
    assert out["art:lab-owl"]["state"] == "stopped"
    got = await activity(client, sam)
    assert [(a["itemId"], a["direction"], a["state"]) for a in got] == [("art:lab-robot", "in", "taken")]


async def test_activity_names_a_buddy_only_when_they_share_their_name(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await buy(client, mia, "art:lab-robot")
    await share(client, mia, rel)
    _, sam_learner, _ = sam
    found = await db.buddy_relationships.find_one({"_id": rel})
    sam_family = next(x["familyId"] for x in found["participants"] if x["learnerId"] == sam_learner["id"])
    await db.leaderboard_privacy.insert_one({"_id": sam_learner["id"], "familyId": sam_family, "sharingEnabled": True, "nickname": "Sunny"})
    out = await activity(client, mia)
    assert out[0]["who"] == "Sunny" and out[0]["state"] == "waiting"
    old = await db.shop_shares.find_one({})
    await db.shop_shares.update_one({"_id": old["_id"]}, {"$set": {"createdAt": old["createdAt"].replace(year=old["createdAt"].year - 1)}})
    assert await activity(client, mia) == []


async def test_activity_says_when_the_buddy_got_it_another_way(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await coins(client, sam)
    await buy(client, mia, "art:lab-robot")
    await share(client, mia, rel)
    assert (await buy(client, sam, "art:lab-robot")).status_code == 200  # bought at full price, not through the share
    assert [a["state"] for a in await activity(client, mia)] == ["theyHave"]
    assert [a["state"] for a in await activity(client, sam)] == ["theyHave"]


async def test_the_buddy_is_told_once_under_their_own_bell(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await buy(client, mia, "art:lab-robot")
    assert (await share(client, mia, rel, discount=100)).status_code == 201
    # Sending again only changes the discount: no second notice.
    assert (await share(client, mia, rel, discount=50)).status_code == 201

    rows = await db.notifications.find({"kind": "shop.share"}).to_list(None)
    assert [(row["userId"], row["path"]) for row in rows] == [(f"learner:{sam[1]['id']}", "/shop/sharing")]
    # Named only by a nickname she shares: none here, so "A buddy", never "Mia".
    assert rows[0]["title"] == "A buddy shared a picture with you!"
    assert rows[0]["body"] == "It's a free gift. Open the Shop to take it."


async def test_a_share_sent_again_after_cancelling_tells_the_buddy_again(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await sell_robots(db)
    await coins(client, mia)
    await buy(client, mia, "art:lab-robot")
    sid = (await share(client, mia, rel)).json()["id"]
    _, learner, child = mia
    assert (await client.delete(f"/shop/shares/{learner['id']}/{sid}", headers=auth(child))).status_code in (200, 204)
    assert (await share(client, mia, rel, discount=25)).status_code == 201
    rows = await db.notifications.find({"kind": "shop.share"}, sort=[("createdAt", 1)]).to_list(None)
    assert [row["body"] for row in rows] == ["It's 50% off. Open the Shop to take it.", "It's 25% off. Open the Shop to take it."]
