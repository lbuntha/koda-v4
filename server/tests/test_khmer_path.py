"""Khmer Path progress: two devices' copies merge, and each step keeps its first day."""

from app.services.sync import merge_khmer_path


def auth(tokens: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


def test_each_step_keeps_its_earliest_stamp():
    tablet = {"ka": {"meet": 5, "trace": 9}, "kha": {"meet": 7}}
    phone = {"ka": {"meet": 2}, "ca": {"meet": 4}, "bad": "x", "kha": {"trace": True}}
    assert merge_khmer_path(tablet, phone) == {
        "ka": {"meet": 2, "trace": 9},
        "kha": {"meet": 7},
        "ca": {"meet": 4},
    }


async def test_two_devices_push_without_a_conflict(client, signup_body):
    parent = (await client.post("/auth/signup", json=signup_body("kp@example.com"))).json()
    learner = (await client.post("/learners", headers=auth(parent), json={"displayName": "Dara"})).json()["id"]
    child = (await client.post(f"/auth/switch/{learner}", headers=auth(parent))).json()

    def mutation(op, body, rev):
        return {"opId": op, "kind": "khmerPath", "key": learner, "learnerId": learner, "body": body, "baseRev": rev}

    r1 = await client.post("/sync/push", json={"mutations": [mutation("a", {"ka": {"meet": 10}}, 0)]}, headers=auth(child))
    assert r1.status_code == 200, r1.text
    # The second device never saw the first one's write: same base revision.
    r2 = await client.post("/sync/push", json={"mutations": [mutation("b", {"kha": {"meet": 20}}, 0)]}, headers=auth(child))
    assert r2.json()["conflicts"] == []

    docs = (await client.get("/sync/changes?since=0&limit=500", headers=auth(child))).json()["docs"]
    body = next(d for d in docs if d["kind"] == "khmerPath")["body"]
    assert body == {"ka": {"meet": 10}, "kha": {"meet": 20}}
