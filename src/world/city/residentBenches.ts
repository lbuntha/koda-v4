import type { Seat } from "../../skills/kit/world3d/activities/activities";
import type { RoadPoint } from "../../skills/kit/world3d/activities/roads";
import type { Actor } from "../../skills/kit/world3d/avatar/actor";
import type { Vec3 } from "../../skills/kit/world3d/physics";

type Break = {
  seat: Seat;
  phase: "approaching" | "sitting" | "leaving";
  remaining: number;
};

const distance = (a: RoadPoint, b: RoadPoint) => Math.hypot(a.x - b.x, a.z - b.z);

/** Scene-local reservations. A resident owns the seat from departure until
 * standing again. Koda can interrupt any part of that sequence. */
export function residentBenches(seats: Seat[], pathTo: (from: RoadPoint, to: RoadPoint) => Vec3[]) {
  const breaks = new Map<Actor, Break>();

  async function leave(actor: Actor, claim: Break) {
    if (claim.phase === "leaving") return;
    claim.phase = "leaving";
    actor.idle();
    await actor.standUp();
    breaks.delete(actor);
  }

  async function approach(actor: Actor, claim: Break, path: Vec3[]) {
    const active = () => breaks.get(actor) === claim && claim.phase === "approaching";
    await actor.walkPath(path, 1.3);
    if (!active()) return;
    const { seat } = claim;
    // A solid can end a walk early. Never slide onto a distant seat.
    if (distance(actor.pose(), seat.approach!) > 0.35) {
      breaks.delete(actor);
      return;
    }
    await actor.face(seat.facing);
    if (!active()) return;
    await actor.sitDown(seat.at);
    if (active()) claim.phase = "sitting";
  }

  function tryRest(actor: Actor, learnerSeat: Seat | undefined, occupied: readonly RoadPoint[], seconds: number) {
    if (breaks.has(actor)) return false;
    const from = actor.pose();
    const available = seats.filter(seat => seat.approach && seat !== learnerSeat &&
      !Array.from(breaks.values()).some(b => b.seat === seat) &&
      occupied.every(p => distance(p, seat.at) > 1.15 && distance(p, seat.approach!) > 1.15));
    available.sort((a, b) => distance(from, a.at) - distance(from, b.at));
    for (const seat of available) {
      const path = pathTo(from, seat.approach!);
      if (!path.length) continue;
      const claim: Break = { seat, phase: "approaching", remaining: seconds };
      breaks.set(actor, claim);
      void approach(actor, claim, path);
      return true;
    }
    return false;
  }

  return {
    tryRest,
    update(actor: Actor, dt: number) {
      const claim = breaks.get(actor);
      if (!claim) return false;
      if (claim.phase === "sitting") {
        claim.remaining -= dt;
        if (claim.remaining <= 0) void leave(actor, claim);
      }
      return true;
    },
    yieldToLearner(seat: Seat) {
      for (const [actor, claim] of breaks) {
        if (claim.seat === seat) void leave(actor, claim);
      }
    },
    dispose: () => breaks.clear(),
  };
}
