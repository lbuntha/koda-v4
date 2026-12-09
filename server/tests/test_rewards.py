"""Parent rewards: a child asks with coins, the coins are held, a parent gives or says not now."""

from datetime import timedelta

from app.models.common import now
from tests.test_coin_ledger import DAY, auth, doc, family_with_child, push, wallet


async def setup(client, signup_body, earned=600):
    parent, learner, child = await family_with_child(client, signup_body)
    await push(client, auth(child), wallet("e" + learner, learner, "phone", {"earned": earned, "spent": 0, "days": {DAY: 100}}))
    return parent, learner, child


async def view(client, who, learner):
    r = await client.get(f"/rewards/{learner}", headers=auth(who))
    assert r.status_code == 200, r.text
    return r.json()


async def ask(client, who, learner, reward="cartoon"):
    return await client.post("/rewards/ask", json={"learnerId": learner, "rewardId": reward}, headers=auth(who))


async def answer(client, parent, learner, ask_id, what):
    return await client.post(f"/rewards/asks/{learner}/{ask_id}", json={"answer": what}, headers=auth(parent))


async def balance(client, child, learner):
    body = (await doc(client, auth(child), f"{learner}:shop"))["body"]
    return 600 - body["spent"] + (body["earned"])


async def settings(client, parent, learner, **change):
    r = await client.get(f"/rewards/{learner}/settings", headers=auth(parent))
    assert r.status_code == 200, r.text
    current = {k: r.json()[k] for k in ("off", "hidden", "prices", "own")}
    return await client.put(f"/rewards/{learner}/settings", json={**current, **change}, headers=auth(parent))


def code(r):
    return r.json()["error"]["code"]


async def test_child_sees_koda_rewards_by_default(client, signup_body):
    _, learner, child = await setup(client, signup_body)
    got = await view(client, child, learner)
    assert got["enabled"] is True
    assert [(r["id"], r["price"]) for r in got["rewards"]] == [("cartoon", 200), ("story", 150), ("movie", 400), ("icecream", 500)]
    assert got["rewards"][0]["name"]["km"]


async def test_ask_holds_coins_and_give_keeps_them_spent(client, signup_body):
    parent, learner, child = await setup(client, signup_body)
    r = await ask(client, child, learner)
    assert r.status_code == 200, r.text
    assert r.json()["body"]["spent"] == 200
    assert r.json()["body"]["history"][-1]["why"] == "rewardAsk"
    ask_id = r.json()["ask"]["id"]
    r = await answer(client, parent, learner, ask_id, "give")
    assert r.status_code == 200, r.text
    assert r.json()["ask"]["status"] == "given"
    assert await balance(client, child, learner) == 400
    asks = (await view(client, child, learner))["asks"]
    assert asks[0]["status"] == "given"


async def test_not_now_returns_coins_once(client, signup_body):
    parent, learner, child = await setup(client, signup_body)
    ask_id = (await ask(client, child, learner)).json()["ask"]["id"]
    r = await answer(client, parent, learner, ask_id, "notNow")
    assert r.status_code == 200, r.text
    assert await balance(client, child, learner) == 600
    body = (await doc(client, auth(child), f"{learner}:shop"))["body"]
    assert body["history"][-1] == {**body["history"][-1], "why": "rewardBack", "coins": 200}
    again = await answer(client, parent, learner, ask_id, "notNow")
    assert again.status_code == 409
    assert await balance(client, child, learner) == 600


async def test_child_cancel_returns_coins(client, signup_body):
    _, learner, child = await setup(client, signup_body)
    ask_id = (await ask(client, child, learner)).json()["ask"]["id"]
    r = await client.delete(f"/rewards/asks/{learner}/{ask_id}", headers=auth(child))
    assert r.status_code == 200, r.text
    assert await balance(client, child, learner) == 600


async def test_refusals(client, signup_body, db):
    parent, learner, child = await setup(client, signup_body, earned=300)
    assert code(await ask(client, child, learner, "icecream")) == "short"
    assert code(await ask(client, child, learner, "nope")) == "no_reward"
    assert (await ask(client, child, learner)).status_code == 200
    assert code(await ask(client, child, learner)) == "waiting"
    assert (await settings(client, parent, learner, off=True)).status_code == 200
    assert code(await ask(client, child, learner, "story")) == "child_off"
    await settings(client, parent, learner, off=False)
    await db.defaults.insert_one({"_id": "shop", "value": {"rewards": {"free": False, "paid": True}}})
    assert code(await ask(client, child, learner, "story")) == "rewards_off"
    assert (await view(client, child, learner))["enabled"] is False


async def test_parent_overrides(client, signup_body):
    parent, learner, child = await setup(client, signup_body)
    r = await settings(
        client, parent, learner, hidden=["cartoon"], prices={"movie": 300}, own=[{"id": "swim", "name": "Swim", "price": 250}]
    )
    assert r.status_code == 200, r.text
    rewards = {x["id"]: x for x in (await view(client, child, learner))["rewards"]}
    assert "cartoon" not in rewards
    assert rewards["movie"]["price"] == 300 and rewards["movie"]["koda"] == 400
    assert rewards["swim"] == {**rewards["swim"], "own": True, "price": 250, "name": "Swim"}
    six = [{"id": f"o{i}", "name": f"Own {i}", "price": 100} for i in range(6)]
    assert (await settings(client, parent, learner, own=six)).status_code == 422


async def test_price_change_keeps_asked_price(client, signup_body):
    parent, learner, child = await setup(client, signup_body)
    ask_id = (await ask(client, child, learner)).json()["ask"]["id"]
    await settings(client, parent, learner, prices={"cartoon": 500})
    assert (await answer(client, parent, learner, ask_id, "notNow")).status_code == 200
    assert await balance(client, child, learner) == 600


async def test_switching_child_off_returns_waiting_asks(client, signup_body):
    parent, learner, child = await setup(client, signup_body)
    await ask(client, child, learner)
    assert (await settings(client, parent, learner, off=True)).status_code == 200
    assert await balance(client, child, learner) == 600
    assert (await view(client, child, learner))["asks"][0]["status"] == "returned"


async def test_child_cannot_answer_or_edit_settings(client, signup_body):
    _, learner, child = await setup(client, signup_body)
    ask_id = (await ask(client, child, learner)).json()["ask"]["id"]
    assert (await answer(client, child, learner, ask_id, "give")).status_code == 403
    assert (await client.get(f"/rewards/{learner}/settings", headers=auth(child))).status_code == 403


async def test_ask_notifies_parents(client, signup_body, db):
    parent, learner, child = await setup(client, signup_body)
    await ask(client, child, learner)
    rows = await db.notifications.find({"kind": "family.reward_ask"}).to_list(length=None)
    assert len(rows) == 1
    assert "Mia" in rows[0]["title"]


async def test_sweep_reminds_after_a_day_once(client, signup_body, db):
    from app.services import rewards

    _, learner, child = await setup(client, signup_body)
    await ask(client, child, learner)
    await db.reward_asks.update_many({}, {"$set": {"askedAt": now() - timedelta(hours=25)}})
    assert (await rewards.sweep(db))["reminded"] == 1
    assert (await rewards.sweep(db))["reminded"] == 0
    assert await db.notifications.count_documents({"kind": "family.reward_ask"}) == 2


async def test_sweep_returns_after_seven_days(client, signup_body, db):
    from app.services import rewards

    _, learner, child = await setup(client, signup_body)
    await ask(client, child, learner)
    await db.reward_asks.update_many({}, {"$set": {"askedAt": now() - timedelta(days=8)}})
    assert (await rewards.sweep(db))["returned"] == 1
    assert await balance(client, child, learner) == 600
