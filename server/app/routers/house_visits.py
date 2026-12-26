"""Visits to a buddy's house: knock, be let in, look round together.

The same rules as every shared place (``online_presence``): only accepted
buddies, only while both families share activity, names and looks only when the
family approved them. The child who lives there opens the door, every time.
"""

from typing import Annotated, Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field, StrictBool

from app.deps import Db
from app.errors import Forbidden, NotFound
from app.repos import buddies
from app.repos import system as system_repo
from app.routers.online_presence import ActiveViewer, Appearance, Viewer, consent, documents, public_appearance
from app.services import shop
from app.services.house_visits import HouseVisits, Someone

router = APIRouter(prefix="/house-visits", tags=["presence"])

Room = Literal["bedroom", "living", "bath", "study", "guest", "balcony", "studio", "terrace"]
Word = Annotated[str, Field(pattern=r"^[a-z]{1,16}$")]
#: Seconds before a home's bought rooms are looked up again.
RECOUNT_SECONDS = 20


class Act(BaseModel):
    model_config = ConfigDict(extra="forbid")
    n: int = Field(ge=1, le=1_000_000)
    kind: Literal["wave", "dance"]


class Here(BaseModel):
    model_config = ConfigDict(extra="forbid")
    room: Room | None = None
    act: Act | None = None
    appearance: Appearance | None = None


class Style(BaseModel):
    model_config = ConfigDict(extra="forbid")
    look: Word
    out: Word | None = None
    paint: dict[Room, Word] = Field(default_factory=dict)
    off: list[Room] = Field(default_factory=list, max_length=8)
    #: Furniture chosen for a spot: "bedroom.0" → "bed:khmer".
    put: dict[Annotated[str, Field(max_length=40)], Annotated[str, Field(max_length=60)]] = Field(
        default_factory=dict, max_length=32
    )


class AtHome(Here):
    style: Style


class AtDoor(Here):
    friend: str = Field(min_length=1, max_length=100)


class Answer(BaseModel):
    model_config = ConfigDict(extra="forbid")
    friend: str = Field(min_length=1, max_length=100)
    allow: StrictBool


async def allowed(db: Db, viewer: Viewer) -> None:
    if (
        await system_repo.value_of(db, "world.house", False) is not True
        or await system_repo.value_of(db, "world.houseVisits", True) is not True
    ):
        raise NotFound()
    if viewer.consent.get("activity") is not True:
        raise Forbidden("Sharing activity is off.", "presence_opted_out")


async def buddies_of(db: Db, viewer: Viewer) -> dict[str, tuple[str, str]]:
    """Accepted buddies: relationship id -> (learner, family)."""
    return {
        row["_id"]: (person["learnerId"], person["familyId"])
        for row in await buddies.accepted_for(db, viewer.learner)
        for person in row["participants"] if person["learnerId"] != viewer.learner
    }


async def known(db: Db, people: list[tuple[str, str]]) -> dict[str, dict]:
    """Of these (learner, family) pairs, who still shares activity, and as whom."""
    ids = [learner for learner, _ in people]
    if not ids:
        return {}
    rows = await documents(db.learners, ids, {"onlinePresence": 1, "familyId": 1, "avatarSeed": 1})
    names = await documents(db.leaderboard_privacy, ids, {"familyId": 1, "sharingEnabled": 1, "nickname": 1})
    out = {}
    for learner, family in people:
        row, name = rows.get(learner, {}), names.get(learner, {})
        if row.get("familyId") != family or consent(row).get("activity") is not True:
            continue
        approved = name.get("familyId") == family and name.get("sharingEnabled") is True
        who = {"nickname": name.get("nickname"), "avatarSeed": row.get("avatarSeed")} if approved else {}
        out[learner] = {"approved": approved, **who}
    return out


def shown(who: Someone, identity: dict) -> dict:
    return {
        "room": who.room,
        "act": who.act,
        **{k: v for k, v in identity.items() if k != "approved"},
        **({"appearance": who.appearance} if identity["approved"] and who.appearance else {}),
    }


async def take(db: Db, viewer: Viewer, who: Someone, body: Here) -> None:
    who.act = body.act.model_dump() if body.act else None
    asked = body.appearance.model_dump() if body.appearance else None
    if asked != who.asked:
        appearance = await public_appearance(db, viewer, body.appearance) if body.appearance else None
        who.asked, who.appearance = asked, appearance


async def bought(db: Db, viewer: Viewer) -> tuple[list[str], list[str]]:
    """The rooms this child built and the furniture they own, from the server's own record."""
    bodies = [doc["body"] for doc in await shop.records(db, viewer.family, viewer.learner)]
    built = ["bedroom"]
    for room, (_, needs) in shop.HOUSE_PARTS.items():
        if shop.owns(bodies, f"house-{room}") and all(need in built for need in needs):
            built.append(room)
    return built, [item["value"] for item in shop.FURNITURE_ITEMS if shop.owns(bodies, item["id"])]


@router.post("/home")
async def at_home(body: AtHome, viewer: ActiveViewer, db: Db, request: Request):
    """The child is in their own house: friends may knock. Answers who is there."""
    await allowed(db, viewer)
    store: HouseVisits = request.app.state.house_visits
    peers = await buddies_of(db, viewer)
    home = store.home(viewer.learner)
    home.style = body.style.model_dump(exclude_none=True)
    home.room = body.room
    if home.counted <= store.clock():
        home.counted = store.clock() + RECOUNT_SECONDS
        home.built, home.have = await bought(db, viewer)
    await take(db, viewer, home, body)
    here = {guest: visit for guest, visit in store.guests(viewer.learner).items() if peers.get(visit.relationship, ("",))[0] == guest}
    people = await known(db, [peers[visit.relationship] for visit in here.values()])
    return {"guests": [
        {"id": visit.relationship, "state": visit.state, **shown(visit, people[guest])}
        for guest, visit in here.items() if guest in people
    ]}


@router.post("/visit")
async def at_door(body: AtDoor, viewer: ActiveViewer, db: Db, request: Request):
    """The child is at a buddy's house. The first call knocks; the answer says whether they are let in."""
    await allowed(db, viewer)
    store: HouseVisits = request.app.state.house_visits
    peer = (await buddies_of(db, viewer)).get(body.friend)
    people = await known(db, [peer]) if peer else {}
    if not peer or peer[0] not in people:
        store.visits.pop(viewer.learner, None)
        raise NotFound()
    host = peer[0]
    visit = store.visit(viewer.learner, host, body.friend)
    if visit is None:
        return {"state": "out"}
    # Only a guest who was let in is in a room.
    visit.room = body.room if visit.state == "in" else None
    await take(db, viewer, visit, body)
    home = store.homes.get(host)
    if home is None:
        return {"state": "out"}
    return {
        "state": "full" if visit.state == "knocking" and store.full(host) else visit.state,
        "house": {"style": home.style, "built": home.built, "have": home.have},
        "host": shown(home, people[host]),
    }


@router.post("/answer", status_code=204)
async def answer(body: Answer, viewer: ActiveViewer, db: Db, request: Request) -> None:
    """Come in, or not now (also: time to go home)."""
    await allowed(db, viewer)
    request.app.state.house_visits.answer(viewer.learner, body.friend, body.allow)


@router.post("/leave", status_code=204)
async def leave(viewer: ActiveViewer, request: Request) -> None:
    request.app.state.house_visits.leave(viewer.learner)
