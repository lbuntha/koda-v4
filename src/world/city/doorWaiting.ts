import type { Vec3 } from "../../skills/kit/world3d/physics";
import { facingOf, placeById, type CityPlaceId } from "./places";

type Point = Pick<Vec3, "x" | "z">;

/** Reserve both sides of the approach, leaving the middle free for entry and exit. */
export function doorWaiting(frontOf: (id: CityPlaceId) => Vec3, valid: (spot: Point) => boolean = () => true, lookup = placeById) {
  const spots = new Map<string, { place: CityPlaceId; at: Vec3 }>();

  function reserve(who: string, place: CityPlaceId, occupied: readonly Point[]) {
    const current = spots.get(who);
    if (current?.place === place) return current.at;
    spots.delete(who);
    const front = frontOf(place);
    const building = lookup(place);
    const yaw = facingOf(building);
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    const taken = [...occupied, ...Array.from(spots.values(), (spot) => spot.at)];
    for (let i = 0; i < 64; i++) {
      // Leave extra space for Koda and the camera on the way out of Home.
      const side = (i % 2 ? -1 : 1) * building.entrance.waitingOffset;
      const back = Math.floor(i / 2) * building.entrance.rowSpacing;
      const at = { x: front.x + side * dz + back * dx, y: 0, z: front.z - side * dx + back * dz };
      if (!valid(at) || taken.some((p) => Math.hypot(p.x - at.x, p.z - at.z) < 1.15)) continue;
      spots.set(who, { place, at });
      return at;
    }
    return front;
  }

  return { reserve, release: (who: string) => spots.delete(who) };
}
