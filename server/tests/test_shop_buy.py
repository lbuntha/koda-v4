"""Buying is the server's: it counts every device's coins and records the spend itself."""

import asyncio

from tests.test_coin_ledger import DAY, auth, doc, family_with_child, push, wallet


async def rich(client, child, mia, earned=600, device="phone"):
    await push(client, auth(child), wallet("e", mia, device, {"earned": earned, "spent": 0, "days": {DAY: 100}}))


async def buy(client, headers, learner, item):
    return await client.post("/shop/buy", json={"learnerId": learner, "itemId": item}, headers=headers)


async def test_a_purchase_spends_on_the_servers_record(client, signup_body):
    _, mia, child = await family_with_child(client, signup_body)
    await rich(client, child, mia)
    r = await buy(client, auth(child), mia, "frame-violet")
    assert r.status_code == 200, r.text
    assert r.json()["price"] == 250 and r.json()["body"]["spent"] == 250
    record = await doc(client, auth(child), f"{mia}:shop")
    assert record["body"]["items"] == {"frame-violet": 1}
    assert record["body"]["history"][-1]["ref"] == "frame-violet"


async def test_refusals_short_owned_full_and_not_for_sale(client, signup_body):
    _, mia, child = await family_with_child(client, signup_body)
    r = await buy(client, auth(child), mia, "frame-rainbow")
    assert (r.status_code, r.json()["error"]["code"]) == (409, "short")
    await rich(client, child, mia, earned=2000)
    assert (await buy(client, auth(child), mia, "frame-sky")).status_code == 200
    assert (await buy(client, auth(child), mia, "frame-sky")).json()["error"]["code"] == "owned"
    assert (await buy(client, auth(child), mia, "streak-freeze")).status_code == 200
    assert (await buy(client, auth(child), mia, "streak-freeze")).status_code == 200
    assert (await buy(client, auth(child), mia, "streak-freeze")).json()["error"]["code"] == "full"
    assert (await buy(client, auth(child), mia, "art:nothing")).json()["error"]["code"] == "not_for_sale"


async def test_coins_spent_on_another_phone_count(client, signup_body):
    _, mia, child = await family_with_child(client, signup_body)
    await push(client, auth(child), wallet("e", mia, "phone", {"earned": 300, "spent": 0, "days": {DAY: 100}}))
    await push(client, auth(child), wallet("t", mia, "tablet", {"earned": 0, "spent": 200}))
    assert (await buy(client, auth(child), mia, "frame-rose")).json()["error"]["code"] == "short"


async def test_two_buys_at_once_cannot_spend_the_same_coins(client, signup_body):
    _, mia, child = await family_with_child(client, signup_body)
    await rich(client, child, mia, earned=300)
    a, b = await asyncio.gather(buy(client, auth(child), mia, "frame-violet"), buy(client, auth(child), mia, "frame-sky"))
    assert sorted([a.status_code, b.status_code]) == [200, 409]


async def test_no_device_writes_the_shop_record_and_no_child_buys_for_another(client, signup_body):
    parent, mia, child = await family_with_child(client, signup_body)
    r = await client.post(
        "/sync/push",
        json={"mutations": [wallet("x", mia, "shop", {"earned": 9999, "spent": 0})]},
        headers=auth(child),
    )
    assert r.status_code == 200, r.text
    assert r.json()["accepted"] == 0 and [x["code"] for x in r.json()["rejected"]] == ["forbidden"]
    _, stranger, _ = await family_with_child(client, signup_body, email="other@example.com")
    assert (await buy(client, auth(child), stranger, "frame-violet")).status_code == 404
    assert (await buy(client, auth(parent), stranger, "frame-violet")).status_code == 404


async def test_pictures_are_no_longer_sold_even_from_an_older_catalogue(client, signup_body, db):
    _, mia, child = await family_with_child(client, signup_body)
    await rich(client, child, mia)
    await db.art_images.insert_one({"id": "lab-robot", "category": "lab"})
    await db.defaults.insert_one({"_id": "shop", "value": {
        "collections": [{"id": "c", "category": "lab", "kind": "avatar", "price": 150}],
        "items": [{"id": "banner-fishing", "kind": "banner", "price": 300, "value": "fishing"}],
    }})
    for item in ("art:lab-robot", "banner-fishing"):
        assert (await buy(client, auth(child), mia, item)).json()["error"]["code"] == "not_for_sale"


async def test_no_freeze_for_sale_while_streaks_are_off(client, signup_body, db):
    _, mia, child = await family_with_child(client, signup_body)
    await rich(client, child, mia)
    await db.defaults.insert_one({"_id": "streak", "value": {"enabled": False}})
    r = await buy(client, auth(child), mia, "streak-freeze")
    assert r.json()["error"]["code"] == "not_for_sale"
    assert (await buy(client, auth(child), mia, "frame-violet")).status_code == 200


async def test_wardrobe_release_and_permanent_ownership(client, signup_body, db):
    _, mia, child = await family_with_child(client, signup_body)
    await rich(client, child, mia)
    items = [{"id": f"park-{kind}", "kind": kind, "price": 30, "hidden": True} for kind in ("hat", "glasses", "top", "pants", "shoes")]
    await db.defaults.update_one({"_id": "shop"}, {"$set": {"value.items": items}}, upsert=True)
    assert (await buy(client, auth(child), mia, "park-pants")).json()["error"]["code"] == "not_for_sale"
    for item in items:
        item["hidden"] = False
    await db.defaults.update_one({"_id": "shop"}, {"$set": {"value.items": items}})
    for item in items:
        assert (await buy(client, auth(child), mia, item["id"])).status_code == 200
        assert (await buy(client, auth(child), mia, item["id"])).json()["error"]["code"] == "owned"


async def test_furniture_is_kept_and_sold_even_from_a_catalogue_saved_before_it(client, signup_body, db):
    _, mia, child = await family_with_child(client, signup_body)
    await rich(client, child, mia, earned=1000)
    # The owner saved their shop before furniture existed: the shipped pieces are still for sale.
    frame = {"id": "frame-violet", "kind": "frame", "price": 250, "value": "violet"}
    await db.defaults.insert_one({"_id": "shop", "value": {"items": [frame]}})
    r = await buy(client, auth(child), mia, "room-bed-khmer")
    assert r.status_code == 200, r.text
    assert r.json()["price"] == 400
    assert (await buy(client, auth(child), mia, "room-bed-khmer")).json()["error"]["code"] == "owned"


async def test_the_owner_can_reprice_or_hide_a_piece(client, signup_body, db):
    _, mia, child = await family_with_child(client, signup_body)
    await rich(client, child, mia, earned=1000)
    await db.defaults.insert_one(
        {
            "_id": "shop",
            "value": {
                "items": [
                    {"id": "room-plant-space", "kind": "furniture", "price": 90, "value": "plant:space"},
                    {"id": "room-bed-space", "kind": "furniture", "price": 400, "value": "bed:space", "hidden": True},
                ]
            },
        }
    )
    assert (await buy(client, auth(child), mia, "room-plant-space")).json()["price"] == 90
    assert (await buy(client, auth(child), mia, "room-bed-space")).json()["error"]["code"] == "not_for_sale"


async def test_a_house_grows_in_order_once_each_and_at_the_owners_price(client, signup_body, db):
    _, mia, child = await family_with_child(client, signup_body)
    await rich(client, child, mia, earned=1000)
    # Saved before the house existed, with one room repriced since: every room is still for sale.
    study = {"id": "house-study", "kind": "house", "price": 90, "value": "study"}
    await db.defaults.insert_one({"_id": "shop", "value": {"items": [study]}})
    assert (await buy(client, auth(child), mia, "house-study")).json()["error"]["code"] == "room_first"
    r = await buy(client, auth(child), mia, "house-living")
    assert r.status_code == 200, r.text
    assert r.json()["price"] == 300
    assert (await buy(client, auth(child), mia, "house-living")).json()["error"]["code"] == "owned"
    assert (await buy(client, auth(child), mia, "house-guest")).json()["error"]["code"] == "room_first"
    r = await buy(client, auth(child), mia, "house-study")
    assert (r.json()["price"], r.json()["body"]["spent"]) == (90, 390)
    assert (await buy(client, auth(child), mia, "house-bedroom")).json()["error"]["code"] == "not_for_sale"


async def test_a_scooter_is_sold_even_from_a_catalogue_saved_before_it_and_kept(client, signup_body, db):
    _, mia, child = await family_with_child(client, signup_body)
    await rich(client, child, mia, earned=1200)
    first = await buy(client, auth(child), mia, "scooter-violet")
    assert first.status_code == 200, first.text
    assert first.json()["price"] == 500
    assert (await buy(client, auth(child), mia, "scooter-violet")).json()["error"]["code"] == "owned"
    assert (await buy(client, auth(child), mia, "scooter-sky")).status_code == 200
    assert (await buy(client, auth(child), mia, "scooter-rose")).json()["error"]["code"] == "short"


async def test_plush_goods_in_an_older_shop(client, signup_body, db):
    from app.services.dress_up import CUTE_GOODS, validate

    validate({"items": CUTE_GOODS})
    _, mia, child = await family_with_child(client, signup_body)
    await db.defaults.insert_one({"_id": "shop", "value": {"items": []}})
    await rich(client, child, mia)
    for item, price in [("cute-bunny-hat", 90), ("cute-puppy-pet", 300), ("cute-kitty-bag", 125)]:
        response = await buy(client, auth(child), mia, item)
        assert response.status_code == 200, response.text
        assert response.json()["price"] == price
        assert (await buy(client, auth(child), mia, item)).json()["error"]["code"] == "owned"
