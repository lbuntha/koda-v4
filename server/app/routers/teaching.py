"""Reusable bilingual guidance. Only published copies leave the operator workspace."""

from functools import cache
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Path
from pydantic import Field
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from app.deps import AUTHENTICATED, Db, require
from app.errors import BadRequest, Conflict
from app.models.auth import Principal
from app.models.common import Model, now
from app.skill_defaults import load_defaults

router = APIRouter(prefix="/teaching", tags=["teaching"], dependencies=[AUTHENTICATED])
Operator = Annotated[Principal, Depends(require("system:write"))]
Text = Annotated[str, Field(max_length=1200)]


class Guidance(Model):
    explanation: Text = ""
    alternative: Text = ""
    mistake: Text = ""
    correction: Text = ""
    demonstration: Text = ""
    encouragement: Text = ""


class Strategy(Model):
    name: str = Field(max_length=100)
    lessonRefs: list[Annotated[str, Field(max_length=160)]] = Field(max_length=1000)
    en: Guidance
    km: Guidance


class Edit(Model):
    revision: int = Field(ge=0)
    action: Literal["draft", "publish", "withdraw"]
    strategy: Strategy


@cache
def teaching_refs() -> set[str]:
    return {
        f"{skill['id']}/{lesson['id']}"
        for skill in load_defaults()
        for lesson in skill["lessons"]
        if lesson.get("params", {}).get("question", {}).get("practice") is not True
    }


def check_publication(strategy: Strategy) -> None:
    refs = strategy.lessonRefs
    if not strategy.name.strip() or not refs or len(set(refs)) != len(refs) or not teaching_refs().issuperset(refs):
        raise BadRequest("Choose a name and valid teaching lessons.", "invalid_lessons")
    for copy in (strategy.en, strategy.km):
        if not copy.explanation.strip() or bool(copy.mistake.strip()) != bool(copy.correction.strip()):
            raise BadRequest("Complete both explanations and pair mistakes with corrections.", "incomplete_guidance")
    for field in Guidance.model_fields:
        if bool(getattr(strategy.en, field).strip()) != bool(getattr(strategy.km, field).strip()):
            raise BadRequest("Complete the translation for each field.", "missing_translation")


def editor_row(row: dict) -> dict:
    return {
        "id": row["_id"],
        "revision": row["revision"],
        "strategy": row["draft"],
        "published": row.get("published") is not None,
        "hasDraft": row.get("published") != row["draft"],
    }


@router.get("/library")
async def library(db: Db, p: Operator) -> list[dict]:
    return [editor_row(row) async for row in db.teaching.find({}).sort("updatedAt", -1)]


@router.get("/lessons/{skill}/{lesson}")
async def published(skill: str, lesson: str, db: Db) -> list[dict]:
    rows = db.teaching.find({"published.lessonRefs": f"{skill}/{lesson}"}, {"published.en": 1, "published.km": 1, "publishedRevision": 1})
    return [{"id": row["_id"], "version": row.get("publishedRevision", 0), **row["published"]} async for row in rows.sort("_id", 1)]


@router.put("/library/{strategy_id}")
async def save(strategy_id: Annotated[str, Path(pattern=r"^[a-zA-Z0-9_-]{1,100}$")], body: Edit, db: Db, p: Operator) -> dict:
    draft = body.strategy.model_dump()
    changes = {"draft": draft, "updatedBy": p.subject_id, "updatedAt": now()}
    if body.action == "publish":
        check_publication(body.strategy)
        changes["published"] = draft
        changes["publishedRevision"] = body.revision + 1
    elif body.action == "withdraw":
        changes["published"] = None

    # Compare and update in one write, including simultaneous first saves.
    try:
        row = await db.teaching.find_one_and_update(
            {"_id": strategy_id, "revision": body.revision},
            {"$set": changes, "$inc": {"revision": 1}},
            upsert=body.revision == 0,
            return_document=ReturnDocument.AFTER,
        )
    except DuplicateKeyError:
        row = None
    if row is None:
        raise Conflict("This strategy changed. Reload before editing it again.", "stale_strategy")
    return editor_row(row)
