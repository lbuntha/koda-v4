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
