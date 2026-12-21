import { closest, type Obstacle } from "../../skills/kit/world3d/activities/route";

type Point = { x: number; z: number };

/** Aim along the first street, even if it leads away from the final door. */
export function routePreview(from: Point, path: readonly Point[]) {
  const next = path.find(p => Math.hypot(p.x - from.x, p.z - from.z) > 0.6);
  if (!next) return null;
  const yaw = Math.atan2(from.x - next.x, from.z - next.z);
  const lead = Math.min(2, Math.hypot(from.x - next.x, from.z - next.z) / 2);
  return { yaw, target: { x: from.x - Math.sin(yaw) * lead, y: 1.1, z: from.z - Math.cos(yaw) * lead } };
}

/** Prefer the plaza side. Try adjacent sight lines before pulling in closer. */
export function doorFrame(actor: Point, door: Point, obstacles: readonly Obstacle[], zoom: number) {
  const target = { x: (actor.x * 2 + door.x) / 3, y: 1.25, z: (actor.z * 2 + door.z) / 3 };
  const behind = Math.atan2(actor.x - door.x, actor.z - door.z);
  for (const scale of [zoom, Math.max(zoom, 1.55), 1.8]) {
    for (const offset of [0, .32, -.32, .64, -.64, .95, -.95]) {
      const yaw = behind + offset;
      const camera = { x: target.x + 11 * Math.sin(yaw) / scale, z: target.z + 11 * Math.cos(yaw) / scale };
      if (obstacles.every(o => [actor, door].every(p => {
        const hit = closest(p, camera, o);
        return hit.t === 0 || hit.d >= o.r;
      }))) return { target, yaw, zoom: scale };
    }
  }
  return { target, yaw: behind, zoom: 1.8 };
}
