"""Skill registration is deployment data; publication survives restarts."""

from datetime import timedelta

from app.models.common import now
from app.plan_defaults import DEFAULT_PLANS
from app.repos import plans as plans_repo
from app.repos import skills as skills_repo
from app.repos import subscriptions as subs_repo
from app.repos import users
from app.security import passwords
from app.skill_defaults import load_defaults


def _bundled(skill_id: str) -> dict:
    """One bundled skill, by name.

    These tests are about counting specifically — its fifteen lessons, its
    feature list, its id in every URL below — so they have to name it. They took
    `load_defaults()[0]`, which meant the same thing only while counting was the
    only skill in the build: the seed file is sorted by id, so the day a skill
    sorting before it shipped, four tests seeded one skill and then asked the API
    about another.
    """
    for item in load_defaults():
        if item["id"] == skill_id:
            return item
    raise AssertionError(f"no bundled skill {skill_id!r} in skill_defaults.json")


async def _operator(client, db) -> dict[str, str]:
    await users.create(
        db,
        "skill-developer@example.com",
        passwords.hash_password("123456"),
        # Publishing a skill reaches every family: the Koda owner's call.
        platform_role="core",
    )
    tokens = (
        await client.post(
            "/auth/login",
            json={"email": "skill-developer@example.com", "password": "123456"},
        )
    ).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


async def test_deployment_registers_bundled_skills_in_mongo(db):
    defaults = load_defaults()
    # Every skill in the build is registered, not merely the first one — and the
    # count is not pinned, or shipping a skill fails the API's tests.
    assert defaults, "skill_defaults.json is empty; run `npm run skills:seed`"
    assert "counting" in {item["id"] for item in defaults}
    seeded = sum([await skills_repo.seed_default(db, item) for item in defaults])
    assert seeded == len(defaults)

    registered = await skills_repo.get(db, "counting")
    assert registered is not None
    assert registered["version"] == "1.0.0"
    assert registered["status"] == "published"
    assert registered["publishedBy"]["id"] == "deploy"

    # Every lesson in the seed reached Mongo, checked against the seed rather
    # than against a number. What this test is about is that nothing is dropped
    # on the way in; adding a lesson to a skill is a normal thing to do, and the
    # comment above already says a pinned count is how shipping breaks the API's
    # tests — this was the same mistake one assertion further down.
    assert len(registered["lessons"]) == len(_bundled("counting")["lessons"])
    assert registered["lessons"], "counting was registered with no lessons"


async def test_operator_publishes_on_server_and_every_reader_sees_it(client, db, signup_body):
    default = _bundled("counting")
    await skills_repo.seed_default(db, {**default, "status": "draft"})
    operator = await _operator(client, db)

    published = await client.patch(
        "/skills/counting/publication",
        json={"status": "published"},
        headers=operator,
    )
    assert published.status_code == 200, published.text
    assert published.json()["status"] == "published"
    assert published.json()["rev"] == 2
    assert published.json()["publishedBy"]["displayName"] == "skill-developer@example.com"
    assert published.json()["publishedAt"] > 0

    family = (await client.post("/auth/signup", json=signup_body())).json()
    listing = await client.get(
        "/skills", headers={"Authorization": f"Bearer {family['accessToken']}"}
    )
    assert listing.status_code == 200, listing.text
    assert listing.json()["skills"][0]["status"] == "published"

    withdrawn = await client.patch(
        "/skills/counting/publication",
        json={"status": "draft"},
        headers=operator,
    )
    assert withdrawn.status_code == 200, withdrawn.text
    assert withdrawn.json()["publishedBy"] == published.json()["publishedBy"]
    assert withdrawn.json()["publishedAt"] == published.json()["publishedAt"]
    assert withdrawn.json()["statusChangedBy"]["id"] == published.json()["publishedBy"]["id"]
    assert withdrawn.json()["statusChangedAt"] >= withdrawn.json()["publishedAt"]


async def test_publishing_announces_straight_away_and_withdrawing_does_not(
    client, db, monkeypatch
):
    from app.services import tasks as task_service

    announced: list[object] = []

    async def record(db):
        announced.append(db)
        return 0

    monkeypatch.setattr(task_service, "announce_new_skills", record)
    await skills_repo.seed_default(db, {**_bundled("counting"), "status": "draft"})
    operator = await _operator(client, db)

    published = await client.patch(
        "/skills/counting/publication", json={"status": "published"}, headers=operator
    )
    assert published.status_code == 200, published.text
    assert len(announced) == 1

    withdrawn = await client.patch(
        "/skills/counting/publication", json={"status": "draft"}, headers=operator
    )
    assert withdrawn.status_code == 200, withdrawn.text
    assert len(announced) == 1


async def test_deploy_refreshes_metadata_without_overwriting_publication(db):
    default = _bundled("counting")
    await skills_repo.seed_default(db, {**default, "status": "draft"})
    await skills_repo.set_status(
        db, "counting", "published", {"id": "developer", "displayName": "Developer"}
    )
    await skills_repo.set_configuration(
        db,
        "counting",
        {
            "isEnabled": False,
            "title": "Counting Adventure",
            "tagline": "Managed on the server",
            "thumbnail": "apple",
            "features": [{"id": "sound", "isEnabled": False}],
            "settings": {"speechRate": 1.4},
            "lessonContent": {"lesson-1": {"title": "Managed title"}},
        },
        {"id": "developer", "displayName": "Developer"},
    )

    changed = {
        **default,
        "name": "A New Display Name",
        "status": "draft",
        "title": "A deploy must not restore this either",
        "tagline": "A deploy must not restore this",
        "settings": {"speechRate": 0.5},
    }
    assert not await skills_repo.seed_default(db, changed)
    registered = await skills_repo.get(db, "counting")
    assert registered is not None
    assert registered["name"] == "A New Display Name"
    assert registered["status"] == "published"
    assert registered["isEnabled"] is False
    assert registered["tagline"] == "Managed on the server"
    # The operator's rename outlives the deploy that renamed the skill in code.
    assert registered["title"] == "Counting Adventure"
    assert registered["settings"] == {"speechRate": 1.4}
    assert registered["lessonContent"]["lesson-1"]["title"] == "Managed title"


async def test_family_can_read_but_cannot_publish(client, db, signup_body):
    await skills_repo.seed_default(db, _bundled("counting"))
    family = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {family['accessToken']}"}

    assert (await client.get("/skills", headers=auth)).status_code == 200
    refused = await client.patch(
        "/skills/counting/publication", json={"status": "draft"}, headers=auth
    )
    assert refused.status_code == 403
    refused_config = await client.put(
        "/skills/counting/configuration",
        json={"isEnabled": False, "features": [], "settings": {}, "lessonContent": {}},
        headers=auth,
    )
    assert refused_config.status_code == 403


async def test_lesson_access_is_decided_by_the_effective_subscription(
    client, db, signup_body
):
    skill = _bundled("counting")
    skill["features"] = [
        {
            **feature,
            "isEnabled": True,
        }
        if feature.get("id") == "premium_lessons"
        else feature
        for feature in skill["features"]
    ]
    skill["settings"] = {**skill["settings"], "freeLessons": 1}
    await skills_repo.seed_default(db, skill)
    for plan in DEFAULT_PLANS:
        await plans_repo.seed_default(db, plan)

    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {tokens['accessToken']}"}
    me = (await client.get("/auth/me", headers=auth)).json()
    first, second = skill["lessons"][:2]

    free = await client.get(
        f"/skills/counting/lessons/{first['id']}/access", headers=auth
    )
    assert free.status_code == 200, free.text
    assert free.json()["tier"] == "free"

    refused = await client.get(
        f"/skills/counting/lessons/{second['id']}/access", headers=auth
    )
    assert refused.status_code == 402, refused.text
    assert refused.json()["error"]["code"] == "premium_lesson_required"

    await subs_repo.set_plan(
        db,
        me["familyId"],
        plan_id="family",
        status="active",
        current_period_end=now() + timedelta(days=30),
        actor_id="test",
    )
    paid = await client.get(
        f"/skills/counting/lessons/{second['id']}/access", headers=auth
    )
    assert paid.status_code == 200, paid.text
    assert paid.json()["tier"] == "premium"


async def test_lesson_access_rejects_unknown_lessons(client, db, signup_body):
    await skills_repo.seed_default(db, _bundled("counting"))
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    auth = {"Authorization": f"Bearer {tokens['accessToken']}"}

    missing = await client.get(
        "/skills/counting/lessons/not-a-lesson/access", headers=auth
    )
    assert missing.status_code == 404
    assert missing.json()["error"]["code"] == "lesson_not_found"


async def test_operator_saves_the_complete_skill_manager_configuration(client, db):
    await skills_repo.seed_default(db, _bundled("counting"))
    operator = await _operator(client, db)
    configuration = {
        "isEnabled": False,
        "title": "Counting Adventure",
        "tagline": "Server listing",
        "thumbnail": "apple",
        "features": [{"id": "sound", "name": "Sound", "isEnabled": False}],
        "settings": {"speechRate": 1.4, "hapticIntensity": "strong"},
        "lessonContent": {
            "count-in-a-row": {
                "title": "Server-authored title",
                "prompts": {"intro": "Count every object."},
            }
        },
    }

    saved = await client.put(
        "/skills/counting/configuration", json=configuration, headers=operator
    )
    assert saved.status_code == 200, saved.text
    body = saved.json()
    assert body["isEnabled"] is False
    assert body["title"] == "Counting Adventure"
    # The manifest still says what the code calls it. A rename is a listing
    # edit, not an identity change, so `name` and `id` are untouched.
    assert body["name"] == _bundled("counting")["name"]
    assert body["id"] == "counting"
    assert body["tagline"] == "Server listing"
    assert body["settings"]["speechRate"] == 1.4
    assert body["lessonContent"]["count-in-a-row"]["title"] == "Server-authored title"
    assert body["configurationChangedBy"]["displayName"] == "skill-developer@example.com"
    assert body["configurationChangedAt"] > 0

    listing = (await client.get("/skills", headers=operator)).json()["skills"][0]
    assert listing["features"][0]["isEnabled"] is False
    assert listing["thumbnail"] == "apple"


async def test_deploy_adds_a_feature_a_later_release_declares_and_keeps_the_operator_s_switches(db):
    default = _bundled("number-merge")
    first = [f for f in default["features"] if f["id"] != "group_play"]
    await skills_repo.seed_default(db, {**default, "features": first})
    # An operator switches one of the original features off.
    await db.skill_registry.update_one(
        {"id": "number-merge", "features.id": first[0]["id"]}, {"$set": {"features.$.isEnabled": False}}
    )

    later = {**default, "features": [*first, {"id": "group_play", "name": "Play together", "isEnabled": True}]}
    await skills_repo.seed_default(db, later)
    await skills_repo.seed_default(db, later)  # and again: never added twice

    features = (await skills_repo.get(db, "number-merge"))["features"]
    assert [f["id"] for f in features].count("group_play") == 1
    assert next(f for f in features if f["id"] == "group_play")["isEnabled"] is True
    assert next(f for f in features if f["id"] == first[0]["id"])["isEnabled"] is False


async def test_deploy_adds_a_setting_a_later_release_declares_and_keeps_the_operator_s_values(db):
    default = _bundled("number-merge")
    first = {k: v for k, v in (default.get("settings") or {}).items() if k != "freeLessons"}
    first["speechRate"] = 1.0
    await skills_repo.seed_default(db, {**default, "settings": first})
    # An operator changes the original setting.
    await db.skill_registry.update_one({"id": "number-merge"}, {"$set": {"settings.speechRate": 1.5}})

    later = {**default, "settings": {**first, "freeLessons": 10}}
    await skills_repo.seed_default(db, later)
    settings = (await skills_repo.get(db, "number-merge"))["settings"]
    assert settings["freeLessons"] == 10
    assert settings["speechRate"] == 1.5

    # A value the operator sets afterwards survives the next deploy.
    await db.skill_registry.update_one({"id": "number-merge"}, {"$set": {"settings.freeLessons": 3}})
    await skills_repo.seed_default(db, later)
    assert (await skills_repo.get(db, "number-merge"))["settings"]["freeLessons"] == 3
