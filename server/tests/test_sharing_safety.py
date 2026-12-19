"""The three safety rules for what children share with other children."""

from app.services import sharing
from tests.test_leaderboard_weekly import auth, completed, connect, family_with_child, opt_in, opt_in_public
from tests.test_study_feed import aged, feed, today


def test_picked_names_and_typed_names():
    assert sharing.is_picked("SunnyOtter")
    assert not sharing.is_picked("Thana Sok")
    assert not sharing.is_picked("sunnyotter")
    # A typed name never reaches a stranger; the stand-in is steady and itself picked.
    assert sharing.public_name("Thana Sok", "l_1") == sharing.public_name("Thana Sok", "l_1")
    assert sharing.is_picked(sharing.public_name("Thana Sok", "l_1"))
    assert sharing.public_name("SunnyOtter", "l_1") == "SunnyOtter"
    assert sharing.has_digit_run("Mia 012345")
    assert not sharing.has_digit_run("Mia 7")


async def test_public_needs_a_picked_name_and_no_name_holds_a_number(client, signup_body):
    parent, learner, _ = await family_with_child(client, signup_body, "p@example.com", "Mia")
    base = {"confirmed": True, "publicConfirmed": True}
    typed = await client.patch(
        f"/leaderboard/privacy/{learner['id']}", headers=auth(parent), json={**base, "visibility": "public", "nickname": "Mia Sok"}
    )
    assert typed.status_code == 422
    phone = await client.patch(
        f"/leaderboard/privacy/{learner['id']}", headers=auth(parent), json={**base, "visibility": "buddies", "nickname": "Mia 012345678"}
    )
    assert phone.status_code == 422
    picked = await client.patch(
        f"/leaderboard/privacy/{learner['id']}",
        headers=auth(parent),
        json={**base, "visibility": "public", "nickname": "SunnyOtter", "cheersFrom": "nobody"},
    )
    assert picked.status_code == 200, picked.text
    assert picked.json()["cheersFrom"] == "nobody"


async def test_public_board_is_one_age_group_by_picked_names(client, db, signup_body):
    viewer = await family_with_child(client, signup_body, "v@example.com", "Mia")
    same = await family_with_child(client, signup_body, "s@example.com", "Sam")
    older = await family_with_child(client, signup_body, "o@example.com", "Ola")
    await aged(db, viewer, 6)
    await aged(db, same, 7)
    await aged(db, older, 17)
    await opt_in_public(client, viewer, "BraveFox")
    await opt_in_public(client, same, "HappyPanda")
    # The legacy row below is shown under a made-up name from its id, which
    # can by chance be any picked name: keep the older child's name distinct.
    older_name = "CozyOtter" if sharing.made_up_name(same[1]["id"]) == "BoldOwl" else "BoldOwl"
    await opt_in_public(client, older, older_name)
    # A legacy public row with a typed name: shown, but never as typed.
    await db.leaderboard_privacy.update_one({"_id": same[1]["id"]}, {"$set": {"nickname": "Sam Sok"}})

    body = (await client.get(f"/leaderboard/public/{viewer[1]['id']}", headers=auth(viewer[0]))).json()

    names = [row["nickname"] for row in body["rows"]]
    assert older_name not in names
    assert "Sam Sok" not in str(body)
    assert sorted(names) == sorted(["BraveFox", sharing.made_up_name(same[1]["id"])])
    assert body["total"] == 2


async def test_no_birth_year_meets_nobody_on_public(client, db, signup_body):
    viewer = await family_with_child(client, signup_body, "v@example.com", "Mia")
    other = await family_with_child(client, signup_body, "s@example.com", "Sam")
    await aged(db, other, 7)
    await opt_in_public(client, viewer, "BraveFox")
    await opt_in_public(client, other, "HappyPanda")

    body = (await client.get(f"/leaderboard/public/{viewer[1]['id']}", headers=auth(viewer[0]))).json()
    assert [row["nickname"] for row in body["rows"]] == ["BraveFox"]


async def test_who_may_cheer_is_the_authors_parents_choice(client, db, signup_body):
    viewer = await family_with_child(client, signup_body, "v@example.com", "Mia")
    stranger = await family_with_child(client, signup_body, "s@example.com", "Sam")
    buddy = await family_with_child(client, signup_body, "b@example.com", "Bo")
    for family in (viewer, stranger, buddy):
        await aged(db, family, 9)
    await opt_in_public(client, stranger, "HappyPanda")  # default: buddies may cheer
    await connect(client, viewer, buddy)
    await opt_in(client, buddy, "RiverOwl")
    await completed(db, stranger, day=today(), correct=5, total=5, skillId="math", lessonId="a-1")
    await completed(db, buddy, day=today(), correct=5, total=5, skillId="math", lessonId="a-2")

    items = {item["nickname"]: item for item in (await feed(client, viewer))["items"]}
    assert items["HappyPanda"]["canCheer"] is False
    assert items["RiverOwl"]["canCheer"] is True

    refused = await client.post(f"/study-feed/{viewer[1]['id']}/cheer/{items['HappyPanda']['id']}", headers=auth(viewer[0]))
    assert refused.status_code == 403
    assert await db.notifications.count_documents({"kind": "friends.cheer"}) == 0

    # The buddy's parent turns cheers off: even a buddy cannot cheer now.
    await client.patch(
        f"/leaderboard/privacy/{buddy[1]['id']}",
        headers=auth(buddy[0]),
        json={"visibility": "buddies", "nickname": "RiverOwl", "confirmed": True, "cheersFrom": "nobody"},
    )
    items = {item["nickname"]: item for item in (await feed(client, viewer))["items"]}
    assert items["RiverOwl"]["canCheer"] is False
    assert (await client.post(f"/study-feed/{viewer[1]['id']}/cheer/{items['RiverOwl']['id']}", headers=auth(viewer[0]))).status_code == 403
