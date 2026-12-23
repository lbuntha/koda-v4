"""A user's City sounds follow them to a new phone: a learner-owned doc, checked for shape."""

import pytest

from tests.test_coin_ledger import auth, family_with_child, push

GOOD = {"on": True, "loudness": None, "styles": {"perk": "B"}}


def choice(op: str, learner: str, body: dict) -> dict:
    return {"opId": op, "kind": "citySounds", "key": learner, "learnerId": learner, "body": body, "baseRev": 0}


async def test_a_users_city_sounds_reach_their_other_phone(client, signup_body):
    parent, mia, child = await family_with_child(client, signup_body)
    assert (await push(client, auth(child), choice("a", mia, GOOD)))["accepted"] == 1
    docs = (await client.get("/sync/changes?since=0&limit=500", headers=auth(parent))).json()["docs"]
    mine = next(d for d in docs if d["kind"] == "citySounds")
    assert (mine["key"], mine["body"]) == (mia, GOOD)


@pytest.mark.parametrize(
    "change", [{"on": 1}, {"loudness": "huge"}, {"loudness": ["soft"]}, {"styles": {"perk": "C"}}, {"styles": []}, {"extra": 1}]
)
async def test_a_broken_choice_is_refused(client, signup_body, change):
    _, mia, child = await family_with_child(client, signup_body)
    out = await push(client, auth(child), choice("b", mia, {**GOOD, **change}))
    assert out["accepted"] == 0 and out["rejected"][0]["code"] == "invalid_city_sounds"


async def test_a_child_cannot_choose_for_another(client, signup_body):
    _, _, child = await family_with_child(client, signup_body)
    out = await push(client, auth(child), choice("c", "l_someone_else", GOOD))
    assert [x["code"] for x in out["rejected"]] == ["forbidden"]
