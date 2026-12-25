import { closest, planRoute, type Obstacle } from "./route";

/**
 * Roads: the paths a place's people keep to (an avenue, a plaza, a path up to
 * each door), as points joined by straight stretches. A trip follows the
 * shortest way along them, so nobody cuts across the grass. Data only: a
 * Studio can draw a place's roads the same way.
 */
export interface RoadPoint {
  x: number;
  z: number;
}

export interface Roads {
  points: RoadPoint[];
  /** Test the entire segment, including approaches and off-road shortcuts. */
  allows?(from: RoadPoint, to: RoadPoint): boolean;
  height?(at: RoadPoint): number;
  /** Fixed hazards to detour around, including on shortcuts off the road. */
  hazards?: readonly Obstacle[];
  /** Pairs of indexes into points. */
  links: [number, number][];
}

/** A road map built up piece by piece. */
export function createRoads(): Roads & { point(p: RoadPoint): number; link(a: number, b: number): void; line(...ids: number[]): void } {
  const points: RoadPoint[] = [];
  const links: [number, number][] = [];
  return {
    points,
    links,
    point(p) {
      points.push({ x: p.x, z: p.z });
      return points.length - 1;
    },
    link(a, b) {
      if (a !== b) links.push([a, b]);
    },
    line(...ids) {
      for (let i = 1; i < ids.length; i++) this.link(ids[i - 1], ids[i]);
    },
  };
}

const gap = (a: RoadPoint, b: RoadPoint) => Math.hypot(a.x - b.x, a.z - b.z);

function nearest(roads: Roads, p: RoadPoint): number {
  let best = -1;
  roads.points.forEach((q, i) => {
    if (best >= 0 && gap(p, q) >= gap(p, roads.points[best])) return;
    if (!roads.allows || roads.allows(p, q)) best = i;
  });
  return best;
}

/**
 * The way from one spot to another along the roads: onto the nearest road
 * point, the shortest way along, off at the road point nearest the goal, then
 * the last few steps. Spots close together (no road between needed) go straight.
 */
export function roadRoute(roads: Roads, from: RoadPoint, to: RoadPoint): RoadPoint[] {
  const route = shortestPath(roads, from, to);
  const { hazards, allows } = roads;
  if (!hazards?.length) return route;
  const safe = (path: RoadPoint[]) => !allows || validPath(from, path, allows);
  /* Each on its nearer side; on the other where a wall leaves no room there. */
  const round = (steps: readonly RoadPoint[]) => steps.flatMap((point, i) => {
    const at = i ? steps[i - 1] : from;
    const near = planRoute(at, point, hazards);
    return near.length < 2 || !allows || validPath(at, near, allows) ? near : planRoute(at, point, hazards, 0, true);
  });
  /* Right beside one and going across it: first a step clear of it (straight back, or out to a side where there is no room), then round. */
  const beside = route.length ? hazards.find((h) => gap(from, h) < h.r && closest(from, route[0], h).d < gap(from, h) - 0.05) : undefined;
  if (beside) {
    const far = gap(from, beside) || 1, out = beside.r * 1.05;
    const x = (from.x - beside.x) / far, z = (from.z - beside.z) / far;
    const ways = [{ x, z }, { x: -z, z: x }, { x: z, z: -x }]
      .map((to) => round([{ x: beside.x + to.x * out, z: beside.z + to.z * out }, ...route]))
      .filter(safe);
    const long = (path: RoadPoint[]) => path.reduce((sum, p, i) => sum + gap(p, i ? path[i - 1] : from), 0);
    if (ways.length) return ways.sort((a, b) => long(a) - long(b))[0];
  }
  const result = round(route);
  return safe(result) ? result : [];
}

export function validPath(from: RoadPoint, path: readonly RoadPoint[], allows: NonNullable<Roads["allows"]>) {
  return path.length > 0 && path.every((p, i) => allows(i ? path[i - 1] : from, p));
}

/** Where the street from corner `a` to `b` passes `p`; null when that is the corner itself. */
function beside(a: RoadPoint, b: RoadPoint, p: RoadPoint): RoadPoint | null {
  const { t } = closest(a, b, p);
  return t > 0.01 ? { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t } : null;
}

function shortestPath(roads: Roads, from: RoadPoint, to: RoadPoint): RoadPoint[] {
  const allows = roads.allows ?? (() => true);
  if (!roads.points.length) return allows(from, to) ? [to] : [];
  const start = nearest(roads, from);
  const end = nearest(roads, to);
  if (start < 0 || end < 0) return [];
  const shortcut = gap(from, to) <= gap(from, roads.points[start]) + gap(to, roads.points[end]) && allows(from, to);
  const next: number[][] = roads.points.map(() => []);
  for (const [a, b] of roads.links) {
    if (!allows(roads.points[a], roads.points[b])) continue;
    next[a].push(b);
    next[b].push(a);
  }
  const far = roads.points.map(() => Infinity);
  const back = roads.points.map(() => -1);
  const done = roads.points.map(() => false);
  far[start] = 0;
  for (;;) {
    let here = -1;
    for (let i = 0; i < far.length; i++) if (!done[i] && far[i] < Infinity && (here < 0 || far[i] < far[here])) here = i;
    if (here < 0 || here === end) break;
    done[here] = true;
    for (const n of next[here]) {
      const d = far[here] + gap(roads.points[here], roads.points[n]);
      if (d < far[n]) {
        far[n] = d;
        back[n] = here;
      }
    }
  }
  if (far[end] === Infinity) return [];
  if (shortcut) return [to];
  const way: RoadPoint[] = [];
  for (let i = end; i >= 0; i = back[i]) way.unshift(roads.points[i]);
  // A redirect halfway along a bridge should never double back to its nearest endpoint.
  if (way.length > 1 && allows(from, way[1])) {
    const projection = closest(way[0], way[1], from);
    if (gap(from, way[0]) < 0.3 || (projection.t > 0 && projection.d < 0.7)) way.shift();
  }
  const out = way.map((p) => ({ x: p.x, z: p.z }));
  /* Onto the first street, and off the last, right where they pass: no walking to a corner and back. */
  if (out.length > 1) {
    const on = beside(out[0], out[1], from);
    if (on && allows(from, on)) out[0] = on;
  }
  if (out.length > 1) {
    const off = beside(out[out.length - 1], out[out.length - 2], to);
    if (off && allows(off, to)) out[out.length - 1] = off;
  }
  if (gap(out[out.length - 1], to) > 1e-6) out.push({ x: to.x, z: to.z });
  return out;
}
