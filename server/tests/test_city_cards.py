"""SC12a · City Studio cards: drafts, the publish check per language, who may do what."""

import json
from pathlib import Path

import pytest

from app.repos import city_cards as repo

SEED = json.loads((Path(__file__).parent.parent / "app" / "city_card_seed.json").read_text())

QUESTION = {
    "kind": "question",
    "place": "shop",
    "topics": ["money"],
    "ages": [8, 12],
    "text": {"en": "3 apples cost 1,500 riel. How much is 1 apple?", "km": "ផ្លែប៉ោម 3 ផ្លែ តម្លៃ 1,500 រៀល។ មួយផ្លែតម្លៃប៉ុន្មាន?"},
    "choices": [{"text": {"en": "300", "km": "300"}}, {"text": {"en": "500", "km": "500"}}, {"text": {"en": "1,000", "km": "1,000"}}],
    "answer": 1,
    "after": {"en": "Yes! 1,500 ÷ 3 = 500 riel.", "km": "ត្រូវហើយ! 1,500 ÷ 3 = 500 រៀល។"},
    "picture": "kit-coin",
}


@pytest.fixture(autouse=True)
async def seeded(db):
    await repo.ensure_seed(db, SEED)


async def _login(client, db, email, role):
    from app.repos import users
    from app.security import passwords

    await users.create(db, email, passwords.hash_password("correct horse battery"), platform_role=role)
    tokens = (await client.post("/auth/login", json={"email": email, "password": "correct horse battery"})).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


@pytest.fixture
async def owner(client, db):
    return await _login(client, db, "owner@example.com", "core")


@pytest.fixture
async def teacher(client, db):
    return await _login(client, db, "teacher@example.com", "creator")


@pytest.fixture
async def family(client, signup_body):
    tokens = (await client.post("/auth/signup", json=signup_body())).json()
    return {"Authorization": f"Bearer {tokens['accessToken']}"}


async def test_the_twenty_sign_facts_are_live_once_with_their_ids_and_digits(client, family, db):
    await repo.ensure_seed(db, SEED)
    cards = (await client.get("/city-cards", headers=family)).json()["cards"]
    assert len(cards) == 20 and all(c["place"] == "signs" and c["kind"] == "fact" for c in cards)
    # Ids kept, so a child's "seen" marks stay; Khmer uses 0–9 like the rest of the app.
    spider = next(c for c in cards if c["id"] == "spider-legs")
    assert spider["text"]["km"] == "សត្វពីងពាងមានជើង 8។" and spider["picture"] == "sign-spider-legs"
    assert "createdBy" not in spider and "status" not in spider


async def test_a_family_cannot_open_the_studio(client, family):
    assert (await client.get("/city-cards/studio", headers=family)).status_code == 403
    assert (await client.post("/city-cards/studio", json=QUESTION, headers=family)).status_code == 403


async def test_a_draft_is_saved_with_its_problems_and_published_once_ready(client, owner, family):
    half = {**QUESTION, "text": {"en": QUESTION["text"]["en"]}, "answer": None}
    made = await client.post("/city-cards/studio", json=half, headers=owner)
    assert made.status_code == 201
    card = made.json()
    assert card["status"] == "draft" and card["id"] == "3-apples-cost-1-500-riel-how-much-is-1-a"
    assert card["issues"] == ["text", "answer"]
    refused = await client.post(f"/city-cards/studio/{card['id']}/status", json={"status": "published"}, headers=owner)
    assert refused.status_code == 422
    # Drafts never reach phones.
    assert all(c["id"] != card["id"] for c in (await client.get("/city-cards", headers=family)).json()["cards"])

    fixed = await client.patch(f"/city-cards/studio/{card['id']}", json={"text": QUESTION["text"], "answer": 1}, headers=owner)
    assert fixed.json()["issues"] == []
    live = await client.post(f"/city-cards/studio/{card['id']}/status", json={"status": "published"}, headers=owner)
    assert live.status_code == 200
    shown = next(c for c in (await client.get("/city-cards", headers=family)).json()["cards"] if c["id"] == card["id"])
    assert shown["answer"] == 1 and len(shown["choices"]) == 3


async def test_a_needed_language_added_later_is_checked_and_an_optional_one_is_not(client, owner, db):
    grown = [
        {"code": "en", "name": "English", "required": True},
        {"code": "km", "name": "Khmer", "required": True},
        {"code": "th", "name": "Thai", "required": False},
    ]
    await db.system_settings.update_one(
        {"settingId": "content.languages"}, {"$set": {"value": json.dumps({"languages": grown})}}, upsert=True
    )
    card = (await client.post("/city-cards/studio", json=QUESTION, headers=owner)).json()
    assert card["issues"] == []
    grown[2]["required"] = True
    await db.system_settings.update_one(
        {"settingId": "content.languages"}, {"$set": {"value": json.dumps({"languages": grown})}}, upsert=True
    )
    again = (await client.get("/city-cards/studio", headers=owner)).json()["cards"]
    assert next(c for c in again if c["id"] == card["id"])["issues"] == ["text", "choices", "after"]


async def test_a_creator_drafts_and_only_the_owner_publishes(client, owner, teacher):
    card = (await client.post("/city-cards/studio", json=QUESTION, headers=teacher)).json()
    mine = (await client.get("/city-cards/studio", headers=teacher)).json()
    assert [c["id"] for c in mine["cards"]] == [card["id"]] and mine["canPublish"] is False
    assert (await client.post(f"/city-cards/studio/{card['id']}/status", json={"status": "published"}, headers=teacher)).status_code == 403
    assert (await client.post(f"/city-cards/studio/{card['id']}/status", json={"status": "published"}, headers=owner)).status_code == 200
    assert (await client.patch(f"/city-cards/studio/{card['id']}", json={"picture": ""}, headers=teacher)).status_code == 403


async def test_a_card_children_may_have_seen_is_turned_off_never_deleted(client, owner, family):
    assert (await client.delete("/city-cards/studio/sun-star", headers=owner)).status_code == 409
    off = await client.post("/city-cards/studio/sun-star/status", json={"status": "off"}, headers=owner)
    assert off.status_code == 200
    assert all(c["id"] != "sun-star" for c in (await client.get("/city-cards", headers=family)).json()["cards"])
    assert (await client.post("/city-cards/studio/sun-star/status", json={"status": "published"}, headers=owner)).status_code == 200
    draft = (await client.post("/city-cards/studio", json=QUESTION, headers=owner)).json()
    assert (await client.delete(f"/city-cards/studio/{draft['id']}", headers=owner)).status_code == 204

    # A new card never takes an id a card once had.
    async def new_id(words):
        made = await client.post("/city-cards/studio", json={**QUESTION, "text": {"en": words, "km": "x"}}, headers=owner)
        return made.json()["id"]

    assert await new_id("The Sun is a star.") == "the-sun-is-a-star"
    assert await new_id("Sun star") == "sun-star-2"


async def test_a_live_card_must_stay_ready(client, owner):
    bad = await client.patch("/city-cards/studio/sun-star", json={"text": {"en": "Only English now"}}, headers=owner)
    assert bad.status_code == 422


@pytest.mark.parametrize(
    "change",
    [
        {"place": "moon"},
        {"kind": "riddle"},
        {"topics": ["dragons"]},
        {"ages": [3, 30]},
        {"picture": "Not An Id"},
        {"choices": [{"text": {"en": str(n)}} for n in range(5)]},
    ],
)
async def test_bad_cards_are_refused(client, owner, change):
    result = await client.post("/city-cards/studio", json={**QUESTION, **change}, headers=owner)
    assert result.status_code in (400, 422)


async def test_city_program_permissions_and_publish_checks(client, owner, teacher, family):
    path = "/city-cards/program"
    live = (await client.get(path, headers=family)).json()
    assert len(live["visits"]) == 7
    assert (await client.get(path + "/drafts", headers=family)).status_code == 403
    assert (await client.put(path + "/publish", headers=teacher, json=live)).status_code == 403
    visit = live["visits"][0]
    visit["name"] = {"en": "Story time"}
    assert (await client.put(path + "/draft", headers=teacher, json=live)).status_code == 200
    drafts = (await client.get(path + "/drafts", headers=owner)).json()
    assert drafts["drafts"][0]["body"] == live
    assert drafts["live"] != live
    assert (await client.put(path + "/publish", headers=owner, json=live)).status_code == 422
    visit["name"]["km"] = "ពេលនិទានរឿង"
    assert (await client.put(path + "/publish", headers=owner, json=live)).status_code == 200
    assert (await client.get(path, headers=family)).json() == live
    visit["questions"].pop()
    assert (await client.put(path + "/publish", headers=owner, json=live)).status_code == 422


def test_city_week_ahead_uses_local_family_hours():
    from datetime import date

    from app.models.city_program import DEFAULT, week_ahead

    sunday = date(2026, 12, 20)
    week = week_ahead(DEFAULT, sunday, {}, "km")
    assert "រាត្រី" in week and "Star night" not in week
    restricted = week_ahead(DEFAULT, sunday, {"allowedHours": {"from": 8, "to": 16}}, "en")
    assert "Market Day" in restricted and "Star night" not in restricted and "Sophea" not in restricted


async def test_city_program_keeps_an_optional_picture_per_growth_stage(client, owner):
    path = "/city-cards/program"
    live = (await client.get(path, headers=owner)).json()
    stages = len(live["growth"]["library"]["stages"])
    live["growth"]["library"]["pictures"] = ["", "kit-tree"] + [""] * (stages - 2)
    saved = (await client.put(path + "/draft", headers=owner, json=live)).json()
    assert saved["growth"]["library"]["pictures"][1] == "kit-tree"
    assert "pictures" not in saved["growth"]["school"]
    live["growth"]["library"]["pictures"] = ["no spaces allowed"]
    assert (await client.put(path + "/draft", headers=owner, json=live)).status_code == 422
