import type { RoadPoint } from "../../skills/kit/world3d/activities/roads";
import type { CityBuilding } from "./cityLayout";

type Building = Omit<CityBuilding, "activity" | "id">;

export function orientation(place: Building, plaza: RoadPoint) {
  const { facing } = place.entrance;
  return facing === "plaza" ? Math.atan2(plaza.x - place.at.x, plaza.z - place.at.z) : facing;
}

export function frontPoint(place: Building, yaw: number, distance: number) {
  const out = place.size.d / 2 + distance;
  return { x: place.at.x + Math.sin(yaw) * out, z: place.at.z + Math.cos(yaw) * out };
}

export function footprint(place: Building, yaw: number) {
  /* The park and the forest have a gate in front, not a wall: Koda may stand in it. */
  const gate = place.style === "park" || place.style === "forest" ? 1.6 : 0;
  const offset = -gate / 2;
  const trim = gate ? -gate : 0.12;
  return {
    x: place.at.x + offset * Math.sin(yaw), z: place.at.z + offset * Math.cos(yaw),
    w: place.size.w + (gate ? 0 : trim), d: place.size.d + trim, yaw,
  };
}

/** Intersect the segment with each local axis of the rotated building, including body clearance. */
export function blocksPath(box: NonNullable<ReturnType<typeof footprint>>) {
  const c = Math.cos(box.yaw), s = Math.sin(box.yaw);
  const local = (p: RoadPoint) => ({
    x: (p.x - box.x) * c - (p.z - box.z) * s,
    z: (p.x - box.x) * s + (p.z - box.z) * c,
  });
  return (from: RoadPoint, to: RoadPoint) => {
    const a = local(from), b = local(to);
    let enter = 0, exit = 1;
    function overlaps(start: number, end: number, half: number) {
      const delta = end - start;
      if (Math.abs(delta) < 1e-9) return Math.abs(start) < half;
      const t1 = (-half - start) / delta, t2 = (half - start) / delta;
      enter = Math.max(enter, Math.min(t1, t2));
      exit = Math.min(exit, Math.max(t1, t2));
      return enter < exit;
    }
    return overlaps(a.x, b.x, box.w / 2 + 0.3) && overlaps(a.z, b.z, box.d / 2 + 0.3);
  };
}
