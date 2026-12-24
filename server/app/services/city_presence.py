"""Ephemeral presence and City activity in one API process."""

from collections.abc import Callable
from dataclasses import dataclass
from time import monotonic
from typing import Literal
from uuid import UUID, uuid4

from app.errors import AppError, Conflict

Activity = Literal["online", "idle", "walking", "arrived", "entered"]
Place = Literal[
    "home", "school", "science", "library", "art", "shop", "community",
    "cityhall", "funpark", "adventure", "cafe", "sports", "ai",
]
ENTRY_SECONDS = 12
AWAY_SECONDS = 5
VIEWER_SECONDS = 5


@dataclass
class Lease:
    generation: UUID
    device: str
    expires: float
    revision: int = 0
    sequence: int = 0
    state: Activity = "idle"
    place: Place | None = None
    left: bool = False
    seen: float = 0
    consent: str | None = None
    away: bool = False
    appearance: dict | None = None
    #: The corner of the 3D library they sit in, or the stand they are at in the shop.
    spot: str | None = None


class CityPresence:
    def __init__(self, clock: Callable[[], float] = monotonic):
        self.clock = clock
        self.leases: dict[str, Lease] = {}
        self.next_sweep = 0.0
        self.requests: dict[str, tuple[int, int]] = {}
        #: A viewer's own sharing choice and device check, for VIEWER_SECONDS:
        #: a poll then costs no learner or device lookup. Saving a choice forgets it.
        self.viewers: dict[tuple[str, str, str], tuple[float, dict]] = {}

    def check_rate(self, learner: str) -> None:
        now = self.clock()
        if now >= self.next_sweep:
            self.leases = {key: lease for key, lease in self.leases.items() if lease.expires > now}
            self.requests = {key: value for key, value in self.requests.items() if value[0] >= int(now)}
            self.viewers = {key: value for key, value in self.viewers.items() if value[0] > now}
            self.next_sweep = now + 60
        second = int(now)
        previous, count = self.requests.get(learner, (second, 0))
        count = count + 1 if previous == second else 1
        if count > 12:
            raise AppError(429, "presence_rate", "Too many City requests.")
        self.requests[learner] = (second, count)

    def find(self, learner: str) -> Lease | None:
        lease = self.leases.get(learner)
        if lease and lease.expires <= self.clock():
            del self.leases[learner]
            return None
        return lease

    def remembered(self, key: tuple[str, str, str]) -> dict | None:
        found = self.viewers.get(key)
        return found[1] if found and found[0] > self.clock() else None

    def remember(self, key: tuple[str, str, str], setting: dict) -> dict:
        self.viewers[key] = (self.clock() + VIEWER_SECONDS, setting)
        return setting

    def forget(self, learner: str) -> None:
        self.viewers = {key: value for key, value in self.viewers.items() if key[0] != learner}

    def join(
        self, learner: str, device: str, ttl: int, *, consent: str | None = None
    ) -> Lease:
        now = self.clock()
        lease = Lease(uuid4(), device, now + ttl, state="online" if consent else "idle", seen=now, consent=consent)
        self.leases[learner] = lease
        return lease

    def owned(self, learner: str, device: str, generation: UUID) -> Lease:
        lease = self.find(learner)
        if lease and (lease.generation != generation or lease.device != device):
            raise Conflict("City is open on another screen.", "presence_replaced")
        if not lease or lease.left:
            raise Conflict("Open a new City session.", "presence_rejoin")
        return lease

    def update(
        self, lease: Lease, sequence: int, state: Activity, place: Place | None, ttl: int
    ) -> None:
        if sequence <= lease.sequence or (lease.consent is None and lease.state == "entered"):
            return
        lease.sequence = sequence
        lease.revision += 1
        lease.appearance = None
        lease.spot = None
        lease.state = state
        lease.away = False
        lease.place = place
        self.renew(lease, ENTRY_SECONDS if state == "entered" and lease.consent is None else ttl, update=True)

    def mark_away(self, lease: Lease, sequence: int, ttl: int) -> None:
        if sequence > lease.sequence:
            self.update(lease, sequence, "online", None, ttl)
            lease.away = True

    def is_away(self, lease: Lease) -> bool:
        return lease.away or self.clock() - lease.seen >= AWAY_SECONDS

    def leave(self, lease: Lease) -> None:
        lease.left = True

    def renew(self, lease: Lease, ttl: int, *, update: bool = False) -> None:
        lease.seen = self.clock()
        if update or lease.consent is not None or lease.state != "entered":
            lease.expires = lease.seen + ttl
