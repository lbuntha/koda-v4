"""The coin shop's one server step: buying. Everything else (wearing, using) stays on the device."""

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


class BuyOut(Model):
    key: str
    rev: int
    body: dict[str, Any]
    price: int


@router.post("/buy")
async def buy(body: BuyIn, db: Db, p: CanRead) -> BuyOut:
    """Buy one item for a child of this family (a child signed in may only buy for themselves)."""
    if p.family_id is None or (p.learner_id and p.learner_id != body.learner_id):
        raise NotFound("No such learner.")
    if not await learners.by_id(db, body.learner_id, p.family_id):
        raise NotFound("No such learner.")
    done = await shop_service.buy(db, p.family_id, body.learner_id, body.item_id)
    return BuyOut(key=done["key"], rev=done["rev"], body=done["body"], price=done["item"]["price"])
