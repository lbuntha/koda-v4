"""Every system setting has one home in Admin."""

import pytest

from app.admin_layout import NOTIFICATIONS, SCREENS, TABS, place_of
from app.repos import system as system_repo
from app.repos import users
from app.security import passwords
from app.system_defaults import BY_ID, DEFAULT_SETTINGS


@pytest.fixture
async def admin(client, db):
    for setting in DEFAULT_SETTINGS:
        await system_repo.seed_default(db, setting)
    await users.create(db, "ops@example.com", passwords.hash_password("correct horse battery"), platform_role="admin")
    login = await client.post("/auth/login", json={"email": "ops@example.com", "password": "correct horse battery"})
    return {"Authorization": f"Bearer {login.json()['accessToken']}"}


@pytest.mark.parametrize("setting", DEFAULT_SETTINGS, ids=lambda s: s["settingId"])
def test_every_setting_has_a_tab(setting):
    assert place_of(setting).tab in (*TABS, NOTIFICATIONS)


def test_a_screen_is_only_named_for_a_setting_that_exists():
    assert set(SCREENS) <= set(BY_ID)


def test_the_retired_helper_is_drawn_nowhere_but_still_answered():
    for setting_id in ("ai.enabled", "ai.liveVoice", "ai.cost.talkInPerM"):
        assert place_of(BY_ID[setting_id]).screen == "none"


async def test_the_listing_says_where_and_what_it_shipped_with(client, admin):
    await client.patch("/system/settings/account.signupOpen", json={"value": False}, headers=admin)
    rows = {r["id"]: r for r in (await client.get("/system/settings", headers=admin)).json()["settings"]}

    assert (rows["account.signupOpen"]["tab"], rows["account.signupOpen"]["more"]) == ("system", False)
    assert rows["account.signupOpen"]["value"] is False
    assert rows["account.signupOpen"]["default"] is True
    assert rows["world.time.night"]["more"] is True
    assert rows["ui.kodaMascot"]["tab"] == "world"
    # A key's shipped value is as private as the key.
    assert rows["ai.geminiApiKey"]["default"] is None
    assert rows["ai.geminiApiKey"]["screen"] == "keys"


async def test_a_change_is_written_down_and_can_be_taken_back(client, admin):
    async def change(value):
        await client.patch("/system/settings/account.signupOpen", json={"value": value}, headers=admin)

    async def history(**params):
        return (await client.get("/system/history", params=params, headers=admin)).json()

    await change(False)
    await change(False)  # nothing moved, so nothing to tell
    page = await history()
    [row] = page["changes"]
    assert (row["settingId"], row["from"], row["to"], row["by"], row["canUndo"]) == (
        "account.signupOpen", True, False, "ops@example.com", True
    )
    assert page["next"] is None
    assert (await history(before=row["at"]))["changes"] == []

    undone = await client.post(f"/system/history/{row['id']}/undo", headers=admin)
    assert undone.json()["value"] is True
    # Already back: the same change cannot be taken back twice.
    assert (await client.post(f"/system/history/{row['id']}/undo", headers=admin)).status_code == 409


async def test_a_key_is_only_ever_changed(client, admin, db):
    await client.patch("/system/settings/ai.geminiApiKey", json={"value": "a-made-up-test-key"}, headers=admin)
    [row] = (await client.get("/system/history", headers=admin)).json()["changes"]
    assert (row["from"], row["to"], row["canUndo"]) == (None, None, False)
    assert "a-made-up-test-key" not in str(await db.setting_history.find_one({}))


async def test_a_parent_does_not_read_it(client, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    headers = {"Authorization": f"Bearer {tokens['accessToken']}"}
    assert (await client.get("/system/history", headers=headers)).status_code == 403
