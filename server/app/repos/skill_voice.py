"""A skill's voice in another language. One row per (skill, language, line).

A skill ships its English voice inside the app (`src/skills/<id>/audio/`). The
other languages are recorded later, in Studio, and live here instead, so a new
Khmer line reaches children without a new build.

`text` is the line exactly as the app says it in that language — the app plays
a clip by looking up the sentence it is about to say, so the sentence is the
key. If the wording is changed later the app simply stops finding the old clip
and falls back, rather than playing a recording of words that are no longer on
screen. `base` is the English line it was made from, kept so Studio can show
the pair and notice when the English moved on.

The audio bytes live in `audio_store` beside the Library's recordings; a row
holds only the clip id.
"""

from typing import Any

from motor.motor_asyncio import AsyncIOMotorDatabase

from app.models.common import now


async def rows(db: AsyncIOMotorDatabase, skill: str, lang: str, *, approved_only: bool) -> list[dict[str, Any]]:
    query: dict[str, Any] = {"skill": skill, "lang": lang}
    if approved_only:
        query["status"] = "approved"
    return await db.skill_voice.find(query, {"_id": 0}).sort("text", 1).to_list(length=None)


async def put(
    db: AsyncIOMotorDatabase,
    *,
    skill: str,
    lang: str,
    text: str,
    base: str,
    clip_id: str,
    status: str,
    group: str | None,
    updated_by: str | None,
) -> dict[str, Any]:
    row = {
        "skill": skill,
        "lang": lang,
        "text": text,
        "base": base,
        "clipId": clip_id,
        "status": status,
        "group": group,
        "updatedAt": now(),
        "updatedBy": updated_by,
    }
    await db.skill_voice.update_one({"skill": skill, "lang": lang, "text": text}, {"$set": row}, upsert=True)
    return row


async def remove(db: AsyncIOMotorDatabase, skill: str, lang: str, text: str) -> bool:
    result = await db.skill_voice.delete_one({"skill": skill, "lang": lang, "text": text})
    return result.deleted_count > 0


async def last_change(db: AsyncIOMotorDatabase, skill: str, lang: str) -> str | None:
    row = await db.skill_voice.find_one({"skill": skill, "lang": lang, "status": "approved"}, sort=[("updatedAt", -1)])
    return row["updatedAt"].isoformat() if row else None
