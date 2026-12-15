import { pushOut, type Area, type Solid } from "../avatar/solids";
import type { Vec3 } from "../physics";

type Point = Pick<Vec3, "x" | "z">;
export interface WalkingFloor {
  solids: readonly Solid[];
  area: Area;
  radius: number;
}

/** Small indoor spaces. Use the same rotated boxes, circles and walls as the
 * collision solver. Search only when the straight walk is blocked. */
export function floorRoute(from: Point, to: Point, floor: WalkingFloor): Vec3[] {
  const { solids, area, radius } = floor;
  const cell = 0.12;
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const point = (p: Point) => ({ x: p.x, y: 0, z: p.z });
  const free = (p: Point) => !pushOut(p, radius, solids, area).hit;
  const clear = (a: Point, b: Point) => {
    const n = Math.max(1, Math.ceil(distance(a, b) / (cell / 2)));
    for (let i = 1; i <= n; i++) {
      if (!free({ x: a.x + (b.x - a.x) * i / n, z: a.z + (b.z - a.z) * i / n })) return false;
    }
    return true;
  };
  if (clear(from, to)) return [point(to)];

  // A breadth-first search also gives the closest reachable alternative for
  // a tap inside an object or behind furniture that seals off a corner.
  const start = pushOut(from, radius, solids, area);
  const queue = [{ ...point(start), parent: -1 }];
  const visited = new Set(["0,0"]);
  let best = 0;
  let gap = distance(start, to);
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    const d = distance(p, to);
    if (d < gap) {
      best = i;
      gap = d;
    }
    if (d <= cell * 1.5 && clear(p, to)) {
      best = queue.push({ ...point(to), parent: i }) - 1;
      break;
    }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = p.x + dx * cell, z = p.z + dz * cell;
      const key = Math.round((x - start.x) / cell) + "," + Math.round((z - start.z) / cell);
      if (visited.has(key)) continue;
      visited.add(key);
      if (free({ x, z })) queue.push({ x, y: 0, z, parent: i });
    }
  }
  // Skip intermediate cells wherever there is a clear line of sight.
  const path: Vec3[] = [];
  for (let i = best; i >= 0; i = queue[i].parent) path.push(point(queue[i]));
  const route: Vec3[] = [];
  for (let i = path.length - 1; i > 0;) {
    let next = 0;
    while (next < i - 1 && !clear(path[i], path[next])) next++;
    route.push(path[next]);
    i = next;
  }
  return route.length ? route : [point(start)];
}
