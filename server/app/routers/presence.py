"""Authenticated, authorized City snapshots for the opt-in synthetic demo pair."""

from dataclasses import dataclass
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Request, Response
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from app.deps import CurrentPrincipal, Db
from app.errors import AppError, BadRequest, NotFound
from app.repos import buddies, learners
from app.security.permissions import principal_can
from app.services.city_presence import Activity, CityPresence
from app.settings import settings

router = APIRouter(prefix="/presence", tags=["presence"])


class Command(BaseModel):
    model_config = ConfigDict(extra="forbid")

    version: Literal[1]
    action: Literal["join", "update", "leave", "away"]
    generation: UUID | None = None
    sequence: int | None = Field(default=None, ge=1, le=2_147_483_647)
    state: Activity | None = None
    place: Literal["school", "shop"] | None = None


@dataclass(frozen=True)
class DemoViewer:
    learner: str
    device: str
    peer: str
    peer_family: str
    relationship: str


async def authorized(db: Db, p: CurrentPrincipal, request: Request) -> DemoViewer:
    cfg = settings()
    pair = {value.strip() for value in cfg.city_presence_demo_pair.split(",") if value.strip()}
    learner, device, family = p.learner_id, p.device_id, p.family_id
    if (
        cfg.online_presence_enabled
        or not cfg.city_presence_enabled
        or len(pair) != 2
        or not learner
        or learner not in pair
        or not device
        or not family
        or not principal_can(p, "learner:read")
    ):
        raise NotFound()
    request.app.state.city_presence.check_rate(learner)
    peer, = pair - {learner}
    relationship = await buddies.relationship(db, learner, peer)
    if not relationship or relationship["status"] != "accepted" or relationship.get("blockedBy"):
        raise NotFound()

    families = {person["learnerId"]: person["familyId"] for person in relationship["participants"]}
    if families.get(learner) != family or not families.get(peer):
        raise NotFound()
    if not await learners.by_id(db, learner, family) or not await learners.by_id(db, peer, families[peer]):
        raise NotFound()
    if not await active_device(db, device, learner, family):
        raise NotFound()
    return DemoViewer(learner, device, peer, families[peer], relationship["_id"])


async def active_device(db: Db, device: str, learner: str, family: str) -> bool:
    return bool(await db.devices.find_one(
        {"_id": device, "familyId": family, "learnerId": learner, "revokedAt": None},
        {"_id": 1},
    ))


Viewer = Annotated[DemoViewer, Depends(authorized)]


async def read_command[CommandType: Command](request: Request, schema: type[CommandType]) -> CommandType:
    payload = bytearray()
    async for chunk in request.stream():
        if len(payload) + len(chunk) > 1024:
            raise AppError(413, "presence_body_too_large", "City request is too large.")
        payload.extend(chunk)
    try:
        return schema.model_validate_json(payload)
    except ValidationError as exc:
        raise BadRequest("Invalid City command.") from exc


@router.post("")
async def publish(viewer: Viewer, request: Request):
    body = await read_command(request, Command)
    store: CityPresence = request.app.state.city_presence
    ttl = settings().city_presence_ttl_seconds
    if body.action == "join":
        if body.generation or body.sequence or body.state or body.place:
            raise BadRequest("Unexpected fields for City join.")
        lease = store.join(viewer.learner, viewer.device, ttl)
        return {"version": 1, "generation": lease.generation}

    if body.action == "away":
        raise BadRequest("This City session does not support away status.")
    if body.generation is None:
        raise BadRequest("City session is required.")
    lease = store.owned(viewer.learner, viewer.device, body.generation)
    if body.action == "leave":
        if body.sequence or body.state or body.place:
            raise BadRequest("Unexpected fields for City leave.")
        store.leave(lease)
    else:
        if body.sequence is None or body.state in (None, "online") or ((body.state == "idle") != (body.place is None)):
            raise BadRequest("Invalid City activity.")
        store.update(lease, body.sequence, body.state, body.place, ttl)
    return Response(status_code=204)


@router.get("")
async def snapshot(
    viewer: Viewer,
    db: Db,
    request: Request,
    response: Response,
    generation: Annotated[UUID, Header(alias="X-City-Session")],
):
    store: CityPresence = request.app.state.city_presence
    lease = store.owned(viewer.learner, viewer.device, generation)
    store.renew(lease, settings().city_presence_ttl_seconds)
    friend = store.find(viewer.peer)
    guests = []
    if friend and await active_device(db, friend.device, viewer.peer, viewer.peer_family):
        store.owned(viewer.learner, viewer.device, generation)
        if store.find(viewer.peer) is friend and (
            friend.state == "entered" or (not friend.left and not store.is_away(friend))
        ):
            guests.append({
                "id": viewer.relationship,
                "generation": friend.generation,
                "revision": friend.revision,
                "state": friend.state,
                **({"place": friend.place} if friend.place else {}),
            })
    response.headers["Cache-Control"] = "no-store"
    return {"version": 1, "friends": guests}
