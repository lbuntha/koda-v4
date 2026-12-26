"""The deployment's switchboard: whose it is, and whether it actually bites.

The two things worth asserting are that no family role can reach it however
senior, and that a switch thrown here is refused by the route it governs — a
setting nothing checks is a setting that does nothing.
"""

import json

import pytest

from app.repos import system as system_repo
from app.system_defaults import DEFAULT_SETTINGS


async def test_subject_lookup_round_trip_and_permissions(client, admin, owner):
    catalog = {
        "subjects": [{"id": f"subject-{i}", "name": f"Subject {i}"} for i in range(20)],
        "assignments": {"counting": "subject-0", "addition": "subject-0", "subtraction": "subject-0"},
    }
    body = {"value": json.dumps(catalog)}
    assert (await client.patch("/system/settings/learning.subjects", json=body, headers=owner)).status_code == 403
    result = await client.patch("/system/settings/learning.subjects", json=body, headers=admin)
    assert result.status_code == 200
    effective = (await client.get("/system", headers=owner)).json()
    assert json.loads(effective["learning.subjects"]) == catalog


async def test_only_the_koda_owner_manages_subjects(client, db, owner):
    """Subjects shape every family's catalogue: the Koda owner's, not a developer's or an admin's."""
    from app.repos import users
    from app.security import passwords

    async def staff(email, role):
        await users.create(db, email, passwords.hash_password("correct horse battery"), platform_role=role)
        pair = (await client.post("/auth/login", json={"email": email, "password": "correct horse battery"})).json()
        return {"Authorization": f"Bearer {pair['accessToken']}"}

    developer = await staff("developer@example.com", "developer")
    ops = await staff("ops2@example.com", "admin")
    core = await staff("core@example.com", "core")
    catalog = {"subjects": [{"id": "math", "name": "Math"}], "assignments": {"counting": "math"}}
    body = {"value": json.dumps(catalog)}
    assert (await client.patch("/system/subjects", json=body, headers=core)).status_code == 200
    for refused in (developer, ops, owner):
        assert (await client.patch("/system/subjects", json=body, headers=refused)).status_code == 403
    assert (await client.patch("/system/settings/system.readOnly", json={"value": True}, headers=developer)).status_code == 403


@pytest.mark.parametrize("catalog", [
    {"subjects": [], "assignments": {"counting": "missing"}},
    {"subjects": [{"id": "one", "name": "Math"}, {"id": "two", "name": " math "}], "assignments": {}},
    {"subjects": [{"id": "math", "name": " "}], "assignments": {}},
])
async def test_invalid_subject_catalog_is_rejected(client, admin, catalog):
    result = await client.patch("/system/settings/learning.subjects", json={"value": json.dumps(catalog)}, headers=admin)
    assert result.status_code == 400


async def test_rebus_settings_ship_with_defaults_and_are_an_operators_to_change(client, admin, owner):
    effective = (await client.get("/system", headers=owner)).json()
    assert json.loads(effective["rebus.settings"]) == {
        "hintDelaySec": 15, "puzzleLimitSec": 60, "hintRungs": 3, "maxPlayers": 4, "guestsAllowed": True,
        "machineLock": "free", "letterTiles": False, "questionChoices": [5, 7, 10],
        "pointsPerPuzzle": 3, "hintCost": 1, "machinePoints": 3, "xpPerRound": None,
    }
    change = {"value": json.dumps({"hintDelaySec": 20, "machineLock": 2, "letterTiles": True, "questionChoices": [10, 5, 5]})}
    assert (await client.patch("/system/settings/rebus.settings", json=change, headers=owner)).status_code == 403
    result = await client.patch("/system/settings/rebus.settings", json=change, headers=admin)
    assert result.status_code == 200
    saved = json.loads((await client.get("/system", headers=owner)).json()["rebus.settings"])
    assert saved["hintDelaySec"] == 20 and saved["machineLock"] == 2 and saved["letterTiles"] is True
    assert saved["questionChoices"] == [5, 10]
    assert saved["puzzleLimitSec"] == 60


async def test_rebus_can_be_switched_off_for_every_family(client, admin, owner):
    assert (await client.get("/system", headers=owner)).json()["rebus.enabled"] is True
    assert (await client.patch("/system/settings/rebus.enabled", json={"value": False}, headers=owner)).status_code == 403
    assert (await client.patch("/system/settings/rebus.enabled", json={"value": False}, headers=admin)).status_code == 200
    assert (await client.get("/system", headers=owner)).json()["rebus.enabled"] is False
    assert (await client.patch("/system/settings/rebus.enabled", json={"value": "no"}, headers=admin)).status_code == 400


@pytest.mark.parametrize("bad", [
    {"hintDelaySec": 0},
    {"hintDelaySec": 61},
    {"puzzleLimitSec": 10},
    {"hintRungs": 4},
    {"maxPlayers": 1},
    {"machineLock": 3},
    {"machineLock": True},
    {"questionChoices": [4]},
    {"questionChoices": []},
    {"pointsPerPuzzle": 0},
    {"pointsPerPuzzle": 11},
    {"hintCost": -1},
    {"hintCost": 6},
    {"machinePoints": 0},
    {"xpPerRound": -1},
    {"xpPerRound": 201},
    {"xpPerRound": True},
    {"hintCost": True},
])
async def test_rebus_settings_outside_the_allowed_range_are_refused(client, admin, bad):
    result = await client.patch("/system/settings/rebus.settings", json={"value": json.dumps(bad)}, headers=admin)
    assert result.status_code == 400


async def test_the_points_and_the_rebus_xp_can_be_set_and_xp_can_follow_the_deployment_again(client, admin, owner):
    change = {"value": json.dumps({"pointsPerPuzzle": 8, "hintCost": 0, "machinePoints": 5, "xpPerRound": 40})}
    assert (await client.patch("/system/settings/rebus.settings", json=change, headers=owner)).status_code == 403
    assert (await client.patch("/system/settings/rebus.settings", json=change, headers=admin)).status_code == 200
    saved = json.loads((await client.get("/system", headers=owner)).json()["rebus.settings"])
    assert (saved["pointsPerPuzzle"], saved["hintCost"], saved["machinePoints"], saved["xpPerRound"]) == (8, 0, 5, 40)
    back = {"value": json.dumps({"xpPerRound": None})}
    assert (await client.patch("/system/settings/rebus.settings", json=back, headers=admin)).status_code == 200
    assert json.loads((await client.get("/system", headers=owner)).json()["rebus.settings"])["xpPerRound"] is None


async def test_rebus_settings_must_be_json(client, admin):
    assert (await client.patch("/system/settings/rebus.settings", json={"value": "not json"}, headers=admin)).status_code == 400
    assert (await client.patch("/system/settings/rebus.settings", json={"value": 5}, headers=admin)).status_code == 400


@pytest.fixture(autouse=True)
async def seeded(db):
    """The app seeds these at startup; the test fixture skips the lifespan."""
    for item in DEFAULT_SETTINGS:
        await system_repo.seed_default(db, item)


@pytest.fixture
async def owner(client, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


@pytest.fixture
async def admin(client, db):
    """A platform operator: staff, no family, provisioned rather than signed up."""
    from app.repos import users
    from app.security import passwords

    await users.create(db, "ops@example.com", passwords.hash_password("correct horse battery"),
                       platform_role="admin")
    tokens = (
        await client.post(
            "/auth/login", json={"email": "ops@example.com", "password": "correct horse battery"}
        )
    ).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


async def test_every_signed_in_device_is_told_what_is_allowed(client, owner):
    """Not gated: a client that cannot read this would draw everything."""
    r = await client.get("/system", headers=owner)
    assert r.status_code == 200
    body = r.json()
    assert body["ai.liveVoice"] is True
    assert body["system.readOnly"] is False


async def test_the_master_switch_holds_every_kind_of_koda_help_off(client, admin, owner):
    """One switch an operator can reach for, and it has to reach everything.

    Folded into `GET /system` rather than left to each client: this is the one
    answer every device and the tutor proxy share, so a capability that reads
    `true` while Ask Koda is off could not exist even in a stale cache.
    """
    off = await client.patch("/system/settings/ai.enabled", json={"value": False}, headers=admin)
    assert off.status_code == 200

    effective = (await client.get("/system", headers=owner)).json()
    assert effective["ai.enabled"] is False
    assert effective["ai.chat"] is False
    assert effective["ai.liveVoice"] is False
    assert effective["ai.speech"] is False
    assert effective["ai.whiteboard"] is False
    # Drawing artwork is the Art page's job, not the assistant's, and is not
    # governed by this switch — see `KODA_CAPABILITIES`.
    assert effective["ai.artGeneration"] is True
    # Nor is anything else on the switchboard.
    assert effective["account.signupOpen"] is True


async def test_switching_koda_back_on_restores_what_was_on_before(client, admin, owner):
    """The master hides capabilities; it must never overwrite them.

    An operator who turns Koda off for a day and back on has not asked for the
    voice coach — the most expensive call in the app — to come back on if they
    had switched it off last week.
    """
    await client.patch("/system/settings/ai.liveVoice", json={"value": False}, headers=admin)
    await client.patch("/system/settings/ai.enabled", json={"value": False}, headers=admin)
    await client.patch("/system/settings/ai.enabled", json={"value": True}, headers=admin)

    effective = (await client.get("/system", headers=owner)).json()
    assert effective["ai.chat"] is True
    # Still off, because that is what an operator chose before the master was.
    assert effective["ai.liveVoice"] is False

    # And the row itself never lost the operator's decision while it was hidden.
    rows = {row["id"]: row for row in (await client.get("/system/settings", headers=admin)).json()["settings"]}
    assert rows["ai.chat"]["value"] is True
    assert rows["ai.liveVoice"]["value"] is False


async def test_a_family_owner_cannot_work_the_switchboard(client, owner):
    """It governs every family on the deployment, not just theirs."""
    assert (await client.get("/system/settings", headers=owner)).status_code == 403
    r = await client.patch("/system/settings/ai.liveVoice", json={"value": False}, headers=owner)
    assert r.status_code == 403


async def test_reset_versions_are_visible_but_resets_are_admin_only(client, owner):
    versions = await client.get("/system/maintenance/versions", headers=owner)
    assert versions.status_code == 200
    body = versions.json()
    assert body["familyId"]  # the owner's own family, for its per-family XP reset
    assert body == {
        "learningVersion": 0,
        "registrationsVersion": 0,
        "familyId": body["familyId"],
        "familyLearningVersion": 0,
    }
    assert (
        await client.post("/system/maintenance/learning/reset", headers=owner)
    ).status_code == 403


async def test_operator_can_erase_learning_without_removing_skills_or_registrations(
    client, admin, db
):
    await db.events.insert_one({"eventId": "event_1"})
    await db.concept_totals.insert_one({"conceptKey": "counting"})
    await db.docs.insert_many([
        {"kind": "progress", "key": "learner_1"},
        {"kind": "levels", "key": "learner_1"},
        {"kind": "skill", "key": "counting"},
    ])
    await db.profile_stats.insert_one({"subjectId": "learner_1"})
    await db.skill_registrations.insert_one({"ownerId": "learner_1", "skillId": "counting"})

    response = await client.post("/system/maintenance/learning/reset", headers=admin)
    assert response.status_code == 200
    assert response.json()["versions"]["learningVersion"] == 1
    assert response.json()["deleted"] == {
        "events": 1,
        "conceptTotals": 1,
        "progressDocuments": 2,
        "profileStats": 1,
    }
    assert await db.docs.count_documents({"kind": "skill"}) == 1
    assert await db.skill_registrations.count_documents({}) == 1


async def test_operator_can_clear_registrations_without_removing_learning(client, admin, db):
    await db.events.insert_one({"eventId": "event_1"})
    await db.skill_registrations.insert_many([
        {"ownerId": "learner_1", "skillId": "counting"},
        {"ownerId": "learner_2", "skillId": "counting"},
    ])

    response = await client.post("/system/maintenance/registrations/reset", headers=admin)
    assert response.status_code == 200
    assert response.json()["versions"]["registrationsVersion"] == 1
    assert response.json()["deleted"] == {"skillRegistrations": 2}
    assert await db.skill_registrations.count_documents({}) == 0
    assert await db.events.count_documents({}) == 1


async def test_an_operator_throws_a_switch(client, admin):
    listing = await client.get("/system/settings", headers=admin)
    assert listing.status_code == 200
    assert {s["id"] for s in listing.json()["settings"]} >= {"ai.liveVoice", "sync.enabled"}

    r = await client.patch("/system/settings/ai.liveVoice", json={"value": False}, headers=admin)
    assert r.status_code == 200
    assert r.json()["value"] is False


async def test_the_ceiling_reaches_every_family(client, admin, owner):
    await client.patch("/system/settings/ai.liveVoice", json={"value": False}, headers=admin)

    seen = (await client.get("/system", headers=owner)).json()
    assert seen["ai.liveVoice"] is False, "a family is told, and cannot switch it back on"


async def test_maintenance_mode_refuses_a_write_and_keeps_the_read(client, admin, owner):
    await client.patch("/system/settings/system.readOnly", json={"value": True}, headers=admin)

    refused = await client.post(
        "/sync/push",
        json={"mutations": [{"opId": "op_1", "kind": "skill", "key": "counting",
                             "body": {"isEnabled": True}, "baseRev": 0}]},
        headers=owner,
    )
    assert refused.status_code == 403
    assert refused.json()["error"]["code"] == "read_only"

    # Reading still works, which is the whole point of the mode.
    assert (await client.get("/sync/changes?since=0", headers=owner)).status_code == 200


async def test_switching_sync_off_refuses_a_push(client, admin, owner):
    await client.patch("/system/settings/sync.enabled", json={"value": False}, headers=admin)

    r = await client.post("/sync/push", json={"events": []}, headers=owner)
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "sync_disabled"


async def test_closing_signup_stops_a_new_family(client, admin, signup_body):
    await client.patch("/system/settings/account.signupOpen", json={"value": False}, headers=admin)

    r = await client.post("/auth/signup", json=signup_body("new@example.com"))
    assert r.status_code == 403
    assert r.json()["error"]["code"] == "signup_closed"


async def test_a_switch_survives_a_restart(client, admin, db):
    """Seeding is create-if-absent, or every deploy would undo an operator."""
    await client.patch("/system/settings/ai.chat", json={"value": False}, headers=admin)

    for item in DEFAULT_SETTINGS:
        await system_repo.seed_default(db, item)

    row = await db.system_settings.find_one({"settingId": "ai.chat"})
    assert row["value"] is False


async def test_a_setting_needs_code_behind_it(client, admin):
    r = await client.patch("/system/settings/ai.invented", json={"value": False}, headers=admin)
    assert r.status_code == 404


async def test_a_switch_will_not_take_a_sentence(client, admin):
    r = await client.patch("/system/settings/ai.chat", json={"value": "off"}, headers=admin)
    assert r.status_code == 400
    assert r.json()["error"]["code"] == "bad_value"


async def test_the_notice_reaches_every_device(client, admin, owner):
    await client.patch(
        "/system/settings/system.notice",
        json={"value": "Back at 14:00 UTC."},
        headers=admin,
    )
    assert (await client.get("/system", headers=owner)).json()["system.notice"] == "Back at 14:00 UTC."


# --- The Gemini key: a `secret` row in the same collection as the switches ----
#
# Which is only safe because of one rule, asserted below: a secret's value is
# never in a response a browser can ask for. It leaves once, to the tutor server.

SERVICE_TOKEN = "test-tutor-service-token"
A_KEY = "AIzaSyTOTALLYNOTREAL1234"


@pytest.fixture
def tutor_configured():
    from app.settings import settings

    cfg = settings()
    before = cfg.tutor_service_token
    cfg.tutor_service_token = SERVICE_TOKEN
    yield
    cfg.tutor_service_token = before


async def test_an_operator_sets_the_key_and_is_told_only_which_one_it_is(client, admin):
    r = await client.patch("/system/settings/ai.geminiApiKey", json={"value": A_KEY}, headers=admin)
    assert r.status_code == 200
    body = r.json()
    assert body["isSet"] is True
    assert body["hint"] == "1234", "enough to recognise it"
    assert body["value"] is None, "and never the key itself"
    assert A_KEY not in r.text


async def test_the_key_is_in_no_response_a_browser_can_ask_for(client, admin, owner):
    await client.patch("/system/settings/ai.geminiApiKey", json={"value": A_KEY}, headers=admin)

    for headers, path in (
        (admin, "/system/settings"),
        (admin, "/system"),
        (owner, "/system"),
        (owner, "/sync/changes?since=0"),
    ):
        r = await client.get(path, headers=headers)
        assert A_KEY not in r.text, f"{path} leaked the key"


async def test_the_switchboard_every_device_reads_omits_secrets_outright(client, admin, owner):
    await client.patch("/system/settings/ai.geminiApiKey", json={"value": A_KEY}, headers=admin)

    body = (await client.get("/system", headers=owner)).json()
    assert "ai.geminiApiKey" not in body, "not even as null"
    assert "ai.liveVoice" in body, "the switches still come through"


async def test_a_family_owner_cannot_set_the_key(client, owner):
    r = await client.patch("/system/settings/ai.geminiApiKey", json={"value": A_KEY}, headers=owner)
    assert r.status_code == 403


async def test_saving_nothing_withdraws_the_key(client, admin):
    await client.patch("/system/settings/ai.geminiApiKey", json={"value": A_KEY}, headers=admin)
    r = await client.patch("/system/settings/ai.geminiApiKey", json={"value": ""}, headers=admin)
    assert r.json()["isSet"] is False


async def test_the_tutor_server_resolves_it(client, admin, owner, tutor_configured):
    await client.patch("/system/settings/ai.geminiApiKey", json={"value": A_KEY}, headers=admin)

    # A learner's own device is what usually triggers this — talking to Koda is
    # what it is for — so the caller's rights are deliberately not the bar.
    r = await client.post(
        "/system/settings/ai.geminiApiKey/resolve",
        headers={**owner, "X-Service-Token": SERVICE_TOKEN},
    )
    assert r.status_code == 200
    assert r.json()["value"] == A_KEY


async def test_a_device_cannot_resolve_it_on_its_own(client, admin, tutor_configured):
    await client.patch("/system/settings/ai.geminiApiKey", json={"value": A_KEY}, headers=admin)

    # Even the operator who set it cannot read it back this way.
    plain = await client.post("/system/settings/ai.geminiApiKey/resolve", headers=admin)
    assert plain.status_code == 403

    wrong = await client.post(
        "/system/settings/ai.geminiApiKey/resolve",
        headers={**admin, "X-Service-Token": "guessed"},
    )
    assert wrong.status_code == 403
    assert A_KEY not in wrong.text


async def test_resolve_is_off_where_no_tutor_server_is_configured(client, admin):
    await client.patch("/system/settings/ai.geminiApiKey", json={"value": A_KEY}, headers=admin)

    r = await client.post(
        "/system/settings/ai.geminiApiKey/resolve",
        headers={**admin, "X-Service-Token": SERVICE_TOKEN},
    )
    assert r.status_code == 403, "unset TUTOR_SERVICE_TOKEN closes the route"


async def test_only_a_secret_row_can_be_resolved(client, admin, tutor_configured):
    r = await client.post(
        "/system/settings/ai.liveVoice/resolve",
        headers={**admin, "X-Service-Token": SERVICE_TOKEN},
    )
    assert r.status_code == 404


async def test_every_ai_key_is_one_card_per_company_with_its_fallback(client, admin, owner):
    rows = {r["id"]: r for r in (await client.get("/system/settings", headers=admin)).json()["settings"]}
    for setting_id, env in [
        ("ai.geminiApiKey", "GEMINI_API_KEY"),
        ("ai.openaiApiKey", "OPENAI_API_KEY"),
        ("ai.anthropicApiKey", "ANTHROPIC_API_KEY"),
    ]:
        assert rows[setting_id]["group"] == "AI providers"
        assert rows[setting_id]["type"] == "secret"
        assert rows[setting_id]["env"] == env
    effective = (await client.get("/system", headers=owner)).json()
    assert "ai.geminiApiKey" not in effective
    assert effective["ai.pictureProvider"] == "gemini"


async def test_a_retired_setting_left_in_the_database_is_not_shown(client, admin, owner, db):
    await db.system_settings.insert_one({"settingId": "ai.voxApiKey", "value": "old", "type": "secret", "order": 1})
    listed = (await client.get("/system/settings", headers=admin)).json()["settings"]
    assert "ai.voxApiKey" not in {row["id"] for row in listed}
    assert "ai.voxApiKey" not in (await client.get("/system", headers=owner)).json()


async def test_a_default_model_is_one_of_its_options(client, admin):
    rows = {r["id"]: r for r in (await client.get("/system/settings", headers=admin)).json()["settings"]}
    assert rows["ai.pictureProvider"]["options"] == ["gemini", "openai"]
    assert rows["ai.libraryProvider"]["options"] == ["gemini", "openai", "claude"]
    bad = await client.patch("/system/settings/ai.pictureProvider", json={"value": "claude"}, headers=admin)
    assert bad.status_code == 400
    ok = await client.patch("/system/settings/ai.pictureProvider", json={"value": "openai"}, headers=admin)
    assert ok.status_code == 200 and ok.json()["value"] == "openai"



async def test_city_sounds_reach_every_device(client, admin):
    assert (await client.get("/system", headers=admin)).json()["world.city.sounds"] == ""
    value = '{"visitor":"B medium off"}'
    saved = await client.patch("/system/settings/world.city.sounds", json={"value": value}, headers=admin)
    assert saved.status_code == 200
    assert (await client.get("/system", headers=admin)).json()["world.city.sounds"] == value


async def test_subject_keeps_its_picture_and_colour(client, admin):
    catalog = {
        "subjects": [{"id": "math", "name": "Math", "icon": "subject-math", "tone": "indigo"}, {"id": "art", "name": "Art"}],
        "assignments": {"counting": "math"},
    }
    body = {"value": json.dumps(catalog)}
    assert (await client.patch("/system/settings/learning.subjects", json=body, headers=admin)).status_code == 200
    effective = (await client.get("/system", headers=admin)).json()
    assert json.loads(effective["learning.subjects"]) == catalog

    for bad in ({"id": "math", "name": "Math", "tone": "amber"}, {"id": "math", "name": "Math", "icon": "<svg>"}):
        body = {"value": json.dumps({"subjects": [bad], "assignments": {}})}
        assert (await client.patch("/system/settings/learning.subjects", json=body, headers=admin)).status_code == 400


async def test_discovery_layout_round_trip_and_rules(client, admin):
    layout = {
        "items": [
            {"id": "subject:math", "labels": {"en": "Numbers", "km": "លេខ"}, "picture": "subject-math", "tone": "indigo"},
            {"id": "books", "hidden": True},
            {"id": "game:word", "picture": "photo-abc123.webp"},
        ]
    }
    body = {"value": json.dumps(layout)}
    assert (await client.patch("/system/settings/learning.discovery", json=body, headers=admin)).status_code == 200
    effective = (await client.get("/system", headers=admin)).json()
    assert json.loads(effective["learning.discovery"]) == layout

    for bad in (
        {"items": [{"id": "books"}, {"id": "books"}]},
        {"items": [{"id": "anything"}]},
        {"items": [{"id": "books", "tone": "amber"}]},
        {"items": [{"id": "books", "picture": "<svg>"}]},
        {"items": [{"id": "books", "labels": {"en": "x" * 41}}]},
    ):
        body = {"value": json.dumps(bad)}
        assert (await client.patch("/system/settings/learning.discovery", json=body, headers=admin)).status_code == 400


async def test_koda_token_prices_start_unset_and_take_only_numbers(client, admin, owner):
    effective = (await client.get("/system", headers=owner)).json()
    for setting_id in ("ai.cost.talkInPerM", "ai.cost.talkOutPerM", "ai.cost.writingInPerM", "ai.cost.writingOutPerM"):
        assert effective[setting_id] == "0"
    bad = await client.patch("/system/settings/ai.cost.talkInPerM", json={"value": "lots"}, headers=admin)
    assert bad.status_code == 400
    ok = await client.patch("/system/settings/ai.cost.talkInPerM", json={"value": "3.00"}, headers=admin)
    assert ok.status_code == 200
    assert (await client.get("/system", headers=owner)).json()["ai.cost.talkInPerM"] == "3"


def test_koda_room_as_home_ships_switched_on():
    row = next(r for r in DEFAULT_SETTINGS if r["settingId"] == "world.home3d")
    assert row["type"] == "bool"
    assert row["value"] is True


def test_furniture_preview_ships_switched_off():
    row = next(r for r in DEFAULT_SETTINGS if r["settingId"] == "world.furniturePreview")
    assert row["type"] == "bool"
    assert row["value"] is False


# SC10-05 · City events, edited on the admin Events page.
CITY_EVENTS = {"events": [
    {"id": "pchum-ben", "country": "KH", "name": {"en": "Pchum Ben", "km": "ភ្ជុំបិណ្ឌ"},
     "date": {"kind": "yearly", "starts": {"2027": "2027-10-05"}}, "days": 3, "look": "lanterns",
     "fact": {"en": "A fact.", "km": "ការពិត។"}, "on": True},
    {"id": "reading-week", "country": "all", "name": {"en": "Reading Week", "km": "សប្ដាហ៍អាន"},
     "date": {"kind": "once", "start": "2027-03-01", "end": "2027-03-07"}, "days": 1, "look": "flags", "on": False},
]}


async def test_city_events_start_empty_and_are_an_operators_to_change(client, admin, owner):
    """Empty means the app's own list; an operator saves a checked list that every device then reads."""
    assert (await client.get("/system", headers=owner)).json()["world.events"] == ""
    body = {"value": json.dumps(CITY_EVENTS)}
    assert (await client.patch("/system/settings/world.events", json=body, headers=owner)).status_code == 403
    assert (await client.patch("/system/settings/world.events", json=body, headers=admin)).status_code == 200
    saved = json.loads((await client.get("/system", headers=owner)).json()["world.events"])
    assert [e["id"] for e in saved["events"]] == ["pchum-ben", "reading-week"]
    assert saved["events"][0]["date"] == {"kind": "yearly", "starts": {"2027": "2027-10-05"}}
    assert "fact" not in saved["events"][1]


@pytest.mark.parametrize("change", [
    lambda e: e[0].update(id="Bad Id"),
    lambda e: e[1].update(id="pchum-ben"),
    lambda e: e[0].update(country="Cambodia"),
    lambda e: e[0].update(days=0),
    lambda e: e[0]["name"].update(km=""),
    lambda e: e[1]["date"].update(end="2027-02-01"),
    lambda e: e[0].update(date={"kind": "nthWeekday", "month": 11, "weekday": 4, "n": 0}),
    lambda e: e[0].update(date={"kind": "moon"}),
])
async def test_invalid_city_events_are_rejected(client, admin, change):
    events = json.loads(json.dumps(CITY_EVENTS))
    change(events["events"])
    result = await client.patch("/system/settings/world.events", json={"value": json.dumps(events)}, headers=admin)
    assert result.status_code == 400


async def test_city_time_is_a_choice_of_half_hours(client, admin, owner):
    """SC10: the City's phase and fun-place hours are admin settings, one of the listed times."""
    effective = (await client.get("/system", headers=owner)).json()
    assert effective["world.time.night"] == "19:30" and effective["world.funPlaces.open"] == "7:00"
    ok = await client.patch("/system/settings/world.time.night", json={"value": "20:00"}, headers=admin)
    assert ok.status_code == 200
    assert (await client.get("/system", headers=owner)).json()["world.time.night"] == "20:00"
    bad = await client.patch("/system/settings/world.time.night", json={"value": "3:15"}, headers=admin)
    assert bad.status_code == 400


# SC12a · Content languages: a list the admin grows; events need each needed language.
async def test_content_languages_default_to_english_and_khmer_and_can_grow(client, admin, owner):
    assert (await client.get("/system", headers=owner)).json()["content.languages"] == ""
    grown = {"languages": [
        {"code": "en", "name": "English", "required": True},
        {"code": "km", "name": "Khmer", "required": True},
        {"code": "th", "name": "Thai", "required": False},
    ]}
    assert (await client.patch("/system/settings/content.languages", json={"value": json.dumps(grown)}, headers=owner)).status_code == 403
    assert (await client.patch("/system/settings/content.languages", json={"value": json.dumps(grown)}, headers=admin)).status_code == 200
    saved = json.loads((await client.get("/system", headers=owner)).json()["content.languages"])
    assert [lang["code"] for lang in saved["languages"]] == ["en", "km", "th"]
    # An event may now carry Thai too, and still needs only the needed languages.
    events = json.loads(json.dumps(CITY_EVENTS))
    events["events"][0]["name"]["th"] = "ภชุมบิณฑ์"
    assert (await client.patch("/system/settings/world.events", json={"value": json.dumps(events)}, headers=admin)).status_code == 200
    saved_events = json.loads((await client.get("/system", headers=owner)).json()["world.events"])
    assert saved_events["events"][0]["name"]["th"] == "ภชุมบิณฑ์"


@pytest.mark.parametrize("languages", [
    [],
    [{"code": "en", "name": "English", "required": False}],
    [{"code": "en", "name": "English", "required": True}, {"code": "en", "name": "Again", "required": False}],
    [{"code": "English", "name": "English", "required": True}],
])
async def test_bad_content_languages_are_rejected(client, admin, languages):
    result = await client.patch("/system/settings/content.languages", json={"value": json.dumps({"languages": languages})}, headers=admin)
    assert result.status_code == 400


async def test_a_newly_needed_language_is_checked_on_events(client, admin):
    needed = {"languages": [
        {"code": "en", "name": "English", "required": True},
        {"code": "km", "name": "Khmer", "required": True},
        {"code": "th", "name": "Thai", "required": True},
    ]}
    assert (await client.patch("/system/settings/content.languages", json={"value": json.dumps(needed)}, headers=admin)).status_code == 200
    result = await client.patch("/system/settings/world.events", json={"value": json.dumps(CITY_EVENTS)}, headers=admin)
    assert result.status_code == 400
    assert "th" in result.json()["error"]["message"]


async def test_world_school_hours(client, admin, owner, db):
    from datetime import date

    from app.models.city_program import DEFAULT, school_hours, week_ahead

    base = "/system/settings/world.school."
    values = (await client.get("/system", headers=owner)).json()
    assert [values["world.school." + key] for key in ["start", "split", "end"]] == ["07:00", "12:00", "17:00"]
    assert values["world.school.saturday"] and not values["world.school.sunday"]
    assert (await client.patch(base + "split", headers=owner, json={"value": "11:30"})).status_code == 403
    assert (await client.patch(base + "split", headers=admin, json={"value": "18:00"})).status_code == 400
    for key, value in [("start", "07:30"), ("split", "11:30"), ("end", "17:30"), ("sunday", True)]:
        assert (await client.patch(base + key, headers=admin, json={"value": value})).status_code == 200
    school = await school_hours(db)
    assert "Market Day" not in week_ahead(DEFAULT, date(2026, 12, 20), {}, "en", school)
    assert "Market Day" in week_ahead(DEFAULT, date(2026, 12, 20), {"schoolShift": "morning"}, "en", school)


LIBRARY = {"look": "sea", "readers": 5, "places": [{"id": "window", "floor": 1}, {"id": "tree", "floor": 0}],
           "shelves": [{"category": "Animals", "colour": "#2563eb", "floor": 2}]}


async def test_the_3d_library_is_an_operators_to_set_out(client, admin, owner):
    body = {"value": json.dumps(LIBRARY)}
    assert (await client.patch("/system/settings/world.library", json=body, headers=owner)).status_code == 403
    assert (await client.patch("/system/settings/world.library", json=body, headers=admin)).status_code == 200
    assert json.loads((await client.get("/system", headers=owner)).json()["world.library"]) == LIBRARY


@pytest.mark.parametrize("change", [
    {"look": "gold"}, {"readers": 10}, {"places": []}, {"places": [{"id": "roof", "floor": 0}]},
    {"places": LIBRARY["places"] * 2}, {"places": [{"id": "tree", "floor": 3}]}, {"places": [{"id": "tree", "floor": 0, "hidden": True}]},
    {"shelves": LIBRARY["shelves"] * 2}, {"shelves": [{"category": "A", "colour": "red", "floor": 0}]},
])
async def test_an_invalid_library_is_rejected(client, admin, change):
    body = {"value": json.dumps({**LIBRARY, **change})}
    assert (await client.patch("/system/settings/world.library", json=body, headers=admin)).status_code == 400
