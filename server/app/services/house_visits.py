"""Who is at whose door: visits to a child's house, kept only in this process.

A guest may stand in the garden and knock; only the child who lives there lets
them in, each time. Nothing is stored: when either phone goes quiet the visit ends.
"""

from collections.abc import Callable
from dataclasses import dataclass, field
from time import monotonic
from typing import Literal

State = Literal["knocking", "in", "no"]

#: A phone that says nothing for this long has gone.
LEASE_SECONDS = 10
#: After "not now", the same friend cannot ring again for this long.
QUIET_SECONDS = 60
#: More would crowd a small house, and a small phone.
MOST_GUESTS = 3


@dataclass
class Someone:
    """What the other child sees: a look, the room they are in, and their last wave or dance."""

    expires: float
    appearance: dict | None = None
    room: str | None = None
    act: dict | None = None
    #: What the phone sent, so the look is checked again only when it changes.
    asked: object = None


@dataclass
class Home(Someone):
    style: dict = field(default_factory=dict)
    built: list[str] = field(default_factory=list)
    have: list[str] = field(default_factory=list)
    counted: float = 0


@dataclass
class Visit(Someone):
    host: str = ""
    relationship: str = ""
    state: State = "knocking"


class HouseVisits:
    def __init__(self, clock: Callable[[], float] = monotonic):
        self.clock = clock
        self.homes: dict[str, Home] = {}
        self.visits: dict[str, Visit] = {}
        self.quiet: dict[tuple[str, str], float] = {}

    def sweep(self) -> None:
        now = self.clock()
        self.homes = {k: v for k, v in self.homes.items() if v.expires > now}
        self.visits = {k: v for k, v in self.visits.items() if v.expires > now and v.host in self.homes}
        self.quiet = {k: v for k, v in self.quiet.items() if v > now}

    def home(self, learner: str) -> Home:
        self.sweep()
        home = self.homes.setdefault(learner, Home(0))
        home.expires = self.clock() + LEASE_SECONDS
        # At home again: not in somebody else's garden.
        self.visits.pop(learner, None)
        return home

    def visit(self, guest: str, host: str, relationship: str) -> Visit | None:
        """The guest's visit to this house, begun by knocking. None: nobody is home."""
        self.sweep()
        if host not in self.homes:
            return None
        visit = self.visits.get(guest)
        if visit is None or visit.host != host:
            quiet = (guest, host) in self.quiet
            visit = self.visits[guest] = Visit(0, host=host, relationship=relationship, state="no" if quiet else "knocking")
        visit.expires = self.clock() + LEASE_SECONDS
        # A guest is not at home.
        self.homes.pop(guest, None)
        return visit

    def guests(self, host: str) -> dict[str, Visit]:
        return {k: v for k, v in self.visits.items() if v.host == host and v.state != "no"}

    def full(self, host: str) -> bool:
        return sum(v.state == "in" for v in self.guests(host).values()) >= MOST_GUESTS

    def answer(self, host: str, relationship: str, allow: bool) -> None:
        self.sweep()
        for guest, visit in self.guests(host).items():
            if visit.relationship != relationship:
                continue
            if allow and visit.state == "knocking" and not self.full(host):
                visit.state = "in"
            elif not allow:
                visit.state = "no"
                visit.room = None
                self.quiet[(guest, host)] = self.clock() + QUIET_SECONDS

    def leave(self, learner: str) -> None:
        self.homes.pop(learner, None)
        self.visits.pop(learner, None)
