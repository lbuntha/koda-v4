import { createDriveLoop } from "../../skills/kit/world3d/activities/driveLoop";
import type { RoadPoint, Roads } from "../../skills/kit/world3d/activities/roads";
import { closest } from "../../skills/kit/world3d/activities/route";
import { VEHICLES } from "../../skills/kit/world3d/props/vehicles";
import type { CityLayout } from "./cityLayout";

const distance = (a: RoadPoint, b: RoadPoint) => Math.hypot(a.x - b.x, a.z - b.z);

/** Half of a zebra crossing, along the road. */
export const CROSSING_HALF = 1.8;
/** Metres ahead of a vehicle's nose where someone on the road makes it wait. */
export const vehicleLookAhead = 3.4;

/** "clear" lets vehicles already inside finish. "hold" admits no new traffic. */
export function crossingPriority(walkers: number, vehicles: number, walkRequested: boolean) {
  if (walkers > 0 && vehicles > 0) return "hold";
  if (walkers > 0) return "walk";
  if (vehicles > 0) return "clear";
  return walkRequested ? "walk" : "drive";
}

/**
 * What drives in the City and where: one round trip along its streets
 * (`paths.drive` in the layout), the paths that cross it, and the bus line with
 * a stop near the places. Every spot is `s`, metres along the round trip.
 */
export function cityTraffic(city: CityLayout, roads: Roads) {
  const { corners, radius, lane, width, stops: places } = city.paths.drive;
  const loop = createDriveLoop(corners, radius);
  const position = (s: number, way: 1 | -1 = 1) => loop.at(s, way, lane);

  const crossings: { s: number; at: RoadPoint; yaw: number }[] = [];
  for (const [i, j] of roads.links) {
    for (const s of loop.crossedBy(roads.points[i], roads.points[j])) {
      if (crossings.some((c) => Math.abs(c.s - s) < CROSSING_HALF * 2)) continue;
      const { x, z, yaw } = loop.at(s);
      crossings.push({ s, at: { x, z }, yaw });
    }
  }
  crossings.sort((a, b) => a.s - b.s);

  const stops = places.flatMap(({ id, x, z }) => {
    const wait = { x, z }, s = loop.nearest(wait);
    const { yaw, ...at } = position(s);
    if (!roads.allows?.(at, wait) || crossings.some((c) => distance(c.at, at) < CROSSING_HALF + VEHICLES.bus.half)) return [];
    if (roads.hazards?.some((h) => closest(at, wait, h).d <= h.r + 0.35)) return [];
    return [{ id, s, at, wait, yaw }];
  }).sort((a, b) => a.s - b.s);
  const bus = stops.length < 2 ? null : {
    stops,
    length: loop.length,
    legs: stops.map((from, i) => {
      const to = stops[(i + 1) % stops.length];
      return { from: from.id, to: to.id, metres: loop.wrap(to.s - from.s) };
    }),
  };
  return { loop, position, crossings, bus, width };
}
export type CityTraffic = ReturnType<typeof cityTraffic>;
