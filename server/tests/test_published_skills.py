"""The landing page names a subject only while children can open it."""

from app.repos import skills as skills_repo
from app.skill_defaults import load_defaults


async def test_a_visitor_sees_published_skills_only(client, db):
    counting, addition = (
        next(item for item in load_defaults() if item["id"] == skill) for skill in ("counting", "addition")
    )
    await skills_repo.seed_default(db, {**counting, "status": "published"})
    await skills_repo.seed_default(db, {**addition, "status": "draft"})
    answer = await client.get("/published-skills")
    assert answer.status_code == 200
    assert answer.json() == ["counting"]
