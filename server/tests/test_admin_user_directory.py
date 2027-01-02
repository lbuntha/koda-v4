"""The Users page: finding people, changing one or many, and taking it back."""

from datetime import timedelta

from app.models.common import now
from app.repos import users
from app.routers import admin_users
from app.security import passwords


async def _staff(client, db, email="admin@example.com", role="admin"):
    await users.create(db, email, passwords.hash_password("admin-pass-123"), platform_role=role, display_name="Ann Admin")
    signed = (await client.post("/auth/login", json={"email": email, "password": "admin-pass-123"})).json()
    return {"Authorization": f"Bearer {signed['accessToken']}"}


async def _family(client, db, email, name, child):
    body = {"email": email, "password": "correct horse battery", "familyName": name, "birthYear": 1990}
    signed = (await client.post("/auth/signup", json=body)).json()
    auth = {"Authorization": f"Bearer {signed['accessToken']}"}
    assert (await client.post("/learners", json={"displayName": child}, headers=auth)).status_code == 201
    user = await users.by_email(db, email)
    member = await db.memberships.find_one({"userId": user["_id"]})
    return user["_id"], member["familyId"]


async def _plans(db):
    await db.plans.insert_many([
        {"_id": "free", "name": "Free", "priceCents": 0, "features": []},
        {"_id": "family", "name": "Family", "priceCents": 499, "features": []},
    ])


async def _found(client, auth, query):
    reply = await client.get(f"/admin/users?{query}", headers=auth)
    assert reply.status_code == 200, reply.text
    return [row["email"] for row in reply.json()["users"]]


def _outbox(monkeypatch):
    sent = []

    async def send(to, subject, body, headers=None, image=None):
        sent.append((to, body))
        return True

    monkeypatch.setattr("app.services.mail.send", send)
    return sent


async def test_search_finds_a_parent_by_child_or_family_name(client, db):
    auth = await _staff(client, db)
    await _family(client, db, "one@example.com", "The Riveras", "Mia")
    await _family(client, db, "two@example.com", "Sok family", "Dara")
    assert await _found(client, auth, "q=mia") == ["one@example.com"]
    assert await _found(client, auth, "q=SOK") == ["two@example.com"]
    assert await _found(client, auth, "q=(") == []
    row = (await client.get("/admin/users?q=dara", headers=auth)).json()["users"][0]
    assert [child["name"] for child in row["children"]] == ["Dara"]


async def test_groups_lists_sorting_and_overview(client, db):
    auth = await _staff(client, db)
    await _plans(db)
    first, first_family = await _family(client, db, "a@example.com", "A", "Aa")
    second, second_family = await _family(client, db, "b@example.com", "B", "Bb")
    third, _ = await _family(client, db, "c@example.com", "C", "Cc")
    long_ago = now() - timedelta(days=40)
    await db.users.update_one({"_id": first}, {"$set": {"createdAt": long_ago, "emailVerifiedAt": None}})
    await db.devices.update_many({"familyId": first_family}, {"$set": {"lastSeenAt": long_ago}})
    await db.subscriptions.insert_one({
        "_id": second_family, "planId": "family", "status": "active", "currentPeriodEnd": now() + timedelta(days=3),
    })
    await db.users.update_one({"_id": third}, {"$set": {"status": "suspended"}})

    families = "group=families"
    assert await _found(client, auth, f"{families}&need=quiet") == ["a@example.com"]
    assert await _found(client, auth, f"{families}&need=unconfirmed") == ["a@example.com"]
    assert await _found(client, auth, f"{families}&need=ending") == ["b@example.com"]
    assert await _found(client, auth, f"{families}&need=suspended") == ["c@example.com"]
    assert await _found(client, auth, f"{families}&plan=family") == ["b@example.com"]
    assert await _found(client, auth, f"{families}&plan=free&sort=name") == ["a@example.com", "c@example.com"]
    assert (await _found(client, auth, f"{families}&sort=quiet"))[0] == "a@example.com"
    assert (await _found(client, auth, f"{families}&sort=active"))[-1] == "a@example.com"
    assert await _found(client, auth, "group=staff") == ["admin@example.com"]
    assert await _found(client, auth, f"{families}&sort=name&pageSize=5&page=2") == []

    # A parent who is also staff is found in both places.
    await db.users.update_one({"_id": second}, {"$set": {"platformRole": "support"}})
    assert "b@example.com" in await _found(client, auth, families)
    assert "b@example.com" in await _found(client, auth, "group=staff")

    assert (await client.get("/admin/users/overview", headers=auth)).json() == {
        "parents": 3, "children": 3, "staff": 2,
        "needs": {"unconfirmed": 1, "quiet": 1, "ending": 1, "suspended": 1},
    }


async def test_person_panel_shows_children_and_last_play(client, db):
    auth = await _staff(client, db)
    user_id, family_id = await _family(client, db, "p@example.com", "P", "Mia")
    child = await db.learners.find_one({"familyId": family_id})
    await db.events.insert_one(
        {"familyId": family_id, "eventId": "e1", "learnerId": child["_id"], "serverSeq": 1, "receivedAt": now()}
    )
    other = await users.create(db, "aunt@example.com", "x", display_name="Aunt")
    await db.memberships.insert_one({"_id": "m2", "userId": other["_id"], "familyId": family_id, "role": "caregiver"})
    body = (await client.get(f"/admin/users/{user_id}", headers=auth)).json()
    assert body["children"][0]["name"] == "Mia" and body["children"][0]["lastPlayedAt"]
    assert body["otherParents"] == [{"id": other["_id"], "familyId": family_id, "name": "Aunt", "role": "caregiver"}]
    assert "passwordHash" not in str(body)
    assert (await client.get("/admin/users/nobody", headers=auth)).status_code == 404


async def test_plan_for_many_is_given_once_per_family_and_undone(client, db):
    auth = await _staff(client, db)
    await _plans(db)
    one, one_family = await _family(client, db, "one@example.com", "One", "Mia")
    two, two_family = await _family(client, db, "two@example.com", "Two", "Dara")
    await db.memberships.insert_one({"_id": "m3", "userId": two + "x", "familyId": one_family, "role": "parent"})
    await users.create(db, "co@example.com", "x")
    co = await users.by_email(db, "co@example.com")
    await db.memberships.insert_one({"_id": "m4", "userId": co["_id"], "familyId": one_family, "role": "parent"})
    staff = (await users.by_email(db, "admin@example.com"))["_id"]

    gave = (await client.post("/admin/users/bulk", headers=auth, json={
        "userIds": [one, co["_id"], two, staff], "action": "plan", "planId": "family", "months": 3,
    })).json()
    assert [row["ok"] for row in gave["results"]] == [True, True, True, False]
    assert gave["results"][3]["code"] == "no_family"
    assert len(gave["undoIds"]) == 2
    assert await db.subscriptions.count_documents({"planId": "family"}) == 2

    # Something newer on the second family: only the first may be taken back.
    await db.subscriptions.update_one({"_id": two_family}, {"$set": {"updatedAt": now() + timedelta(minutes=1)}})
    undone = (await client.post("/admin/users/history/undo", headers=auth, json={"ids": gave["undoIds"]})).json()
    assert [row.get("code") for row in undone["results"]] == [None, "changed_since"]
    assert await db.subscriptions.find_one({"_id": one_family}) is None

    changes = (await client.get("/admin/users/history", headers=auth)).json()["changes"]
    assert {(c["family"], c["undone"], c["canUndo"]) for c in changes} == {("One", True, False), ("Two", False, True)}
    assert changes[0]["by"] == "Ann Admin" and changes[0]["after"] == "Family" and changes[0]["before"] == "Free"


async def test_undo_brings_back_the_plan_that_was_replaced(client, db):
    auth = await _staff(client, db)
    await _plans(db)
    user_id, family_id = await _family(client, db, "one@example.com", "One", "Mia")
    ends = now() + timedelta(days=200)
    await db.subscriptions.insert_one(
        {"_id": family_id, "planId": "family", "status": "active", "currentPeriodEnd": ends, "source": "payway"}
    )
    before = await db.subscriptions.find_one({"_id": family_id})
    gave = (await client.post("/admin/users/bulk", headers=auth, json={"userIds": [user_id], "action": "plan", "planId": "free"})).json()
    await client.post("/admin/users/history/undo", headers=auth, json={"ids": gave["undoIds"]})
    assert await db.subscriptions.find_one({"_id": family_id}) == before


async def test_suspend_many_refuses_yourself_and_undoes(client, db):
    auth = await _staff(client, db)
    me = (await users.by_email(db, "admin@example.com"))["_id"]
    user_id, _ = await _family(client, db, "one@example.com", "One", "Mia")
    body = {"userIds": [me, user_id], "action": "suspend", "reason": "Shared"}
    done = (await client.post("/admin/users/bulk", headers=auth, json=body)).json()
    assert [row["ok"] for row in done["results"]] == [False, True]
    assert (await users.by_id(db, user_id))["status"] == "suspended"
    panel = (await client.get(f"/admin/users/{user_id}", headers=auth)).json()
    assert panel["history"][0]["facts"] == {"reason": "Shared"}
    for expected in (None, "already_undone"):
        again = (await client.post("/admin/users/history/undo", headers=auth, json={"ids": done["undoIds"]})).json()
        assert again["results"][0]["code"] == expected
    assert (await users.by_id(db, user_id))["status"] == "active"


async def test_role_change_can_be_undone(client, db):
    auth = await _staff(client, db)
    helper = await users.create(db, "h@example.com", "x", platform_role="support")
    saved = (await client.patch(f"/admin/users/{helper['_id']}", headers=auth, json={"platformRole": "developer"})).json()
    await client.post("/admin/users/history/undo", headers=auth, json={"ids": saved["undoIds"]})
    assert (await users.by_id(db, helper["_id"]))["platformRole"] == "support"


async def test_invited_staff_choose_their_own_password(client, db, monkeypatch):
    sent = _outbox(monkeypatch)
    auth = await _staff(client, db)
    body = {"email": "new@example.com", "displayName": "New", "platformRole": "support"}
    made = await client.post("/admin/users", headers=auth, json=body)
    assert made.json()["inviteSent"] is True
    assert made.status_code == 201, made.text
    assert made.json()["emailConfirmed"] is False
    token = sent[0][1].split("token=")[1].split()[0]
    assert (await client.post("/auth/password/reset", json={"token": token, "newPassword": "my-own-pass-1"})).status_code == 204
    assert (await client.post("/auth/login", json={"email": "new@example.com", "password": "my-own-pass-1"})).status_code == 200


async def test_links_and_sign_out(client, db, monkeypatch):
    sent = _outbox(monkeypatch)
    auth = await _staff(client, db)
    user_id, _ = await _family(client, db, "one@example.com", "One", "Mia")
    assert (await client.post(f"/admin/users/{user_id}/password-link", headers=auth)).json() == {"sent": True}
    assert (await client.post(f"/admin/users/{user_id}/confirm-link", headers=auth)).status_code == 409
    await db.users.update_one({"_id": user_id}, {"$set": {"emailVerifiedAt": None}})
    assert (await client.post(f"/admin/users/{user_id}/confirm-link", headers=auth)).json() == {"sent": True}
    assert [to for to, _ in sent] == ["one@example.com", "one@example.com"]
    assert (await client.post(f"/admin/users/{user_id}/sign-out", headers=auth)).status_code == 204
    assert await db.devices.count_documents({"userId": user_id, "revokedAt": None}) == 0


async def test_deleting_leaves_no_name_in_the_history(client, db):
    auth = await _staff(client, db)
    user_id, _ = await _family(client, db, "gone@example.com", "Gone family", "Mia")
    await client.patch(f"/admin/users/{user_id}", headers=auth, json={"displayName": "Gone Person"})
    await client.post("/admin/cleanup/users/delete", headers=auth, json={"userIds": [user_id]})
    text = (await client.get("/admin/users/history", headers=auth)).text
    assert "Gone" not in text and "gone@" not in text and '"action":"deleted"' in text and '"children":1' in text


async def test_an_admin_cannot_touch_the_owner_and_families_cannot_look(client, db):
    auth = await _staff(client, db)
    owner = (await users.create(db, "owner@example.com", "x", platform_role="core"))["_id"]
    for path in ("password-link", "confirm-link", "sign-out"):
        assert (await client.post(f"/admin/users/{owner}/{path}", headers=auth)).status_code == 403
    done = (await client.post("/admin/users/bulk", headers=auth, json={"userIds": [owner], "action": "suspend"})).json()
    assert done["results"][0]["code"] == "owner_only"
    body = {"email": "fam@example.com", "password": "correct horse battery", "familyName": "F", "birthYear": 1990}
    signed = (await client.post("/auth/signup", json=body)).json()
    family = {"Authorization": f"Bearer {signed['accessToken']}"}
    for path in ("overview", "history", owner):
        assert (await client.get(f"/admin/users/{path}", headers=family)).status_code == 403


async def test_plans_need_the_billing_right(client, db, monkeypatch):
    auth = await _staff(client, db)
    await _plans(db)
    user_id, _ = await _family(client, db, "one@example.com", "One", "Mia")
    monkeypatch.setattr(admin_users, "principal_can", lambda p, right: False)
    refused = await client.post("/admin/users/bulk", headers=auth, json={"userIds": [user_id], "action": "plan", "planId": "family"})
    assert refused.status_code == 403
