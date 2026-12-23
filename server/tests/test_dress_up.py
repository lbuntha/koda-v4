import asyncio

import pytest

from app.errors import BadRequest
from app.services.dress_up import BUILTIN, prepare_catalog, validate
from tests.test_coin_ledger import auth, family_with_child
from tests.test_shop_buy import buy, rich


def catalog():
    items = [{**it, "id": "new-" + it["kind"]} for it in BUILTIN]
    items[0]["value"] = "fox"
    return {"items": items, "starter": {"version": 2, "slots": {it["kind"]: it["id"] for it in items}}}


async def test_two_devices_one_grant_and_no_debit(client, signup_body, db):
    _, learner, child = await family_with_child(client, signup_body)
    await db.defaults.insert_one({"_id": "shop", "value": catalog()})

    async def grant(learner_id):
        return await client.post("/shop/starter", headers=auth(child), json={"learnerId": learner_id})

    a, b = await asyncio.gather(grant(learner), grant(learner))
    assert a.json() == b.json()
    body = a.json()["body"]
    assert body["items"] == {it["id"]: 1 for it in BUILTIN}
    assert body["spent"] == 0 and not body.get("history") and not body.get("bought")
    parent, other, _ = await family_with_child(client, signup_body, "other@example.com")
    assert (await grant(other)).status_code == 404
    result = await client.post("/shop/starter", headers=auth(parent), json={"learnerId": other})
    assert result.json()["body"]["starter"]["items"][0]["value"] == "fox"


async def test_legacy_free_claim_and_archiving(client, signup_body, db):
    _, learner, child = await family_with_child(client, signup_body)
    await db.learners.update_one({"_id": learner}, {"$unset": {"starter": ""}})
    await rich(client, child, learner)
    await buy(client, auth(child), learner, "frame-sky")
    await db.defaults.insert_one({"_id": "shop", "value": catalog()})
    a = await buy(client, auth(child), learner, "new-top")
    b = await buy(client, auth(child), learner, "new-top")
    assert a.json() == b.json()
    body = a.json()["body"]
    assert body["starter"]["legacy"] and body["items"] == {"frame-sky": 1, "new-top": 1}
    assert body["spent"] == 250 and len(body["history"]) == 1
    with pytest.raises(BadRequest):
        await prepare_catalog(db, {"items": []})
    next_shop = {"items": [], "starter": {"version": 3, "slots": {it["kind"]: it["id"] for it in BUILTIN}}}
    await prepare_catalog(db, next_shop)
    assert len(next_shop["items"]) == 4 and all(i["hidden"] for i in next_shop["items"])


@pytest.mark.parametrize(
    "patch", [{"price": 100, "access": "paid"}, {"hidden": True}, {"value": "unknown"}, {"kind": "hat"}, {"style": "bad"}]
)
def test_bad_starter(patch):
    shop = catalog()
    shop["items"][0].update(patch)
    with pytest.raises(BadRequest):
        validate(shop)


async def test_companion_requires_ownership(db, client, signup_body):
    from tests.test_sync_docs import mutation, refused

    _, learner, child = await family_with_child(client, signup_body)
    fox = {"id": "fox-model", "kind": "companion", "value": "fox", "price": 150}
    await db.defaults.insert_one({"_id": "shop", "value": {"items": [fox]}})

    async def choose(op):
        body = {"avatar": "fox", "intro": "completed"}
        change = mutation(op, kind="companion", key=learner, learnerId=learner, body=body)
        return await client.post("/sync/push", headers=auth(child), json={"mutations": [change]})

    assert refused(await choose("op_before_buy"))["code"] == "forbidden"
    await rich(client, child, learner, 150)
    stale = await client.post(
        "/shop/buy",
        headers=auth(child),
        json={
            "learnerId": learner,
            "itemId": "fox-model",
            "expectedPrice": 0,
        },
    )
    assert stale.json()["error"]["code"] == "price_changed"
    assert (await buy(client, auth(child), learner, "fox-model")).json()["body"]["spent"] == 150
    assert (await choose("op_after_buy")).json()["accepted"] == 1
    assert (await buy(client, auth(child), learner, "fox-model")).json()["error"]["code"] == "owned"


async def test_default_sky_cap_uses_shop_balance_once(client, signup_body):
    _, learner, child = await family_with_child(client, signup_body)
    assert (await buy(client, auth(child), learner, "cozy-hat")).json()["error"]["code"] == "short"
    await rich(client, child, learner, 150)
    result = await buy(client, auth(child), learner, "cozy-hat")
    assert result.json()["price"] == 150
    assert result.json()["body"]["items"] == {"cozy-hat": 1}
    assert (await buy(client, auth(child), learner, "cozy-hat")).json()["error"]["code"] == "owned"


async def test_studio_publication_and_retirement(client, signup_body, db):
    from tests.test_coin_ledger import doc
    from tests.test_menu import _admin_auth

    admin = await _admin_auth(client, db)
    _, learner, child = await family_with_child(client, signup_body)
    await rich(client, child, learner)
    cap = {"id": "sky-cap", "kind": "hat", "style": "cap", "value": "#998877", "price": 150,
           "wardrobeCollection": "sky"}
    group = {"id": "sky", "names": {"en": "Sky", "km": "មេឃ"}}
    shirt = {**BUILTIN[1], "id": "sky-shirt", "value": "#998877"}
    slots = {it["kind"]: it["id"] for it in BUILTIN}
    slots["top"] = shirt["id"]
    shop = {"starter": {"version": 2, "slots": slots}, "items": [cap, shirt],
            "wardrobeCollections": [group], "roomTheme": "forest"}

    async def publish(headers):
        return await client.put("/defaults/shop", headers=headers, json={"value": shop})

    assert (await publish(auth(child))).status_code == 403
    assert (await publish(admin)).status_code == 200
    _, other, buyer = await family_with_child(client, signup_body, "next@example.com")
    await rich(client, buyer, other)
    profile = await db.learners.find_one({"_id": other})
    assert shirt in profile["starter"]["items"]
    assert (await buy(client, auth(child), learner, "sky-cap")).status_code == 200
    shirt["archived"] = True
    assert (await publish(admin)).status_code == 400
    assert "archived" not in (await db.defaults.find_one({"_id": "shop"}))["value"]["items"][1]
    slots["top"] = "starter-top"
    for item, flag in [(group, "hidden"), (cap, "archived")]:
        item[flag] = True
        assert (await publish(admin)).status_code == 200
        assert (await buy(client, auth(buyer), other, "sky-cap")).json()["error"]["code"] == "not_for_sale"
        item.pop(flag)
    assert (await doc(client, auth(child), f"{learner}:shop"))["body"]["items"]["sky-cap"] == 1


@pytest.mark.parametrize("patch", [
    {"roomTheme": "missing"}, {"wardrobeCollections": [{}]}, {"items": BUILTIN},
    {"items": [{"id": "cap", "kind": "hat", "value": "#123456", "price": 5001}]},
    {"items": [{"id": "cap", "kind": "hat", "value": "#123456", "price": 1, "wardrobeCollection": "absent"}]},
])
def test_unknown_wardrobe_configuration(patch):
    with pytest.raises(BadRequest):
        validate(patch)


async def test_cap_boundary_and_two_sessions(client, signup_body):
    from tests.test_coin_ledger import DAY, doc, push, wallet

    parent, learner, child = await family_with_child(client, signup_body)
    other = (await client.post(f"/auth/switch/{learner}", headers=auth(parent))).json()
    await rich(client, child, learner, earned=149)
    assert (await buy(client, auth(child), learner, "cozy-hat")).json()["error"]["code"] == "short"
    await push(client, auth(child), wallet("extra", learner, "tablet", {"earned": 51, "spent": 0, "days": {DAY: 51}}))
    results = await asyncio.gather(*(buy(client, auth(token), learner, "cozy-hat") for token in (child, other)))
    assert sorted(r.status_code for r in results) == [200, 409]
    for token in (child, other):
        body = (await doc(client, auth(token), f"{learner}:shop"))["body"]
        assert body["spent"] == 150 and body["items"] == {"cozy-hat": 1}
        assert [entry["ref"] for entry in body["history"]] == ["cozy-hat"]


async def test_rollout_enforced_at_checkout(client, signup_body, db):
    import hashlib

    _, learner, child = await family_with_child(client, signup_body)
    await rich(client, child, learner)
    shop = catalog()
    cap = {"id": "sky-cap", "kind": "hat", "value": "#998877", "price": 150}
    shop["items"].extend([cap, {"id": "owl-model", "kind": "companion", "value": "owl", "price": 150}])
    await db.defaults.insert_one({"_id": "shop", "value": shop})

    async def configure(flags):
        await db.defaults.update_one({"_id": "shop"}, {"$set": {"value.dressUp": flags}})

    for flags in ({"maintenance": True}, {"enabled": False}, {"testOnly": True}, {"purchases": False}):
        await configure(flags)
        assert (await buy(client, auth(child), learner, "sky-cap")).json()["error"]["code"] == "not_for_sale"
    assert (await buy(client, auth(child), learner, "new-top")).status_code == 200
    await configure({"testOnly": True, "testers": [hashlib.sha256(learner.encode()).hexdigest()], "characters": False})
    assert (await buy(client, auth(child), learner, "owl-model")).json()["error"]["code"] == "not_for_sale"
    result = await buy(client, auth(child), learner, "sky-cap")
    assert result.json()["body"]["spent"] == 150
    assert result.json()["body"]["items"]["new-top"] == 1


@pytest.mark.parametrize("flags", [{"enabled": "no"}, {"testers": ["learner-id"]}, {"unknown": True}])
def test_invalid_rollout_controls(flags):
    with pytest.raises(BadRequest):
        validate({"dressUp": flags})


STORE = {"look": "sea", "music": "jazz", "stands": [{"id": "hat", "floor": 1, "colour": "#2563eb"}]}


@pytest.mark.parametrize("patch", [
    {"look": "neon"}, {"music": "metal"}, {"stands": []}, {"extra": 1},
    {"stands": [{"id": "hat", "floor": 2, "colour": "#2563eb"}]},
    {"stands": [{"id": "cars", "floor": 0, "colour": "#2563eb"}]},
    {"stands": [{"id": "hat", "floor": 0, "colour": "red"}]},
    {"stands": [{"id": "hat", "floor": 0, "colour": "#2563eb", "hidden": True}]},
    {"stands": STORE["stands"] * 2},
])
def test_bad_store_design(patch):
    validate({"store": STORE})
    with pytest.raises(BadRequest):
        validate({"store": {**STORE, **patch}})


async def test_store_design_survives_an_older_editor(client, db):
    from tests.test_menu import _admin_auth

    admin = await _admin_auth(client, db)
    assert (await client.put("/defaults/shop", headers=admin, json={"value": {"items": [], "store": STORE}})).status_code == 200
    assert (await client.put("/defaults/shop", headers=admin, json={"value": {"items": []}})).status_code == 200
    assert (await db.defaults.find_one({"_id": "shop"}))["value"]["store"] == STORE


async def test_shipped_looks_are_sold_from_an_older_catalogue(client, signup_body, db):
    _, learner, child = await family_with_child(client, signup_body)
    await rich(client, child, learner)
    await db.defaults.insert_one({"_id": "shop", "value": {"items": []}})
    result = await buy(client, auth(child), learner, "look-party-hat")
    assert result.status_code == 200 and result.json()["price"] == 120
