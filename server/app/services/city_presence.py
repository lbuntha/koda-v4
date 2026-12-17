"""Ephemeral City activity for the two-learner demo."""

from collections.abc import Callable
from dataclasses import dataclass
from time import monotonic
from typing import Literal
from uuid import UUID, uuid4

from app.errors import AppError, Conflict

Activity = Literal["idle", "walking", "arrived", "entered"]
Place = Literal["school", "shop"]
ENTRY_SECONDS = 12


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


class CityPresence:
    def __init__(self, clock: Callable[[], float] = monotonic):
        self.clock = clock
        self.leases: dict[str, Lease] = {}
        self.requests: dict[str, tuple[int, int]] = {}

    def check_rate(self, learner: str) -> None:
        second = int(self.clock())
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

    def join(self, learner: str, device: str, ttl: int) -> Lease:
        lease = Lease(uuid4(), device, self.clock() + ttl)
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
        if sequence <= lease.sequence or lease.state == "entered":
            return
        lease.sequence = sequence
        lease.revision += 1
        lease.state = state
        lease.place = place
        lease.expires = self.clock() + (ENTRY_SECONDS if state == "entered" else ttl)

    def leave(self, lease: Lease) -> None:
        lease.left = True

    def renew(self, lease: Lease, ttl: int) -> None:
        if lease.state != "entered":
            lease.expires = self.clock() + ttl
