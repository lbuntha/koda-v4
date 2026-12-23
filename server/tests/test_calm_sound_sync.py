"""A child's calm sound follows them to a new phone: a learner-owned doc, checked for shape."""

import pytest

from tests.test_coin_ledger import auth, family_with_child, push


def choice(op: str, learner: str, body: dict) -> dict:
    return {"opId": op, "kind": "calmSound", "key": learner, "learnerId": learner, "body": body, "baseRev": 0}


async def test_a_childs_calm_sound_reaches_their_other_phone(client, signup_body):
    parent, mia, child = await family_with_child(client, signup_body)
    body = {"sound": "piano", "volume": 0.4}
    assert (await push(client, auth(child), choice("a", mia, body)))["accepted"] == 1
    docs = (await client.get("/sync/changes?since=0&limit=500", headers=auth(parent))).json()["docs"]
    mine = next(d for d in docs if d["kind"] == "calmSound")
    assert (mine["key"], mine["body"]) == (mia, body)


@pytest.mark.parametrize(
    "body", [{"sound": "piano"}, {"sound": 5, "volume": 1}, {"sound": "rain", "volume": 2}, {"sound": "rain", "volume": True}]
)
async def test_a_broken_choice_is_refused(client, signup_body, body):
    _, mia, child = await family_with_child(client, signup_body)
    out = await push(client, auth(child), choice("b", mia, body))
    assert out["accepted"] == 0 and out["rejected"][0]["code"] == "invalid_calm_sound"


async def test_a_child_cannot_choose_for_another(client, signup_body):
    _, _, child = await family_with_child(client, signup_body)
    out = await push(client, auth(child), choice("c", "l_someone_else", {"sound": "rain", "volume": 0.5}))
    assert [x["code"] for x in out["rejected"]] == ["forbidden"]
