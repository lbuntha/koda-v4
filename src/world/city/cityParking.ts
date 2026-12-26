import type { Solid } from "../../skills/kit/world3d/avatar/solids";
import { lowMemoryDevice } from "../../skills/kit/world3d/perf";
import type { ParkingPlace } from "../../skills/kit/world3d/props/scooter";
import { scooterStands, standSize } from "../../skills/kit/world3d/props/scooterStand";
import { RIDES } from "../../lib/rideGoods";
import type { CityKit } from "./cityKit";
import { facingOf, type CityPlace } from "./places";

/** How far out from the wall its middle is, and how near the door it may start. */
const OUT = standSize().d / 2 + 0.3;
const NEAREST = 2.5, FARTHEST = 8.5;
/** Koda waits beside the house's own door: the stand there begins further along. */
const NEAREST_HOME = 3.75;
/** The free place in the stand by this door. */
export interface CityParkingPlace extends ParkingPlace { id: CityPlace["id"] }

/** At home stands only the child's own scooter; elsewhere others park too. */
const placesAt = (place: CityPlace) => (place.opens.kind === "home" ? 1 : undefined);
/** Room to walk between a stand and a board near it. */
const WALKWAY = 1.3;

/** Whether a stand put here would touch a thing that is in the way, or leave no path past a board in front of the building. */
const touches = (at: ParkingPlace, size: { w: number; d: number }, block: Solid) => {
  const dx = block.x - at.x, dz = block.z - at.z, c = Math.cos(at.yaw), s = Math.sin(at.yaw);
  const ahead = dx * s + dz * c, along = Math.abs(dx * c - dz * s), out = Math.abs(ahead);
  if ("r" in block) return Math.hypot(Math.max(0, along - size.w / 2), Math.max(0, out - size.d / 2)) < block.r + 0.1;
  const turn = Math.abs(Math.cos((block.yaw ?? 0) - at.yaw)), half = { w: block.w / 2, d: block.d / 2 }, side = Math.sqrt(1 - turn * turn);
  /* The wall behind it may be close; anything else needs a path between. */
  const gap = ahead > 0 ? WALKWAY : 0.05;
  return along < size.w / 2 + half.w * turn + half.d * side + gap && out < size.d / 2 + half.d * turn + half.w * side + gap;
};

/** The nearest free place for a stand beside a door, along the front of the building; null when there is none. */
export function standBeside(place: CityPlace, blocks: readonly Solid[]): ParkingPlace | null {
  const yaw = facingOf(place);
  const front = place.size.d / 2 + OUT, size = standSize(placesAt(place));
  for (let along = place.opens.kind === "home" ? NEAREST_HOME : NEAREST; along <= FARTHEST; along += 0.25) for (const side of [1, -1]) {
    const at = { x: place.at.x + Math.sin(yaw) * front + Math.cos(yaw) * along * side, z: place.at.z + Math.cos(yaw) * front - Math.sin(yaw) * along * side, yaw };
    if (!blocks.some((b) => touches(at, size, b))) return at;
  }
  return null;
}

/** A scooter stand by every door, with one free place for the child's own; the one at home is only for that. */
export function cityParking({ three, root }: Pick<CityKit, "three" | "root">, places: readonly CityPlace[], blocks: readonly Solid[]) {
  const shared = scooterStands(three), own = scooterStands(three, 1);
  const free = new Map<CityPlace["id"], CityParkingPlace>();
  const stands: Solid[] = [];
  places.forEach((place, i) => {
    const at = standBeside(place, [...blocks, ...stands]);
    if (!at) return;
    const mine = placesAt(place) === 1, size = standSize(placesAt(place));
    const tones = mine || lowMemoryDevice() ? [] : [RIDES[i % RIDES.length][1], RIDES[(i + 1 + (i % 2)) % RIDES.length][1]];
    const made = (mine ? own : shared)(tones);
    made.root.position.set(at.x, 0, at.z);
    made.root.rotation.y = at.yaw;
    root.add(made.root);
    const c = Math.cos(at.yaw), s = Math.sin(at.yaw);
    /* The free place stays open to walk into. */
    const wide = size.w / 2 + made.free.x - 0.35, off = (made.free.x - 0.35 - size.w / 2) / 2;
    stands.push({ x: at.x + off * c, z: at.z - off * s, w: wide, d: size.d, yaw: at.yaw });
    free.set(place.id, { id: place.id, x: at.x + made.free.x * c + made.free.z * s, z: at.z - made.free.x * s + made.free.z * c, yaw: at.yaw + made.free.yaw });
  });
  return {
    /** The free place by this door. */
    at: (id: CityPlace["id"]): CityParkingPlace | null => free.get(id) ?? null,
    /** The ground they take: nobody walks through them. */
    stands: stands as readonly Solid[],
    /** The stand to leave a scooter in from here; null when none is close. */
    near(at: { x: number; z: number }, within = 8.5): CityParkingPlace | null {
      const far = (p: ParkingPlace) => Math.hypot(p.x - at.x, p.z - at.z);
      const best = [...free.values()].sort((a, b) => far(a) - far(b))[0];
      return best && far(best) <= within ? best : null;
    },
  };
}
