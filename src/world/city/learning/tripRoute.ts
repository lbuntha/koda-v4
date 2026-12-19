import { roadRoute, validPath, type RoadPoint, type Roads } from "../../../skills/kit/world3d/activities/roads";
import type { CityLayout } from "../cityLayout";
import { citySurface } from "../citySurface";
import { cityPlaces, doorFront } from "../places";
import type { TripRequest, TripResult } from "./types";

type Route = (TripRequest & { status: "ready"; path: RoadPoint[] })
  | (TripResult & { status: "blocked" });

/** Replan from the current pose when a crossing closes. Never change the scene's shared roads. */
export function tripRouter(city: CityLayout, roads: Roads) {
  const { placeById } = cityPlaces(city);
  return function plan(
    { tripId, destination }: TripRequest,
    from: RoadPoint,
    closedBridges: ReadonlySet<string> = new Set(),
  ): Route {
    const place = placeById(destination);
    const goal = doorFront(place, place.entrance.stop);
    const blocked = { tripId, destination, status: "blocked" } as const;
    const safe = roads.allows;
    if (!safe) return blocked;

    // Keep building collisions and hazards. Apply closures to every segment,
    // including shortcuts to the first street and the final door approach.
    const bridges = city.terrain.bridges.filter(bridge => !closedBridges.has(bridge.id));
    const surface = bridges.length === city.terrain.bridges.length
      ? undefined
      : citySurface({ ...city, terrain: { ...city.terrain, bridges } });
    const allows = (a: RoadPoint, b: RoadPoint) => safe(a, b) && (!surface || surface.allows(a, b));
    const path = roadRoute({ ...roads, allows }, from, goal);
    if (!validPath(from, path, allows)) return blocked;
    return { tripId, destination, status: "ready", path };
  };
}
