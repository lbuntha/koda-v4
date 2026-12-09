"""Parent rewards: a child asks, a parent gives or says not now. See `services/rewards.py`."""

from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends
from pydantic import Field

from app.deps import AUTHENTICATED, Db, require
from app.errors import AppError, Forbidden, NotFound
from app.models.auth import Principal
from app.models.common import Model
from app.repos import learners
from app.services import rewards

router = APIRouter(prefix="/rewards", tags=["rewards"], dependencies=[AUTHENTICATED])

CanRead = Annotated[Principal, Depends(require("learner:read"))]


async def _child(db: Db, p: Principal, learner_id: str) -> str:
    """The family of a child this principal may act for (a child signed in: only themselves)."""
    if p.family_id is None or (p.learner_id and p.learner_id != learner_id):
        raise NotFound("No such learner.")
    if not await learners.by_id(db, learner_id, p.family_id):
        raise NotFound("No such learner.")
    return p.family_id


async def _parent(db: Db, p: Principal, learner_id: str) -> str:
    if p.learner_id:
        raise Forbidden("Only a grown-up can do this.", "not_a_parent")
    return await _child(db, p, learner_id)


class AskIn(Model):
    learner_id: str = Field(alias="learnerId", min_length=1, max_length=80)
    reward_id: str = Field(alias="rewardId", min_length=1, max_length=40)


class AnswerIn(Model):
    answer: Literal["give", "notNow"]


class OwnReward(Model):
    id: str = Field(pattern=r"^[a-z0-9][a-z0-9-]{0,39}$")
    name: str = Field(min_length=1, max_length=40)
    price: int = Field(ge=10, le=100_000)


class SettingsIn(Model):
    off: bool = False
    hidden: list[str] = Field(default_factory=list, max_length=50)
    prices: dict[str, Annotated[int, Field(ge=10, le=100_000)]] = Field(default_factory=dict)
    own: list[OwnReward] = Field(default_factory=list, max_length=rewards.MAX_OWN)


@router.get("/{learner_id}")
async def listing(learner_id: str, db: Db, p: CanRead) -> dict[str, Any]:
    """What this child may ask for, and their asks (waiting, or answered this week)."""
    family = await _child(db, p, learner_id)
    return await rewards.view(db, family, learner_id)


@router.post("/ask")
async def ask(body: AskIn, db: Db, p: CanRead) -> dict[str, Any]:
    family = await _child(db, p, body.learner_id)
    return await rewards.ask(db, family, body.learner_id, body.reward_id)


@router.delete("/asks/{learner_id}/{ask_id}")
async def cancel(learner_id: str, ask_id: str, db: Db, p: CanRead) -> dict[str, Any]:
    """The child (or a parent) takes an ask back: the coins return."""
    family = await _child(db, p, learner_id)
    done = await rewards.settle(db, family, learner_id, ask_id, "returned", "child" if p.learner_id else "parent")
    if done is None:
        raise AppError(409, "answered", "That ask was already answered.")
    return done


@router.post("/asks/{learner_id}/{ask_id}")
async def answer(learner_id: str, ask_id: str, body: AnswerIn, db: Db, p: CanRead) -> dict[str, Any]:
    family = await _parent(db, p, learner_id)
    status = "given" if body.answer == "give" else "returned"
    done = await rewards.settle(db, family, learner_id, ask_id, status, p.subject_id or "parent")
    if done is None:
        raise AppError(409, "answered", "That ask was already answered.")
    return done


@router.get("/{learner_id}/settings")
async def get_settings(learner_id: str, db: Db, p: CanRead) -> dict[str, Any]:
    family = await _parent(db, p, learner_id)
    out = await rewards.settings_of(db, family, learner_id)
    rule = rewards._rule((await rewards.shop.rules(db, "shop"))["shop"])
    return {**out, "koda": rule["list"], "week": await rewards.week_of(db, family, learner_id)}


@router.put("/{learner_id}/settings")
async def put_settings(learner_id: str, body: SettingsIn, db: Db, p: CanRead) -> dict[str, Any]:
    family = await _parent(db, p, learner_id)
    change = body.model_dump(by_alias=True)
    return await rewards.save_settings(db, family, learner_id, change)
