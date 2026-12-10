"""Finishing a collection pays the owner's gift once, in the buy that finishes it or by a claim."""

import asyncio

from tests.test_shop_shares import buddies, buy, coins, record, share


async def gift_set(db, pictures=("a", "b"), gift=50, hidden=(), percent=None):
    for art in pictures:
        await db.art_images.insert_one({"id": art, "category": "shop-lab"})
    col = {"id": "c", "category": "shop-lab", "kind": "avatar", "price": 10, "pictures": {p: {"hidden": True} for p in hidden}}
    if gift is not None:
        col["gift"] = {"coins": gift, **({"percent": percent} if percent is not None else {})}
    await db.defaults.insert_one({"_id": "shop", "value": {"collections": [col]}})


async def claim(client, who):
    _, learner, child = who
    from tests.test_coin_ledger import auth

    r = await client.post("/shop/gifts/claim", json={"learnerId": learner["id"]}, headers=auth(child))
    assert r.status_code == 200, r.text
    return r.json()


async def test_finishing_a_set_pays_its_gift_once(client, signup_body, db):
    mia, _, _ = await buddies(client, signup_body)
    await gift_set(db)
    await coins(client, mia, earned=100)
    first = await buy(client, mia, "art:a")
    assert first.json()["gifts"] == []
    second = await buy(client, mia, "art:b")
    assert second.json()["gifts"] == [{"collection": "c", "coins": 50}]
    body = await record(client, mia)
    assert body["earned"] == 50 and body["gifts"]["c"]
    assert [e["why"] for e in body["history"]].count("collectionGift") == 1
    assert (await claim(client, mia))["gifts"] == []


async def test_a_buddys_free_gift_counts_towards_the_set(client, signup_body, db):
    # A gifted picture cannot be bought, so if it did not count the set could never be finished.
    mia, sam, rel = await buddies(client, signup_body)
    await gift_set(db)
    await coins(client, mia, earned=100)
    await coins(client, sam, earned=100)
    await buy(client, mia, "art:a")
    shared = (await share(client, mia, rel, item="art:a", discount=100)).json()
    await buy(client, sam, "art:a", share=shared["id"])
    assert (await buy(client, sam, "art:b")).json()["gifts"] == [{"collection": "c", "coins": 50}]


async def test_a_free_gift_that_finishes_the_set_pays_in_that_take(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await gift_set(db)
    await coins(client, mia, earned=100)
    await coins(client, sam, earned=100)
    await buy(client, mia, "art:a")
    await buy(client, sam, "art:b")
    shared = (await share(client, mia, rel, item="art:a", discount=100)).json()
    assert (await buy(client, sam, "art:a", share=shared["id"])).json()["gifts"] == [{"collection": "c", "coins": 50}]


async def test_a_discounted_share_still_counts(client, signup_body, db):
    mia, sam, rel = await buddies(client, signup_body)
    await gift_set(db)
    await coins(client, mia, earned=100)
    await coins(client, sam, earned=100)
    await buy(client, mia, "art:a")
    shared = (await share(client, mia, rel, item="art:a", discount=50)).json()
    await buy(client, sam, "art:a", share=shared["id"])
    assert (await buy(client, sam, "art:b")).json()["gifts"] == [{"collection": "c", "coins": 50}]


async def test_claim_pays_a_set_finished_before_the_gift(client, signup_body, db):
    mia, _, _ = await buddies(client, signup_body)
    await gift_set(db, gift=None)
    await coins(client, mia, earned=100)
    await buy(client, mia, "art:a")
    assert (await buy(client, mia, "art:b")).json()["gifts"] == []
    await db.defaults.update_one({"_id": "shop"}, {"$set": {"value.collections.0.gift": {"coins": 70}}})
    assert (await claim(client, mia))["gifts"] == [{"collection": "c", "coins": 70}]
    assert (await claim(client, mia))["gifts"] == []
    assert (await record(client, mia))["earned"] == 70


async def test_two_buys_finishing_at_once_pay_once(client, signup_body, db):
    mia, _, _ = await buddies(client, signup_body)
    await gift_set(db)
    await coins(client, mia, earned=100)
    a, b = await asyncio.gather(buy(client, mia, "art:a"), buy(client, mia, "art:b"))
    assert a.status_code == 200 and b.status_code == 200
    body = await record(client, mia)
    assert [e["why"] for e in body["history"]].count("collectionGift") == 1 and body["earned"] == 50


async def test_an_empty_or_hidden_set_never_pays(client, signup_body, db):
    mia, _, _ = await buddies(client, signup_body)
    await gift_set(db, pictures=("a", "b"), hidden=("a", "b"))
    await coins(client, mia, earned=100)
    assert (await claim(client, mia))["gifts"] == []


async def test_the_gift_comes_at_the_owners_share_of_the_set(client, signup_body, db):
    # 70 % of 8 rounds up to 6: the 6th picture opens the box, and only once.
    mia, _, _ = await buddies(client, signup_body)
    pics = tuple("abcdefgh")
    await gift_set(db, pictures=pics, percent=70)
    await coins(client, mia, earned=100)
    gifts = [(await buy(client, mia, f"art:{p}")).json()["gifts"] for p in pics]
    assert gifts[:5] == [[]] * 5
    assert gifts[5] == [{"collection": "c", "coins": 50}]
    assert gifts[6:] == [[], []]


async def test_a_lowered_share_pays_by_claim_when_the_child_already_has_enough(client, signup_body, db):
    mia, _, _ = await buddies(client, signup_body)
    await gift_set(db, pictures=("a", "b", "c", "d"))
    await coins(client, mia, earned=100)
    for p in "abc":
        assert (await buy(client, mia, f"art:{p}")).json()["gifts"] == []
    await db.defaults.update_one({"_id": "shop"}, {"$set": {"value.collections.0.gift.percent": 60}})
    assert (await claim(client, mia))["gifts"] == [{"collection": "c", "coins": 50}]


def test_the_share_is_kept_between_half_and_all():
    from app.services.shop import gift_needs

    assert gift_needs({"gift": {"coins": 5}}, 8) == 8
    assert gift_needs({"gift": {"coins": 5, "percent": 70}}, 8) == 6
    assert gift_needs({"gift": {"coins": 5, "percent": 60}}, 9) == 6
    assert gift_needs({"gift": {"coins": 5, "percent": 10}}, 8) == 4
    assert gift_needs({"gift": {"coins": 5, "percent": 500}}, 8) == 8
    assert gift_needs({"gift": {"coins": 5, "percent": 50}}, 1) == 1
