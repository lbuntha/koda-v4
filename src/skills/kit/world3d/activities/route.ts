import type { Vec3 } from "../physics";

/** Something Koda walks round: a circle on the floor (a desk, a fountain, a portal's base). */
export interface Obstacle {
  x: number;
  z: number;
  /** Radius, with the room Koda's body needs already added. */
  r: number;
}

type P = { x: number; z: number };

/** Closest approach of the segment a→b to a point, and where along it (0..1). */
export function closest(a: P, b: P, c: P): { d: number; t: number } {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((c.x - a.x) * dx + (c.z - a.z) * dz) / len2));
  return { d: Math.hypot(a.x + dx * t - c.x, a.z + dz * t - c.z), t };
}

/**
 * A walking route from `from` to `to` round the obstacles: the points to walk
 * through (the last one is `to`), for `actor.walkPath`. Each detour passes a
 * blocking obstacle on its nearer side, a little wider than its radius. An
 * obstacle that holds `from` or `to` (Koda starting at a desk, stopping at a
 * portal's mouth) is not in the way. Small and plain: rooms and squares have a
 * handful of things, not a maze. `farSide`: pass on the other side, when a wall
 * stands on the nearer one.
 */
export function planRoute(from: P, to: P, obstacles: readonly Obstacle[], depth = 0, farSide = false): Vec3[] {
  const goal: Vec3 = { x: to.x, y: 0, z: to.z };
  if (depth > 5) return [goal];
  let worst: { o: Obstacle; t: number; d: number } | null = null;
  for (const o of obstacles) {
    if (Math.hypot(from.x - o.x, from.z - o.z) < o.r || Math.hypot(to.x - o.x, to.z - o.z) < o.r) continue;
    const { d, t } = closest(from, to, o);
    if (d < o.r && (!worst || t < worst.t)) worst = { o, t, d };
  }
  if (!worst) return [goal];

  /* Pass on the side the straight line already leans to, by 25% more than the radius. */
  const { o } = worst;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dz) || 1;
  let nx = -dz / len;
  let nz = dx / len;
  const side = (from.x + dx * worst.t - o.x) * nx + (from.z + dz * worst.t - o.z) * nz;
  if (side < 0 !== farSide) {
    nx = -nx;
    nz = -nz;
  }
  const wide = o.r * 1.25;
  /* Two points beside it, before and after, so Koda curves round instead of grazing it. */
  const ax = dx / len;
  const az = dz / len;
  const before = { x: o.x + nx * wide - ax * o.r * 0.7, z: o.z + nz * wide - az * o.r * 0.7 };
  const after = { x: o.x + nx * wide + ax * o.r * 0.7, z: o.z + nz * wide + az * o.r * 0.7 };
  return [...planRoute(from, before, obstacles, depth + 1, farSide), ...planRoute(before, after, obstacles, depth + 1, farSide), ...planRoute(after, to, obstacles, depth + 1, farSide)];
}

/**
 * Where Koda can really stand for a tap at `to`: inside the walkable `area`,
 * and outside every obstacle. A tap on something (a plant, a desk) becomes the
 * spot beside it on Koda's side, and `hit` says what it was, so Koda can stop
 * there and look at it instead of walking into it.
 */
export function reachable(
  to: P,
  from: P,
  obstacles: readonly Obstacle[],
  area?: { left: number; right: number; back: number; front: number },
): { at: P; hit?: Obstacle } {
  let at = { x: to.x, z: to.z };
  if (area) at = { x: Math.min(area.right, Math.max(area.left, at.x)), z: Math.min(area.front, Math.max(area.back, at.z)) };
  let hit: Obstacle | undefined;
  for (let pass = 0; pass < 3; pass++) {
    const inside = obstacles.find((o) => Math.hypot(at.x - o.x, at.z - o.z) < o.r);
    if (!inside) break;
    hit ??= inside;
    /* Out to the edge, on the side the tap was (or Koda's side, for a tap dead centre). */
    let dx = at.x - inside.x;
    let dz = at.z - inside.z;
    if (Math.hypot(dx, dz) < 0.05) {
      dx = from.x - inside.x;
      dz = from.z - inside.z;
    }
    const len = Math.hypot(dx, dz) || 1;
    at = { x: inside.x + (dx / len) * (inside.r + 0.06), z: inside.z + (dz / len) * (inside.r + 0.06) };
    if (area) at = { x: Math.min(area.right, Math.max(area.left, at.x)), z: Math.min(area.front, Math.max(area.back, at.z)) };
  }
  return { at, hit };
}
