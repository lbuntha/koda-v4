"""The coin shop's server steps: buying and buddy shares. Wearing and using stay on the device."""

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Response
from pydantic import Field

from app.deps import AUTHENTICATED, Db, require
from app.errors import NotFound
from app.models.auth import Principal
from app.models.common import Model
from app.repos import learners
from app.services import shop as shop_service
from app.services import shop_shares

router = APIRouter(prefix="/shop", tags=["shop"], dependencies=[AUTHENTICATED])

CanRead = Annotated[Principal, Depends(require("learner:read"))]


class BuyIn(Model):
    learner_id: str = Field(alias="learnerId", min_length=1, max_length=80)
    item_id: str = Field(alias="itemId", min_length=1, max_length=120)
    expected_price: int | None = Field(default=None, alias="expectedPrice", ge=0)
    share_id: str | None = Field(default=None, alias="shareId", max_length=40)


class BuyOut(Model):
    key: str
    rev: int
    body: dict[str, Any]
    price: int
    #: Collections this buy finished, with the coins their gift paid.
    gifts: list[dict[str, Any]] = []


class ClaimIn(Model):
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
    done = await shop_service.buy(db, p.family_id, body.learner_id, body.item_id, body.share_id, body.expected_price)
    return BuyOut(key=done["key"], rev=done["rev"], body=done["body"], price=done["item"]["price"], gifts=done["gifts"])


@router.post("/gifts/claim")
async def claim_gifts(body: ClaimIn, db: Db, p: CanRead) -> dict[str, Any]:
    """Pay gifts for collections this child already finished (called when the Shop opens)."""
    family = await _child(db, p, body.learner_id)
    return await shop_service.claim_gifts(db, family, body.learner_id)


class ShareIn(Model):
    learner_id: str = Field(alias="learnerId", min_length=1, max_length=80)
    relationship_id: str = Field(alias="relationshipId", min_length=1, max_length=80)
    item_id: str = Field(alias="itemId", min_length=1, max_length=120)
    discount: Literal[25, 50, 100]


@router.post("/shares", status_code=201)
async def share(body: ShareIn, db: Db, p: CanRead) -> dict[str, Any]:
    """Offer a picture this child bought to one of their buddies at a discount."""
    family = await _child(db, p, body.learner_id)
    return await shop_shares.create(db, family, body.learner_id, body.relationship_id, body.item_id, body.discount)


@router.get("/shares/{learner_id}")
async def shares(learner_id: str, db: Db, p: CanRead) -> dict[str, Any]:
    """Offers buddies made to this child, and the child's own open shares."""
    await _child(db, p, learner_id)
    return {"offers": await shop_shares.offers_for(db, learner_id), "mine": await shop_shares.mine(db, learner_id)}


@router.get("/shares/{learner_id}/activity")
async def share_activity(learner_id: str, db: Db, p: CanRead) -> dict[str, Any]:
    """What this child shared and was offered in the last 30 days, and what happened."""
    await _child(db, p, learner_id)
    return {"activity": await shop_shares.activity(db, learner_id)}


@router.delete("/shares/{learner_id}/{share_id}", status_code=204)
async def cancel_share(learner_id: str, share_id: str, db: Db, p: CanRead) -> Response:
    await _child(db, p, learner_id)
    if not await shop_shares.cancel(db, learner_id, share_id):
        raise NotFound("No such share.")
    return Response(status_code=204)


@router.post("/starter")
async def starter(body: ClaimIn, db: Db, p: CanRead) -> dict[str, Any]:
    family = await _child(db, p, body.learner_id)
    result = await shop_service.grant(db, family, body.learner_id)
    return {k: result[k] for k in ("key", "rev", "body")}
