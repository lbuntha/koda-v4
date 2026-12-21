import { roadRoute, validPath, type RoadPoint, type Roads } from "../../skills/kit/world3d/activities/roads";
import { closest, type Obstacle } from "../../skills/kit/world3d/activities/route";
import { doorFront, facingOf, type CityPlace, type CityPlaceId } from "./places";

const gap = (a: RoadPoint, b: RoadPoint) => Math.hypot(a.x - b.x, a.z - b.z);

/** Residents use the public street graph, but stop outside both SC3 waiting lanes.
 * The learner's graph and doorway reservations stay untouched. */
export function residentRoutes(roads: Roads, places: readonly CityPlace[], obstacles: readonly Obstacle[] = []) {
  const doors = places.map(place => {
    const yaw = facingOf(place);
    return { place, door: doorFront(place, 0), dx: Math.sin(yaw), dz: Math.cos(yaw) };
  });
  const allows = (a: RoadPoint, b: RoadPoint) =>
    (!roads.allows || roads.allows(a, b)) &&
    doors.every(({ door, place }) => closest(a, b, door).d >= place.entrance.stop + 0.45);
  const streets = { ...roads, allows };
  const spots = new Map<CityPlaceId, RoadPoint[]>();
  for (const { place, door, dx, dz } of doors) {
    const choices: RoadPoint[] = [];
    // Alternate sides before placing a second pair farther along the frontage.
    for (const back of [2.6, 4.2, 5.8]) {
      for (const side of [-1, 1]) {
        const offset = side * (place.entrance.waitingOffset + 1.6);
        const at = { x: door.x + back * dx + offset * dz, z: door.z + back * dz - offset * dx };
        if (!allows(at, at) || obstacles.some(o => gap(at, o) < o.r + 0.3)) continue;
        // A neighbouring building can face this one across the same pavement.
        if (doors.some(other => {
          const x = at.x - other.door.x, z = at.z - other.door.z;
          const along = x * other.dx + z * other.dz;
          const across = Math.abs(x * other.dz - z * other.dx);
          return along >= 0 && along < 6 && across < other.place.entrance.waitingOffset + 1.15;
        })) continue;
        choices.push(at);
      }
    }
    spots.set(place.id, choices);
  }
  const free = (at: RoadPoint, occupied: readonly RoadPoint[]) => occupied.every(p => gap(p, at) >= 1.15);

  function pathTo(from: RoadPoint, at: RoadPoint) {
    const path = roadRoute(streets, from, at);
    if (!validPath(from, path, allows)) return [];
    return path.map(p => ({ ...p, y: roads.height?.(p) ?? 0 }));
  }

  function route(from: RoadPoint, place: CityPlaceId, occupied: readonly RoadPoint[]) {
    for (const at of spots.get(place) ?? []) {
      if (!free(at, occupied)) continue;
      const path = pathTo(from, at);
      if (path.length) return { at, path };
    }
    return null;
  }
  return { route, spots, pathTo };
}
