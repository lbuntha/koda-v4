import type { RoadPoint, Roads } from "../../skills/kit/world3d/activities/roads";
import { closest } from "../../skills/kit/world3d/activities/route";
import type { CityLayout } from "./cityLayout";

const turn = 2 * Math.PI;
const wrap = (angle: number) => (angle % turn + turn) % turn;
const distance = (a: RoadPoint, b: RoadPoint) => Math.hypot(a.x - b.x, a.z - b.z);

// Metres ahead of the vehicle. The crowd check also protects off-path walkers.
export const vehicleLookAhead = 2.6;

/** "clear" lets vehicles already inside finish. "hold" admits no new traffic. */
export function crossingPriority(walkers: number, vehicles: number, walkRequested: boolean) {
  if (walkers > 0 && vehicles > 0) return "hold";
  if (walkers > 0) return "walk";
  if (vehicles > 0) return "clear";
  return walkRequested ? "walk" : "drive";
}

// Increasing angle follows the existing cars. Stops sit between the paths
// into the plaza, with a separate waiting point beyond the outer kerb.
const plazaStops = [
  ["east", 10], ["south", 107], ["west", 169], ["north", 294],
] as const;

/** One clockwise line. Walking links remain owned by SC2 and door slots by SC3. */
export function cityTraffic(city: CityLayout, roads: Roads) {
  const { plaza, ring } = city.paths;
  function position(angle: number, radius = ring.r): RoadPoint {
    return { x: plaza.x + radius * Math.cos(angle), z: plaza.z + radius * Math.sin(angle) };
  }

  // Intersect each finite walking link with the lane centre. A path across
  // the whole plaza can cross twice even when both endpoints are outside.
  const crossings: { angle: number; at: RoadPoint }[] = [];
  for (const [i, j] of roads.links) {
    const a = roads.points[i], b = roads.points[j];
    const dx = b.x - a.x, dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    if (!length) continue;
    const x = a.x - plaza.x, z = a.z - plaza.z;
    const along = -(x * dx + z * dz) / length;
    const offset = (x * dz - z * dx) / length;
    const square = ring.r ** 2 - offset ** 2;
    if (square < 0) continue;
    const half = Math.sqrt(square);
    for (const s of [along - half, along + half]) {
      if (s < -1e-6 || s > length + 1e-6) continue;
      const angle = wrap(Math.atan2(z + s * dz / length, x + s * dx / length));
      const at = position(angle);
      if (!crossings.some(c => distance(c.at, at) < 1e-6)) crossings.push({ angle, at });
    }
  }
  crossings.sort((a, b) => a.angle - b.angle);

  const stops = plazaStops.flatMap(([id, degrees]) => {
    const angle = degrees * Math.PI / 180;
    const at = position(angle);
    const wait = position(angle, ring.r + ring.w + 1);
    if (!roads.allows?.(at, wait) || crossings.some(c => distance(c.at, at) < 1.6)) return [];
    if (roads.hazards?.some(h => closest(at, wait, h).d <= h.r + 0.35)) return [];
    return [{ id, angle, at, wait }];
  });
  const bus = stops.length < 2 ? null : {
    id: "plaza",
    stops,
    legs: stops.map((from, i) => {
      const to = stops[(i + 1) % stops.length];
      return { from: from.id, to: to.id, metres: wrap(to.angle - from.angle) * ring.r };
    }),
  };
  return { position, crossings, bus };
}
