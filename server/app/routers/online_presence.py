"""Online status and public in-app activity between opted-in buddies."""

from dataclasses import dataclass
from typing import Annotated, Literal, get_args
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, Request, Response
from motor.motor_asyncio import AsyncIOMotorCollection
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StrictBool

from app.deps import CurrentPrincipal, Db
from app.errors import BadRequest, Conflict, Forbidden, NotFound
from app.models.library_hall import ReadingPlace
from app.repos import buddies, learners
from app.repos import system as system_repo
from app.routers.presence import Command, active_device, read_command
from app.security.permissions import principal_can
from app.security.policy import canonical_role
from app.services import dress_up, shop
from app.services.city_presence import CityPresence, Lease, Place
from app.settings import settings

Department = Literal["hat", "hair", "glasses", "top", "bag", "pants", "shoes", "companion", "pet", "ride"]
#: The 3D places a buddy can be found in, and where in them.
SPOTS: dict[str | None, tuple[str, ...]] = {"library": get_args(ReadingPlace), "shop": get_args(Department)}

router = APIRouter(prefix="/online-presence", tags=["presence"])


def known_avatar(value: str) -> str:
    if value not in dress_up.MODELS:
        raise ValueError("Unknown avatar.")
    return value


class Appearance(BaseModel):
    model_config = ConfigDict(extra="forbid")
    avatar: Annotated[str, AfterValidator(known_avatar)]
    items: list[Annotated[str, Field(min_length=1, max_length=100)]] = Field(max_length=8)


class OnlineCommand(Command):
    place: Place | None = None
    appearance: Appearance | None = None
    spot: ReadingPlace | Department | None = None


async def public_appearance(db: Db, viewer: "Viewer", appearance: Appearance) -> dict:
    """Only share owned wardrobe IDs from the deployment catalogue."""
    worn = {}
    if appearance.items:
        rule = (await shop.rules(db, "shop"))["shop"]
        items = rule.get("items") if isinstance(rule.get("items"), list) else shop.SHIPPED_ITEMS
        bodies = [doc["body"] for doc in await shop.records(db, viewer.family, viewer.learner)]
        for item in items:
            if not isinstance(item, dict) or item.get("hidden") or item.get("id") not in appearance.items:
                continue
            kind = item.get("kind")
            if kind in dress_up.STYLES and shop.owns(bodies, item["id"]):
                worn[kind] = item["id"]
    return {"avatar": appearance.avatar, "items": list(worn.values())}


class Sharing(BaseModel):
    model_config = ConfigDict(extra="forbid")
    presence: StrictBool
    activity: StrictBool


def require_rollout() -> None:
    if not settings().online_presence_enabled:
        raise NotFound()


def consent(row: dict) -> dict:
    value = row.get("onlinePresence") or {}
    return value if value.get("presence") is True and isinstance(value.get("version"), str) else {}


def sharing_out(row: dict) -> Sharing:
    setting = consent(row)
    return Sharing(presence=bool(setting), activity=setting.get("activity") is True)


async def setting_learner(db: Db, p: CurrentPrincipal, learner_id: str) -> dict:
    require_rollout()
    if not p.family_id or (p.learner_id and p.learner_id != learner_id) or not principal_can(p, "learner:read"):
        raise NotFound()
    row = await learners.by_id(db, learner_id, p.family_id)
    if row is None:
        raise NotFound()
    return row


#: Admin-set polling seconds (system settings), with their defaults.
INTERVALS = {"city": ("presence.citySeconds", 1), "outside": ("presence.outsideSeconds", 15),
             "sharingOff": ("presence.sharingOffSeconds", 300)}


async def seconds(db: Db, setting_id: str, default: int) -> int:
    try:
        return max(1, int(str(await system_repo.value_of(db, setting_id, default))))
    except ValueError:
        return default


@router.get("/availability")
async def availability(db: Db, response: Response):
    response.headers["Cache-Control"] = "no-store"
    enabled = settings().online_presence_enabled
    if not enabled:
        return {"enabled": False}
    return {"enabled": True, **{key: await seconds(db, *pair) for key, pair in INTERVALS.items()}}


@router.get("/settings/{learner_id}")
async def read_settings(learner_id: str, db: Db, p: CurrentPrincipal, response: Response) -> Sharing:
    response.headers["Cache-Control"] = "no-store"
    return sharing_out(await setting_learner(db, p, learner_id))


@router.patch("/settings/{learner_id}")
async def save_settings(learner_id: str, body: Sharing, db: Db, p: CurrentPrincipal, request: Request) -> Sharing:
    row = await setting_learner(db, p, learner_id)
    if canonical_role(p.role) not in {"owner", "parent", "student"} or not principal_can(p, "leaderboard:consent"):
        raise Forbidden("A parent or self-managed student must approve online sharing.")
    value = Sharing(presence=body.presence, activity=body.presence and body.activity)
    if value != sharing_out(row):
        updated = await learners.update(db, learner_id, p.family_id, {
            "onlinePresence": {**value.model_dump(), "version": uuid4().hex},
        })
        if updated is None:
            raise NotFound()
        request.app.state.online_presence.forget(learner_id)
        return sharing_out(updated)
    return value


@dataclass(frozen=True)
class Viewer:
    learner: str
    family: str
    device: str
    consent: dict


async def authorized(db: Db, p: CurrentPrincipal, request: Request) -> Viewer:
    require_rollout()
    if not p.learner_id or not p.device_id or not p.family_id or not principal_can(p, "learner:read"):
        raise NotFound()
    store: CityPresence = request.app.state.online_presence
    store.check_rate(p.learner_id)
    key = (p.learner_id, p.device_id, p.family_id)
    setting = store.remembered(key)
    if setting is None:
        row = await learners.by_id(db, p.learner_id, p.family_id)
        if not row or not await active_device(db, p.device_id, p.learner_id, p.family_id):
            raise NotFound()
        setting = store.remember(key, consent(row))
    if not setting:
        raise Forbidden("Online sharing is off.", "presence_opted_out")
    return Viewer(p.learner_id, p.family_id, p.device_id, setting)


ActiveViewer = Annotated[Viewer, Depends(authorized)]


def owned(store: CityPresence, viewer: Viewer, generation: UUID) -> Lease:
    lease = store.owned(viewer.learner, viewer.device, generation)
    if lease.consent != viewer.consent["version"]:
        raise Conflict("Open a new online session.", "presence_rejoin")
    return lease


@router.post("")
async def publish(viewer: ActiveViewer, request: Request, db: Db):
    body = await read_command(request, OnlineCommand)
    if body.state == "entered" and body.place in ("ai", "sports", "cafe"):
        raise BadRequest("This City destination is closed.")
    spots = SPOTS.get(body.place, ()) if body.action == "update" and body.state == "entered" else ()
    if body.appearance and not spots and (body.action != "update" or body.state not in ("idle", "walking", "arrived")):
        raise BadRequest("Appearance is only available on the street, in the library and in the shop.")
    if body.spot and body.spot not in spots:
        raise BadRequest("That spot is not in this place.")
    store: CityPresence = request.app.state.online_presence
    ttl = settings().city_presence_ttl_seconds
    if body.action == "join":
        if body.generation or body.sequence or body.state or body.place:
            raise BadRequest("Unexpected fields for presence join.")
        lease = store.join(viewer.learner, viewer.device, ttl, consent=viewer.consent["version"])
        return {"version": 1, "generation": lease.generation}

    if body.generation is None:
        raise BadRequest("An online session is required.")
    lease = owned(store, viewer, body.generation)
    if body.action == "leave":
        if body.sequence or body.state or body.place:
            raise BadRequest("Unexpected fields for presence leave.")
        store.leave(lease)
    elif body.action == "away":
        if body.sequence is None or body.state or body.place:
            raise BadRequest("Invalid away update.")
        store.mark_away(lease, body.sequence, ttl)
    else:
        if body.sequence is None or body.state is None or ((body.state in ("idle", "online")) != (body.place is None)):
            raise BadRequest("Invalid online activity.")
        if viewer.consent.get("activity") is True:
            appearance = await public_appearance(db, viewer, body.appearance) if body.appearance else None
            lease = owned(store, viewer, body.generation)
            if body.sequence > lease.sequence:
                store.update(lease, body.sequence, body.state, body.place, ttl)
                lease.appearance = appearance
                lease.spot = body.spot
        else:
            store.update(lease, body.sequence, "online", None, ttl)
    return Response(status_code=204)


async def documents(collection: AsyncIOMotorCollection, keys: list[str], projection: dict) -> dict:
    return {row["_id"]: row async for row in collection.find({"_id": {"$in": keys}}, projection)}


@router.get("")
async def snapshot(
    viewer: ActiveViewer, db: Db, request: Request, response: Response,
    generation: Annotated[UUID, Header(alias="X-City-Session")],
):
    store: CityPresence = request.app.state.online_presence
    store.renew(owned(store, viewer, generation), settings().city_presence_ttl_seconds)
    relationships = await buddies.accepted_for(db, viewer.learner)
    peers = {
        person["learnerId"]: (row["_id"], person["familyId"])
        for row in relationships
        for person in row["participants"] if person["learnerId"] != viewer.learner
    }
    candidates = {key: lease for key in peers if (lease := store.find(key)) and not lease.left}
    friends = []
    if candidates:
        learners_by_id = await documents(
            db.learners, [viewer.learner, *candidates], {"onlinePresence": 1, "familyId": 1, "avatarSeed": 1},
        )
        current = consent(learners_by_id.get(viewer.learner, {}))
        if not current:
            raise Forbidden("Online sharing is off.", "presence_opted_out")
        if current["version"] != viewer.consent["version"]:
            raise Conflict("Open a new online session.", "presence_rejoin")
        devices = await documents(db.devices, [lease.device for lease in candidates.values()], {
            "learnerId": 1, "familyId": 1, "revokedAt": 1,
        })
        identities = await documents(db.leaderboard_privacy, list(candidates), {"familyId": 1, "sharingEnabled": 1, "nickname": 1})
        owned(store, viewer, generation)
        for key, lease in candidates.items():
            relationship, family = peers[key]
            row = learners_by_id.get(key, {})
            peer = consent(row)
            device = devices.get(lease.device, {})
            if (
                not peer or peer["version"] != lease.consent or row.get("familyId") != family
                or device.get("learnerId") != key or device.get("familyId") != family or device.get("revokedAt")
                or store.find(key) is not lease or lease.left
            ):
                continue
            away = store.is_away(lease)
            visible_activity = not away and viewer.consent.get("activity") is True and peer.get("activity") is True
            identity = identities.get(key, {})
            approved = identity.get("familyId") == family and identity.get("sharingEnabled") is True
            friends.append({
                "id": relationship,
                "generation": lease.generation,
                "revision": lease.revision,
                "away": away,
                "state": lease.state if visible_activity else "online",
                **({"place": lease.place} if visible_activity and lease.place else {}),
                **({"spot": lease.spot} if visible_activity and lease.spot else {}),
                **({"appearance": lease.appearance} if approved and visible_activity and lease.appearance else {}),
                **({"nickname": identity.get("nickname"), "avatarSeed": row.get("avatarSeed")} if approved else {}),
            })
    response.headers["Cache-Control"] = "no-store"
    return {"version": 1, "friends": friends}
