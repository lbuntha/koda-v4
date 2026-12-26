async def test_signup_creates_family_and_returns_tokens(client, signup_body):
    r = await client.post("/auth/signup", json=signup_body())
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["role"] == "owner"
    assert body["accessToken"] and body["refreshToken"] and body["deviceId"]


async def test_user_can_choose_an_avatar_that_is_stored_on_the_account(client, db, signup_body):
    from app.repos import users

    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {tokens['accessToken']}"}

    initial = await client.get("/auth/me", headers=auth)
    assert initial.status_code == 200
    assert initial.json()["avatarSeed"]

    changed = await client.patch(
        "/auth/me/avatar", headers=auth, json={"avatarSeed": "a_user_choice_123"}
    )
    assert changed.status_code == 200, changed.text
    assert changed.json()["avatarSeed"] == "a_user_choice_123"

    row = await users.by_email(db, "parent@example.com")
    assert row["avatarSeed"] == "a_user_choice_123"


async def test_student_signup_creates_restricted_personal_workspace(client):
    r = await client.post(
        "/auth/signup",
        json={
            "email": "student@example.com",
            "password": "student password",
            "familyName": "My learning space",
            "accountType": "student",
            "birthYear": 2008,
        },
    )
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["role"] == "student"
    assert "settings:write" in body["permissions"]
    assert "member:list" not in body["permissions"]

    me = await client.get(
        "/auth/me", headers={"Authorization": f"Bearer {body['accessToken']}"}
    )
    assert me.status_code == 200
    assert me.json()["role"] == "student"
    assert me.json()["familyName"] == "My learning space"


async def test_email_is_taken_once(client, signup_body):
    await client.post("/auth/signup", json=signup_body())
    r = await client.post("/auth/signup", json=signup_body())
    assert r.status_code == 409
    assert r.json()["error"]["code"] == "email_taken"


async def test_login_wrong_password_says_nothing_useful(client, signup_body):
    await client.post("/auth/signup", json=signup_body())
    r = await client.post("/auth/login", json={"email": "parent@example.com", "password": "nope!!"})
    assert r.status_code == 401
    assert r.json()["error"]["message"] == "That email and password do not match."


async def test_refresh_rotates_the_token(client, signup_body):
    first = (await client.post("/auth/signup", json=signup_body())).json()

    second = await client.post("/auth/refresh", json={"refreshToken": first["refreshToken"]})
    assert second.status_code == 200
    assert second.json()["refreshToken"] != first["refreshToken"]


async def test_a_spent_token_still_works_until_its_replacement_is_used(client, signup_body):
    """The lost-reply case: the rotation landed, the answer did not.

    On a connection that drops or stalls this is ordinary, and refusing the
    token the device is still holding costs a child their session for bad
    reception. So the spent one is honoured once more — and dies the moment its
    replacement is presented, which is proof the device received it.
    """
    first = (await client.post("/auth/signup", json=signup_body())).json()

    lost = await client.post("/auth/refresh", json={"refreshToken": first["refreshToken"]})
    assert lost.status_code == 200

    # The device never saw that reply, so it asks again with what it has.
    retry = await client.post("/auth/refresh", json={"refreshToken": first["refreshToken"]})
    assert retry.status_code == 200
    assert retry.json()["refreshToken"] not in (first["refreshToken"], lost.json()["refreshToken"])

    # This time the reply arrives and is used. The old token is now spent for real.
    used = await client.post("/auth/refresh", json={"refreshToken": retry.json()["refreshToken"]})
    assert used.status_code == 200

    replay = await client.post("/auth/refresh", json={"refreshToken": first["refreshToken"]})
    assert replay.status_code == 401


async def test_a_spent_token_dies_with_the_grace_window(client, signup_body, monkeypatch):
    """The backstop, for a device that never comes back to collect."""
    from app.settings import settings

    first = (await client.post("/auth/signup", json=signup_body())).json()
    assert (await client.post("/auth/refresh",
                              json={"refreshToken": first["refreshToken"]})).status_code == 200

    monkeypatch.setattr(settings(), "refresh_grace_hours", 0)
    late = await client.post("/auth/refresh", json={"refreshToken": first["refreshToken"]})
    assert late.status_code == 401


async def test_signing_out_kills_the_spare_too(client, signup_body):
    """A revoked session leaves nothing behind that can be presented."""
    first = (await client.post("/auth/signup", json=signup_body())).json()
    second = (await client.post("/auth/refresh",
                                json={"refreshToken": first["refreshToken"]})).json()

    logout = await client.post(
        "/auth/logout", headers={"Authorization": f"Bearer {second['accessToken']}"}
    )
    assert logout.status_code == 204

    for token in (first["refreshToken"], second["refreshToken"]):
        assert (await client.post("/auth/refresh", json={"refreshToken": token})).status_code == 401


async def test_me_needs_a_token(client, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    assert (await client.get("/auth/me")).status_code == 401

    r = await client.get("/auth/me", headers={"Authorization": f"Bearer {tokens['accessToken']}"})
    assert r.status_code == 200
    assert r.json()["familyName"] == "The Riveras"
    assert r.json()["role"] == "owner"


async def test_logout_revokes_the_device(client, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {tokens['accessToken']}"}

    assert (await client.post("/auth/logout", headers=auth)).status_code == 204
    replay = await client.post("/auth/refresh", json={"refreshToken": tokens["refreshToken"]})
    assert replay.status_code == 401


async def test_two_devices_can_both_be_revoked(client, signup_body):
    """A null refreshHash used to collide on the unique index — see indexes.py."""
    first = (await client.post("/auth/signup", json=signup_body())).json()
    second = (
        await client.post("/auth/login", json={"email": "parent@example.com",
                                               "password": "correct horse battery"})
    ).json()

    for tokens in (first, second):
        r = await client.post("/auth/logout",
                              headers={"Authorization": f"Bearer {tokens['accessToken']}"})
        assert r.status_code == 204

    for tokens in (first, second):
        replay = await client.post("/auth/refresh", json={"refreshToken": tokens["refreshToken"]})
        assert replay.status_code == 401


async def test_staff_sign_in_without_a_family(client, db):
    """An admin has no membership — the platform role is what lets them in."""
    from app.repos import users
    from app.security import passwords

    await users.create(db, "admin@example.com", passwords.hash_password("123456"),
                       platform_role="admin")

    r = await client.post("/auth/login", json={"email": "admin@example.com", "password": "123456"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["role"] == "admin"
    assert body["platformRole"] == "admin"
    assert body["familyId"] is None

    me = await client.get("/auth/me",
                          headers={"Authorization": f"Bearer {body['accessToken']}"})
    assert me.status_code == 200
    assert me.json()["familyId"] is None
    assert me.json()["platformRole"] == "admin"


async def test_family_membership_wins_over_platform_role_at_sign_in(client, db, signup_body):
    from app.repos import users

    await client.post("/auth/signup", json=signup_body("family-admin@example.com"))
    row = await users.by_email(db, "family-admin@example.com")
    await users.update_account(db, row["_id"], {"platformRole": "admin"})

    signed_in = (
        await client.post(
            "/auth/login",
            json={"email": "family-admin@example.com", "password": "correct horse battery"},
        )
    ).json()
    assert signed_in["role"] == "owner"
    assert "menu:manage" not in signed_in["permissions"]
    assert "user:manage" not in signed_in["permissions"]
    assert signed_in["platformRole"] == "admin"


async def test_staff_cannot_reach_family_routes_by_accident(client, db):
    """No family means no family-scoped query — never an unscoped one."""
    from app.repos import users
    from app.security import passwords

    await users.create(db, "support@example.com", passwords.hash_password("123456"),
                       platform_role="support")
    tokens = (
        await client.post("/auth/login",
                          json={"email": "support@example.com", "password": "123456"})
    ).json()

    r = await client.delete("/devices/d_whatever",
                            headers={"Authorization": f"Bearer {tokens['accessToken']}"})
    assert r.status_code in (403, 404)


async def test_a_grant_reaches_the_token_on_the_next_sign_in(client, signup_body, db):
    """Rights are carried on the access token, so a check costs no round trip."""
    from app.repos import families, memberships, users
    from app.security import passwords

    owner = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {owner['accessToken']}"}
    assert "settings:write" in owner["permissions"]

    # A second adult, added directly — invitations are not built yet.
    family = (await client.get("/family/members", headers=auth)).json()
    gran = await users.create(db, "gran@example.com", passwords.hash_password("123456"))
    await memberships.add(db, gran["_id"], family["familyId"], role="caregiver")
    assert await families.by_id(db, family["familyId"])

    signed_in = (
        await client.post("/auth/login", json={"email": "gran@example.com", "password": "123456"})
    ).json()
    assert signed_in["role"] == "caregiver"
    assert "settings:write" not in signed_in["permissions"]

    granted = await client.put(
        f"/family/members/{gran['_id']}/rights",
        json={"extra": ["settings:write"], "denied": []},
        headers=auth,
    )
    assert granted.status_code == 200
    assert "settings:write" in granted.json()["permissions"]

    again = (
        await client.post("/auth/login", json={"email": "gran@example.com", "password": "123456"})
    ).json()
    assert "settings:write" in again["permissions"], "the grant travels on the token"


async def test_the_docs_token_endpoint_is_the_same_sign_in(client, signup_body):
    """`/auth/token` exists for Swagger's Authorize box, not as a second door."""
    await client.post("/auth/signup", json=signup_body())

    r = await client.post(
        "/auth/token",
        data={"username": "parent@example.com", "password": "correct horse battery"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert r.status_code == 200
    body = r.json()
    assert body["token_type"] == "bearer"

    # And the token it hands back works on a guarded route.
    me = await client.get("/auth/me", headers={"Authorization": f"Bearer {body['access_token']}"})
    assert me.status_code == 200


async def test_the_docs_token_endpoint_refuses_a_wrong_password(client, signup_body):
    await client.post("/auth/signup", json=signup_body())
    r = await client.post(
        "/auth/token",
        data={"username": "parent@example.com", "password": "nope"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert r.status_code == 401


async def test_me_reports_when_the_account_was_created(client, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {tokens['accessToken']}"}

    me = (await client.get("/auth/me", headers=auth)).json()
    # The profile page prints this as "Joined August 2026", so it has to be a
    # real timestamp rather than something the client invents.
    assert me["joinedAt"]
    assert me["joinedAt"].startswith("20")


async def test_account_can_edit_its_own_name_and_avatar_in_one_call(client, db, signup_body):
    from app.repos import users

    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {tokens['accessToken']}"}

    saved = await client.patch(
        "/auth/me",
        headers=auth,
        json={"displayName": "Ly Buntha", "avatarSeed": "a_profile_choice_1"},
    )
    assert saved.status_code == 200, saved.text
    body = saved.json()
    assert body["displayName"] == "Ly Buntha"
    assert body["avatarSeed"] == "a_profile_choice_1"

    row = await users.by_email(db, "parent@example.com")
    assert row["displayName"] == "Ly Buntha"
    assert row["avatarSeed"] == "a_profile_choice_1"


async def test_an_account_saves_its_country_as_a_two_letter_code(client, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {tokens['accessToken']}"}

    assert (await client.get("/auth/me", headers=auth)).json()["country"] is None
    saved = await client.patch("/auth/me", headers=auth, json={"country": "KH"})
    assert saved.status_code == 200, saved.text
    assert saved.json()["country"] == "KH"
    assert (await client.get("/auth/me", headers=auth)).json()["country"] == "KH"
    # A name, or lower case, is not a code.
    assert (await client.patch("/auth/me", headers=auth, json={"country": "Cambodia"})).status_code == 422
    assert (await client.patch("/auth/me", headers=auth, json={"country": "kh"})).status_code == 422


async def test_a_childs_profile_edit_lands_on_their_learner_row(client, db, signup_body):
    from app.repos import learners

    parent = (await client.post("/auth/signup", json=signup_body())).json()
    parent_auth = {"Authorization": f"Bearer {parent['accessToken']}"}
    learner = (
        await client.post(
            "/learners",
            headers=parent_auth,
            json={"displayName": "Mia", "birthYear": 2018},
        )
    ).json()

    child = (await client.post(f"/auth/switch/{learner['id']}", headers=parent_auth)).json()
    child_auth = {"Authorization": f"Bearer {child['accessToken']}"}

    saved = await client.patch("/auth/me", headers=child_auth, json={"displayName": "Mia B"})
    assert saved.status_code == 200, saved.text
    # A child has no user row, so their name comes back as the learner name.
    assert saved.json()["learnerName"] == "Mia B"
    assert saved.json()["learnerBirthYear"] == 2018
    assert saved.json()["joinedAt"]

    row = await learners.by_id(db, learner["id"], parent["familyId"])
    assert row["displayName"] == "Mia B"
    # And the parent's own account is untouched by the child's edit.
    assert (await client.get("/auth/me", headers=parent_auth)).json()["displayName"] is None


async def test_changing_your_own_password_needs_the_current_one(client, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {tokens['accessToken']}"}

    wrong = await client.patch(
        "/auth/me/password",
        headers=auth,
        json={"currentPassword": "not it", "newPassword": "a new one entirely"},
    )
    assert wrong.status_code == 401

    ok = await client.patch(
        "/auth/me/password",
        headers=auth,
        json={"currentPassword": "correct horse battery", "newPassword": "a new one entirely"},
    )
    assert ok.status_code == 200, ok.text

    # The new one works and the old one does not.
    assert (
        await client.post(
            "/auth/login",
            json={"email": "parent@example.com", "password": "a new one entirely"},
        )
    ).status_code == 200
    assert (
        await client.post(
            "/auth/login",
            json={"email": "parent@example.com", "password": "correct horse battery"},
        )
    ).status_code == 401


async def test_a_password_change_ends_other_sessions_but_not_this_one(client, signup_body):
    """Somebody may be changing it *because* another person has been in there.

    The device doing the changing is spared: being signed out for the act of
    securing your own account is a punishment for doing the right thing.
    """
    first = (await client.post("/auth/signup", json=signup_body())).json()
    here = {"Authorization": f"Bearer {first['accessToken']}"}
    other = (
        await client.post(
            "/auth/login",
            json={"email": "parent@example.com", "password": "correct horse battery"},
        )
    ).json()

    changed = await client.patch(
        "/auth/me/password",
        headers=here,
        json={"currentPassword": "correct horse battery", "newPassword": "a new one entirely"},
    )
    assert changed.json()["signedOutSessions"] == 1

    # The other device's refresh token is dead…
    assert (
        await client.post("/auth/refresh", json={"refreshToken": other["refreshToken"]})
    ).status_code == 401
    # …and this one is still signed in.
    assert (await client.get("/auth/me", headers=here)).status_code == 200


async def test_a_child_has_no_password_to_change(client, signup_body):
    parent = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {parent['accessToken']}"}
    learner = (
        await client.post("/learners", headers=auth, json={"displayName": "Mia"})
    ).json()
    child = (await client.post(f"/auth/switch/{learner['id']}", headers=auth)).json()

    r = await client.patch(
        "/auth/me/password",
        headers={"Authorization": f"Bearer {child['accessToken']}"},
        json={"currentPassword": "anything", "newPassword": "anything else"},
    )
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "no_password_account"


async def test_a_child_tablet_can_take_turns_with_a_sibling(client, signup_body, db):
    """Two children, one tablet, no grown-up needed to swap between them.

    The tablet is a `child` session, and it used to be refused here — so when
    the session a sibling had saved aged out, nothing on the device could mint
    another and the account was dropped instead. A child tapping their sister's
    face signed the tablet out and needed a parent to undo it.
    """
    from app.repos import learners

    parent = (await client.post("/auth/signup", json=signup_body())).json()
    parent_auth = {"Authorization": f"Bearer {parent['accessToken']}"}

    # Straight into the repo: the free plan covers one child, and this is a test
    # about who may switch, not about what a family has paid for.
    mia = await learners.create(db, parent["familyId"], "Mia")
    sam = await learners.create(db, parent["familyId"], "Sam")

    on_mia = (await client.post(f"/auth/switch/{mia['_id']}", headers=parent_auth)).json()
    mia_auth = {"Authorization": f"Bearer {on_mia['accessToken']}"}

    handover = await client.post(f"/auth/switch/{sam['_id']}", headers=mia_auth)
    assert handover.status_code == 200, handover.text
    assert handover.json()["role"] == "child"

    # And it really is Sam holding it now, not Mia with a new token.
    me = (
        await client.get(
            "/auth/me", headers={"Authorization": f"Bearer {handover.json()['accessToken']}"}
        )
    ).json()
    assert me["learnerId"] == sam["_id"]
    assert me["learnerName"] == "Sam"


async def test_a_child_tablet_cannot_reach_another_family_s_child(client, signup_body, db):
    """The rule that has not moved: inside this family, and nowhere else."""
    from app.repos import learners

    ours = (await client.post("/auth/signup", json=signup_body())).json()
    ours_auth = {"Authorization": f"Bearer {ours['accessToken']}"}
    mia = await learners.create(db, ours["familyId"], "Mia")
    on_mia = (await client.post(f"/auth/switch/{mia['_id']}", headers=ours_auth)).json()
    mia_auth = {"Authorization": f"Bearer {on_mia['accessToken']}"}

    theirs = (
        await client.post("/auth/signup", json=signup_body(email="other@example.com"))
    ).json()
    stranger = await learners.create(db, theirs["familyId"], "Ada")

    refused = await client.post(f"/auth/switch/{stranger['_id']}", headers=mia_auth)
    assert refused.status_code == 404, refused.text


async def test_a_student_s_own_sign_in_cannot_use_this_door(client, signup_body):
    """A learner id is not a family tablet.

    A `student` is an older learner with their own account, on their own phone.
    A `child` session is a device a grown-up set up and handed over. Both carry
    a learner id, and only one of them is a tablet being passed between
    children — so the door that opens for the tablet stays shut for the phone.
    """
    student = (
        await client.post(
            "/auth/signup",
            json={**signup_body(email="ada@example.com"), "accountType": "student"},
        )
    ).json()
    student_auth = {"Authorization": f"Bearer {student['accessToken']}"}

    me = (await client.get("/auth/me", headers=student_auth)).json()
    assert me["role"] == "student"
    assert me["learnerId"]

    refused = await client.post(f"/auth/switch/{me['learnerId']}", headers=student_auth)
    assert refused.status_code == 403, refused.text
    assert refused.json()["error"]["code"] == "child_switch_forbidden"


async def test_sign_up_is_for_people_15_and_older_with_a_birth_year(client, db, signup_body):
    from app.models.common import now

    body = signup_body("young@example.com")
    missing = await client.post("/auth/signup", json={k: v for k, v in body.items() if k != "birthYear"})
    assert missing.status_code == 400
    assert missing.json()["error"]["code"] == "birth_year_required"

    too_young = await client.post("/auth/signup", json={**body, "accountType": "student", "birthYear": now().year - 14})
    assert too_young.status_code == 400
    assert too_young.json()["error"]["code"] == "too_young"
    assert await db.users.count_documents({"email": "young@example.com"}) == 0

    fifteen = await client.post("/auth/signup", json={**body, "accountType": "student", "birthYear": now().year - 15})
    assert fifteen.status_code == 201, fifteen.text
    me = (await client.get("/auth/me", headers={"Authorization": f"Bearer {fifteen.json()['accessToken']}"})).json()
    assert me["role"] == "student"
    assert me["learnerBirthYear"] == now().year - 15


async def test_saying_15_or_older_replaces_the_birth_year_and_keeps_the_country(client, db, signup_body):
    body = {k: v for k, v in signup_body("quick@example.com").items() if k != "birthYear"}
    made = await client.post("/auth/signup", json={**body, "ageConfirmed": True, "country": "KH"})
    assert made.status_code == 201, made.text
    me = (await client.get("/auth/me", headers={"Authorization": f"Bearer {made.json()['accessToken']}"})).json()
    assert me["country"] == "KH"
    assert "birthYear" not in await db.users.find_one({"email": "quick@example.com"})
