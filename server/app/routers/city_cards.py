"""SC12a · City Studio: facts, questions and small tasks for each City place.

Reading is `settings:read`, which every signed-in device has: a phone keeps the
published cards and shows them offline. Writing is `content:write` (the Koda
owner, and anyone given the Content creator role). A creator works on their own
drafts; putting a card in front of children, or taking it away, is the owner's
(`content:all`). The same split as the Puzzle Studio.

Cards never pay coins, XP, minutes or a plan step (the SC4 credit rule), and
nothing here writes to a learner's record: a phone keeps its own "seen" marks.
"""

from __future__ import annotations

from typing import Annotated, Any

from fastapi import APIRouter, Depends

from app.ages import clean_ages, is_age_range
from app.deps import AUTHENTICATED, CurrentPrincipal, Db, require
from app.errors import AppError, Forbidden, NotFound
from app.models import city_program
from app.models import content_languages as langs
from app.models.auth import Principal
from app.models.city_cards import CardStatusIn, CityCardIn, CityCardPatch
from app.models.common import now
from app.repos import city_cards as repo
from app.security import ownership, principal_can
from app.topics import clean_topics

router = APIRouter(prefix="/city-cards", tags=["city-cards"], dependencies=[AUTHENTICATED])

CanRead = Annotated[Principal, Depends(require("settings:read"))]

PROBLEMS = {
    "text": "Write the card in every needed language.",
    "choices": "A question needs 2 to 4 choices, each in every needed language.",
    "answer": "Choose the right answer.",
    "after": "Write the line after the answer in every needed language, or leave it empty.",
    "ages": "Choose the grades this card is for.",
}


def _may_author(p: CurrentPrincipal) -> Principal:
    if not principal_can(p, "content:write"):
        raise Forbidden("Only Koda's content team can manage City cards.", "not_an_operator")
    return p


CanWrite = Annotated[Principal, Depends(_may_author)]


async def _owned(db: Any, p: Principal, card_id: str) -> dict[str, Any]:
    row = await repo.get(db, card_id)
    if not row or not (ownership.sees_all(p) or row.get("createdBy") == p.subject_id):
        raise NotFound("There is no such card.")
    return row


def issues(row: dict[str, Any], needed: list[str]) -> list[str]:
    """Every reason this card may not go live, as codes. A draft may be saved with them."""
    codes = []
    if langs.missing(row.get("text"), needed):
        codes.append("text")
    if row.get("kind") == "question":
        choices = row.get("choices") or []
        if not 2 <= len(choices) <= 4 or any(langs.missing(c.get("text"), needed) for c in choices):
            codes.append("choices")
        answer = row.get("answer")
        if answer is None or not 0 <= answer < len(choices):
            codes.append("answer")
    after = row.get("after") or {}
    if langs.clean_texts(after) and langs.missing(after, needed):
        codes.append("after")
    if not is_age_range(row.get("ages")):
        codes.append("ages")
    return codes


def _refuse(codes: list[str]) -> AppError:
    return AppError(422, "card_not_ready", " ".join(PROBLEMS[c] for c in codes))


def _shape(body: dict[str, Any]) -> dict[str, Any]:
    """The stored form: trimmed words, known topics, a real age range or none."""
    kind = body["kind"]
    choices = [{"text": langs.clean_texts(c.get("text"))} for c in body.get("choices") or []] if kind == "question" else []
    return {
        "kind": kind,
        "place": body["place"],
        "topics": clean_topics(body.get("topics") or []) or [],
        "ages": clean_ages(body.get("ages")),
        "text": langs.clean_texts(body.get("text")),
        "choices": choices,
        "answer": body.get("answer") if kind == "question" else None,
        "after": langs.clean_texts(body.get("after")),
        "picture": body.get("picture") or "",
    }


async def _with_issues(db: Any, rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    needed = langs.required_codes(await langs.load(db))
    return [{**r, "issues": issues(r, needed)} for r in rows]


# ---- what a phone shows ----------------------------------------------------------


@router.get("")
async def cards(db: Db, p: CanRead) -> dict[str, Any]:
    """Every published card. A phone keeps this and picks from it offline."""
    return {"cards": await repo.published(db)}


# ---- the Studio -------------------------------------------------------------------


@router.get("/studio")
async def studio_list(db: Db, p: CanWrite) -> dict[str, Any]:
    mine = None if ownership.sees_all(p) else p.subject_id
    return {"cards": await _with_issues(db, await repo.listing(db, mine)), "canPublish": ownership.sees_all(p)}


@router.post("/studio", status_code=201)
async def studio_create(body: CityCardIn, db: Db, p: CanWrite) -> dict[str, Any]:
    """A new card, saved as a draft even with problems so nothing typed is lost; the response lists them."""
    shaped = _shape(body.model_dump())
    words = shaped["text"].get("en") or next(iter(shaped["text"].values()), "") or shaped["place"]
    doc = {"id": await repo.unique_id(db, words), **shaped, "status": "draft", "createdBy": p.subject_id}
    row = await repo.insert(db, doc)
    return (await _with_issues(db, [row]))[0]


@router.patch("/studio/{card_id}")
async def studio_edit(card_id: str, body: CityCardPatch, db: Db, p: CanWrite) -> dict[str, Any]:
    row = await _owned(db, p, card_id)
    if row["status"] != "draft" and not ownership.sees_all(p):
        raise Forbidden("Only the Koda owner can change a card children can see.", "not_an_operator")
    merged = {**row, **body.model_dump(exclude_unset=True)}
    shaped = _shape(merged)
    if row["status"] == "published":
        # In front of children now: a fix must leave it ready.
        codes = issues(shaped, langs.required_codes(await langs.load(db)))
        if codes:
            raise _refuse(codes)
    updated = await repo.update(db, card_id, {**shaped, "editedBy": p.subject_id})
    assert updated is not None
    return (await _with_issues(db, [updated]))[0]


ALLOWED = {"draft": {"published"}, "published": {"off"}, "off": {"published", "draft"}}


@router.post("/studio/{card_id}/status")
async def studio_status(card_id: str, body: CardStatusIn, db: Db, p: CanWrite) -> dict[str, Any]:
    """draft → published (the owner) → off → published again, or back to a draft."""
    row = await _owned(db, p, card_id)
    current, wanted = row["status"], body.status
    if wanted not in ALLOWED.get(current, set()):
        raise AppError(409, "bad_transition", f"A {current} card cannot become {wanted}.")
    if not ownership.sees_all(p):
        raise Forbidden("Only the Koda owner can put a card in front of children or take it away.", "not_an_operator")
    if wanted == "published":
        codes = issues(row, langs.required_codes(await langs.load(db)))
        if codes:
            raise _refuse(codes)
    fields: dict[str, Any] = {"status": wanted, "statusBy": p.subject_id}
    if wanted == "published":
        fields["publishedAt"] = now()
    updated = await repo.update(db, card_id, fields)
    assert updated is not None
    return (await _with_issues(db, [updated]))[0]


@router.delete("/studio/{card_id}", status_code=204)
async def studio_delete(card_id: str, db: Db, p: CanWrite) -> None:
    """Only a draft that was never published. One children may have seen is turned off instead."""
    row = await _owned(db, p, card_id)
    if row["status"] != "draft" or row.get("publishedAt") or row.get("seeded"):
        raise AppError(409, "not_deletable", "Turn off a card children may have seen instead; it can be put back.")
    await repo.delete(db, card_id)


@router.get("/program")
async def read_program(db: Db, p: CanRead) -> dict:
    return await city_program.published(db)


@router.get("/program/drafts")
async def program_drafts(db: Db, p: CanWrite) -> dict:
    query = {"_id": {"$ne": "published"}} if ownership.sees_all(p) else {"_id": p.subject_id}
    rows = [{"author": row["_id"], "body": row["body"]} async for row in db.city_program.find(query)]
    return {"drafts": rows, "live": await city_program.published(db)}


@router.put("/program/draft")
async def save_program(db: Db, p: CanWrite, body: city_program.Program) -> dict:
    data = body.model_dump(mode="json")
    await db.city_program.replace_one({"_id": p.subject_id}, {"_id": p.subject_id, "body": data}, upsert=True)
    return data


@router.put("/program/publish")
async def publish_program(db: Db, p: CanWrite, body: city_program.Program) -> dict:
    if not ownership.sees_all(p):
        raise Forbidden("Only the owner can publish.", "not_an_operator")
    codes = [language["code"] for language in await langs.load(db)]
    if not body.ready(codes):
        raise AppError(422, "incomplete_program", "Check languages, stages and lesson questions.")
    data = body.model_dump(mode="json")
    await db.city_program.replace_one({"_id": "published"}, {"_id": "published", "body": data}, upsert=True)
    return data
