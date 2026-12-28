"""The shared art library is durable Mongo data with guarded management APIs."""

from app.art_defaults import load_defaults
from app.repos import art as art_repo
from app.repos import users
from app.security import passwords


async def _operator(client, db, role: str = "developer") -> dict[str, str]:
    await users.create(
        db,
        f"{role}@example.com",
        passwords.hash_password("123456"),
        platform_role=role,
    )
    tokens = (
        await client.post(
            "/auth/login", json={"email": f"{role}@example.com", "password": "123456"}
        )
    ).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


async def test_badge_webp_replacement_and_reset(client, db, signup_body):
    badge = next(item for item in load_defaults() if item["id"] == "badge-first-steps")
    await art_repo.seed_default(db, badge)
    admin = await _operator(client, db, role="core")
    owner = (await client.post("/auth/signup", json=signup_body())).json()
    parent = {"Authorization": f"Bearer {owner['accessToken']}"}
    endpoint = "/art/badge-first-steps/badge-image"
    webp = "UklGRkAAAABXRUJQVlA4WAoAAAAQAAAAAAAAAAAAQUxQSAIAAAAAAFZQOCAYAAAAMAEAnQEqAQABAAFAJiWkAANwAP79NmgA"

    assert (await client.put(endpoint, headers=parent, json={"data": webp})).status_code == 403
    assert (await client.put(endpoint, headers=admin, json={"data": "bm90LWEtcGhvdG8="})).status_code == 400
    saved = await client.put(endpoint, headers=admin, json={"data": webp})
    assert saved.status_code == 200, saved.text
    assert saved.json()["badgeImage"] == f"data:image/webp;base64,{webp}"
    assert saved.json()["markup"] == badge["markup"]

    listed = await client.get("/art", headers=parent)
    assets = listed.json()["assets"]
    assert next(asset for asset in assets if asset["id"] == badge["id"])["badgeImage"] == saved.json()["badgeImage"]

    reset = await client.put(endpoint, headers=admin, json={"data": None})
    assert reset.status_code == 200, reset.text
    assert reset.json()["badgeImage"] is None
    assert reset.json()["markup"] == badge["markup"]


async def test_bundled_art_seeds_and_survives_edits(db):
    defaults = load_defaults()
    # Not a fixed count. Dropping a new .svg into src/assets/svg is a normal
    # thing to do — the README invites it — so an exact number here fails on
    # every new drawing, and a test that must be edited each time is a test that
    # gets edited without being read. The guard worth keeping is that the file is
    # populated at all, and that a second boot changes nothing.
    assert defaults, "art_defaults.json is empty — did generate-art-seed.mjs run?"
    first = [await art_repo.seed_default(db, item) for item in defaults]
    assert first.count("created") == len(defaults)

    assert all(r == "kept" for r in [await art_repo.seed_default(db, item) for item in defaults])

    await art_repo.put(db, "apple", "food", "<svg><circle r='4'/></svg>", "developer")
    assert all(r == "kept" for r in [await art_repo.seed_default(db, item) for item in defaults])
    apple = await art_repo.get(db, "apple")
    assert apple and apple["category"] == "food"
    assert apple["markup"] == "<svg><circle r='4'/></svg>"


async def test_a_redrawn_file_reaches_a_row_the_seed_still_owns(db):
    """The point of the whole mechanism.

    The library is read before the bundle, so before this a file edit was
    invisible on any deployment that had already booted: the `.svg` in the repo
    and the artwork on screen were two different things with no way to converge.
    """
    apple = next(item for item in load_defaults() if item["id"] == "apple")
    assert await art_repo.seed_default(db, apple) == "created"

    redrawn = {**apple, "markup": "<svg viewBox='0 0 10 10'><circle r='4' fill='currentColor'/></svg>"}
    assert await art_repo.seed_default(db, redrawn) == "updated"

    row = await art_repo.get(db, "apple")
    assert row and row["markup"] == redrawn["markup"]
    assert row["updatedBy"] == "seed", "still the seed's, so the next change lands too"
    assert row["rev"] == 2

    # And it settles: the same file on the next boot is not a write.
    assert await art_repo.seed_default(db, redrawn) == "kept"


async def test_a_redrawn_file_does_not_overwrite_an_operator(db):
    apple = next(item for item in load_defaults() if item["id"] == "apple")
    await art_repo.seed_default(db, apple)
    await art_repo.put(db, "apple", "food", "<svg><circle r='4'/></svg>", "developer")

    redrawn = {**apple, "markup": "<svg viewBox='0 0 10 10'><rect width='3' height='3'/></svg>"}
    assert await art_repo.seed_default(db, redrawn) == "kept"

    row = await art_repo.get(db, "apple")
    assert row and row["markup"] == "<svg><circle r='4'/></svg>"
    assert row["category"] == "food"


async def test_a_save_that_changed_nothing_follows_the_file_again(db):
    """A bulk save marked untouched art as an operator's; a redraw must still land."""
    apple = next(item for item in load_defaults() if item["id"] == "apple")
    await art_repo.seed_default(db, apple)
    # Saved by a person with the drawing unchanged.
    await db.art_assets.update_one({"id": "apple"}, {"$set": {"updatedBy": "u_someone"}})

    assert await art_repo.seed_default(db, apple) == "kept", "same file, nothing to do"

    redrawn = {**apple, "markup": "<svg viewBox='0 0 10 10'><circle r='4' fill='#EC4899'/></svg>"}
    assert await art_repo.seed_default(db, redrawn) == "updated"
    row = await art_repo.get(db, "apple")
    assert row and row["markup"] == redrawn["markup"]
    assert row["updatedBy"] == "seed"


async def test_a_row_seeded_before_hashes_existed_converges_on_its_file(db):
    """Every deployment already running is in this state: seed-owned, no hash."""
    apple = next(item for item in load_defaults() if item["id"] == "apple")
    await db.art_assets.insert_one(
        {
            "id": "apple",
            "category": apple["category"],
            "markup": "<svg><!-- whatever shipped that day --></svg>",
            "rev": 1,
            "updatedBy": "seed",
            "deletedAt": None,
        }
    )

    assert await art_repo.seed_default(db, apple) == "updated"
    row = await art_repo.get(db, "apple")
    assert row and row["markup"] == apple["markup"]
    assert row["seedHash"] == art_repo.seed_digest(apple)


async def test_operator_can_create_rename_list_and_delete_art(client, db):
    auth = await _operator(client, db)

    created = await client.put(
        "/art/red-apple",
        json={"category": "fruits", "markup": "<svg viewBox='0 0 10 10'><circle r='4'/></svg>"},
        headers=auth,
    )
    assert created.status_code == 200, created.text
    assert created.json()["created"] is True
    assert created.json()["category"] == "fruits"

    renamed = await client.patch(
        "/art/red-apple", json={"toId": "green-apple", "category": "food"}, headers=auth
    )
    assert renamed.status_code == 200, renamed.text
    assert renamed.json()["id"] == "green-apple"

    listing = await client.get("/art", headers=auth)
    assert [item["id"] for item in listing.json()["assets"]] == ["green-apple"]

    assert (await client.delete("/art/green-apple", headers=auth)).status_code == 204
    assert (await client.get("/art", headers=auth)).json()["assets"] == []


async def test_family_can_browse_but_cannot_change_shared_art(client, signup_body, db):
    owner = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {owner['accessToken']}"}

    assert (await client.get("/art", headers=auth)).status_code == 200
    refused = await client.put(
        "/art/apple", json={"category": "fruits", "markup": "<svg/>"}, headers=auth
    )
    assert refused.status_code == 403
    assert refused.json()["error"]["code"] == "not_an_operator"


async def test_art_api_refuses_executable_svg(client, db):
    auth = await _operator(client, db, "admin")
    response = await client.put(
        "/art/bad", json={"category": "tests", "markup": "<svg><script>alert(1)</script></svg>"},
        headers=auth,
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "unsafe_svg"


async def test_deleted_seed_asset_does_not_return_on_restart(db):
    apple = next(item for item in load_defaults() if item["id"] == "apple")
    await art_repo.seed_default(db, apple)
    assert await art_repo.delete(db, "apple", "admin")
    # "kept" is the seeder declining to act, which is the whole guarantee: a
    # tombstone outranks the bundle exactly as an operator's edit does.
    assert await art_repo.seed_default(db, apple) == "kept"
    assert await art_repo.get(db, "apple") is None


async def test_retire_home_banner_keeps_operator_art(db):
    assert all(item["id"] != "home-hero" for item in load_defaults())
    await art_repo.put(db, "home-hero", "home", "<svg/>", "seed")
    await art_repo.retire_home_banner(db)
    assert await art_repo.get(db, "home-hero") is None
    await art_repo.put(db, "home-hero", "home", "<svg/>", "operator")
    await art_repo.retire_home_banner(db)
    assert await art_repo.get(db, "home-hero") is not None
