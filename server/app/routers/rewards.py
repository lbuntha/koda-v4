"""Parent rewards: a child meets a goal, a parent gives a reward. See `services/rewards.py`."""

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


class AnswerIn(Model):
    answer: Literal["give", "notNow"]
    reward_id: str | None = Field(default=None, alias="rewardId", min_length=1, max_length=40)


class OwnReward(Model):
    id: str = Field(pattern=r"^[a-z0-9][a-z0-9-]{0,39}$")
    name: str = Field(min_length=1, max_length=40)


class SettingsIn(Model):
    off: bool = False
    hidden: list[str] = Field(default_factory=list, max_length=50)
    own: list[OwnReward] = Field(default_factory=list, max_length=rewards.MAX_OWN)
    goals_off: list[Literal["plan", "time", "careful", "days"]] = Field(default_factory=list, alias="goalsOff", max_length=4)


@router.get("/{learner_id}")
async def listing(learner_id: str, db: Db, p: CanRead, day: str | None = None) -> dict[str, Any]:
    """The child's goals on their day (`day` is the device's local date), what can be given, and the week's wins."""
    family = await _child(db, p, learner_id)
    return await rewards.view(db, family, learner_id, day)


@router.post("/wins/{learner_id}/{win_id}")
async def answer(learner_id: str, win_id: str, body: AnswerIn, db: Db, p: CanRead) -> dict[str, Any]:
    """A parent gives a reward for a goal the child met, or says not now."""
    family = await _parent(db, p, learner_id)
    if body.answer == "give" and not body.reward_id:
        raise AppError(400, "no_reward", "Choose a reward to give.")
    give = body.reward_id if body.answer == "give" else None
    done = await rewards.answer(db, family, learner_id, win_id, give=give, by=p.subject_id or "parent")
    if done is None:
        raise AppError(409, "answered", "That was already answered.")
    return done


@router.get("/{learner_id}/settings")
async def get_settings(learner_id: str, db: Db, p: CanRead) -> dict[str, Any]:
    family = await _parent(db, p, learner_id)
    out = await rewards.settings_of(db, family, learner_id)
    rule = await rewards.rule_of(db)
    return {**out, "koda": rule["list"], "goals": rule["goals"], "week": await rewards.week_of(db, family, learner_id)}


@router.put("/{learner_id}/settings")
async def put_settings(learner_id: str, body: SettingsIn, db: Db, p: CanRead) -> dict[str, Any]:
    family = await _parent(db, p, learner_id)
    change = body.model_dump(by_alias=True)
    return await rewards.save_settings(db, family, learner_id, change)
