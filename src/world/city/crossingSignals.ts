import type { RoadPoint } from "../../skills/kit/world3d/activities/roads";
import type { Steering } from "../../skills/kit/world3d/avatar/actor";
import { CROSSING_HALF, type CityTraffic } from "./cityTraffic";

type Crossing = CityTraffic["crossings"][number];
/** A vehicle on the round trip: its middle and half its length. */
interface Driving { s: number; half: number }
/** Who may go: cars, nobody new while cars leave the stripes ("clear") or people do ("hold"), or people. */
export type CrossingPhase = "drive" | "clear" | "hold" | "walk";
/** Seconds of green: for cars, and for people. Somebody waiting at the kerb cuts the cars' turn short, but never under `least`. */
export const SIGNAL_TIMES = { drive: 9, least: 4, walk: 8 } as const;
/** The green man blinks for the last seconds: too late to start across. */
const LAST = 2.5;
/** From a stopped nose to the first white stripe. */
const GAP = 0.6;
const wait = { sideX: 0, sideZ: 0, keep: 0 };

/**
 * The traffic lights: cars and people take turns by the clock, each crossing at
 * its own moment. Whoever comes to a red man waits at the kerb. Each approach
 * renews its request while walking; redirects and disappearing actors stop
 * renewing, so they cannot strand cars at an empty crossing.
 */
export function crossingSignals({ crossings, loop, width }: Pick<CityTraffic, "crossings" | "loop" | "width">) {
  const kerb = width / 2;
  const lights = crossings.map((c: Crossing, i) => ({
    ...c, along: { x: Math.sin(c.yaw), z: Math.cos(c.yaw) }, request: 0,
    /** Whose turn it is, and for how long already. */
    turn: "drive" as "drive" | "walk", time: (i * 3.7) % SIGNAL_TIMES.drive,
    phase: "drive" as CrossingPhase,
    /** Green for people, and time enough to get across. */
    open: false,
    /** Somebody waits here or is on the stripes. */
    used: false,
  }));
  type Light = (typeof lights)[number];
  /** A spot seen from a crossing: how far along the road, and how far from its middle. */
  const seen = (light: Light, p: RoadPoint) => {
    const x = p.x - light.at.x, z = p.z - light.at.z;
    return { along: Math.abs(x * light.along.x + z * light.along.z), across: Math.abs(z * light.along.x - x * light.along.z) };
  };
  const onIt = (light: Light, p: RoadPoint) => {
    const { along, across } = seen(light, p);
    return along < CROSSING_HALF + 0.2 && across < kerb + 0.1;
  };
  /** From a vehicle to a crossing, the way it drives. */
  const ahead = (light: Light, s: number, way: 1 | -1) => loop.wrap(way * (light.s - s));
  const covers = (light: Light, { s, half }: Driving) => Math.min(ahead(light, s, 1), ahead(light, s, -1)) < CROSSING_HALF + half;

  function update(dt: number, walkers: readonly RoadPoint[], cars: readonly Driving[]) {
    for (const light of lights) {
      const occupied = walkers.some((p) => onIt(light, p));
      const covered = cars.some((car) => covers(light, car));
      /* A turn's time runs only once its green is really on. */
      if (light.phase === light.turn) light.time += dt;
      const over = light.turn === "walk" ? light.time >= SIGNAL_TIMES.walk
        : light.time >= (light.request > 0 ? SIGNAL_TIMES.least : SIGNAL_TIMES.drive);
      if (over) {
        light.turn = light.turn === "walk" ? "drive" : "walk";
        light.time = 0;
      }
      light.phase = light.turn === "drive" ? (occupied ? "hold" : "drive") : !covered ? "walk" : occupied ? "hold" : "clear";
      light.open = light.phase === "walk" && light.time < SIGNAL_TIMES.walk - LAST;
      light.used = occupied || light.request > 0;
      light.request = Math.max(0, light.request - dt);
    }
  }

  function steer(avoid: Steering): Steering {
    return (at, heading) => {
      let blocked = false;
      for (const light of lights) {
        const { along, across } = seen(light, at);
        if (along > CROSSING_HALF + 0.2 || across > kerb + 1.6 || onIt(light, at)) continue;
        /* Walking away from the road, or beside it. */
        const dx = light.at.x - at.x, dz = light.at.z - at.z;
        const into = Math.abs(heading.z * light.along.x - heading.x * light.along.z);
        if (dx * heading.x + dz * heading.z <= 0 || into < 0.5) continue;
        light.request = 0.3;
        if (!light.open) blocked = true;
      }
      return blocked ? wait : avoid(at, heading);
    };
  }

  /** How far a vehicle may really go: it stops before the stripes, also when a slow frame would skip them. */
  function advance({ s, half }: Driving, way: 1 | -1, metres: number) {
    for (const light of lights) {
      if (light.phase === "drive") continue;
      const far = ahead(light, s, way);
      if (far <= CROSSING_HALF + half) continue; // Already on it: clear the stripes.
      metres = Math.min(metres, Math.max(0, far - CROSSING_HALF - half - GAP));
    }
    return metres;
  }

  return { lights, update, steer, advance, covers: (car: Driving) => lights.some((light) => covers(light, car)) };
}
export type CrossingSignals = ReturnType<typeof crossingSignals>;
