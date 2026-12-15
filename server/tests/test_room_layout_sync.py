"""A child's room layout follows them to a new phone: a learner-owned doc, checked for shape."""

from tests.test_coin_ledger import auth, family_with_child, push


def layout(op: str, learner: str, body: dict, rev=0) -> dict:
    return {"opId": op, "kind": "roomLayout", "key": learner, "learnerId": learner, "body": body, "baseRev": rev}


async def test_a_childs_layout_reaches_their_other_phone(client, signup_body):
    parent, mia, child = await family_with_child(client, signup_body)
    body = {"rooms": {"home": {"backLeft": "wardrobe:khmer", "leftBack": "bed"}}}
    assert (await push(client, auth(child), layout("a", mia, body)))["accepted"] == 1
    docs = (await client.get("/sync/changes?since=0&limit=500", headers=auth(parent))).json()["docs"]
    mine = next(d for d in docs if d["kind"] == "roomLayout")
    assert (mine["key"], mine["body"]) == (mia, body)


async def test_no_one_else_writes_a_childs_room_and_a_broken_layout_is_refused(client, signup_body):
    _, mia, child = await family_with_child(client, signup_body)
    out = await push(client, auth(child), layout("b", "l_someone_else", {"rooms": {"home": {}}}))
    assert [x["code"] for x in out["rejected"]] == ["forbidden"]
    out = await push(client, auth(child), layout("c", mia, {"rooms": {"home": {"backLeft": 5}}}))
    assert out["accepted"] == 0 and out["rejected"][0]["code"] == "invalid_room_layout"
    many = {"rooms": {f"r{i}": {} for i in range(9)}}
    assert (await push(client, auth(child), layout("d", mia, many)))["accepted"] == 0
