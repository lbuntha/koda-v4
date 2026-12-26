"""The coin shop's server steps: buying. Wearing and using stay on the device."""

from typing import Annotated, Any

from fastapi import APIRouter, Depends
from pydantic import Field

from app.deps import AUTHENTICATED, Db, require
from app.errors import NotFound
from app.models.auth import Principal
from app.models.common import Model
from app.repos import learners
from app.services import shop as shop_service

router = APIRouter(prefix="/shop", tags=["shop"], dependencies=[AUTHENTICATED])

CanRead = Annotated[Principal, Depends(require("learner:read"))]


class BuyIn(Model):
    learner_id: str = Field(alias="learnerId", min_length=1, max_length=80)
    item_id: str = Field(alias="itemId", min_length=1, max_length=120)
    expected_price: int | None = Field(default=None, alias="expectedPrice", ge=0)


class BuyOut(Model):
    key: str
    rev: int
    body: dict[str, Any]
    price: int


class StarterIn(Model):
    learner_id: str = Field(alias="learnerId", min_length=1, max_length=80)


async def _child(db: Db, p: Principal, learner_id: str) -> str:
    """The family of a child this principal may act for (a child signed in: only themselves)."""
    if p.family_id is None or (p.learner_id and p.learner_id != learner_id):
        raise NotFound("No such learner.")
    if not await learners.by_id(db, learner_id, p.family_id):
        raise NotFound("No such learner.")
    return p.family_id


@router.post("/buy")
async def buy(body: BuyIn, db: Db, p: CanRead) -> BuyOut:
    """Buy one item for a child of this family (a child signed in may only buy for themselves)."""
    await _child(db, p, body.learner_id)
    done = await shop_service.buy(db, p.family_id, body.learner_id, body.item_id, body.expected_price)
    return BuyOut(key=done["key"], rev=done["rev"], body=done["body"], price=done["item"]["price"])


@router.post("/starter")
async def starter(body: StarterIn, db: Db, p: CanRead) -> dict[str, Any]:
    family = await _child(db, p, body.learner_id)
    result = await shop_service.grant(db, family, body.learner_id)
    return {k: result[k] for k in ("key", "rev", "body")}
