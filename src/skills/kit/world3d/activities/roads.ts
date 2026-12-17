import { planRoute, type Obstacle } from "./route";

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
  let best = 0;
  roads.points.forEach((q, i) => {
    if (gap(p, q) < gap(p, roads.points[best])) best = i;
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
  const { hazards } = roads;
  if (!hazards?.length) return route;
  return route.flatMap((point, i) => planRoute(i ? route[i - 1] : from, point, hazards));
}

function shortestPath(roads: Roads, from: RoadPoint, to: RoadPoint): RoadPoint[] {
  if (!roads.points.length) return [to];
  const start = nearest(roads, from);
  const end = nearest(roads, to);
  if (gap(from, to) <= gap(from, roads.points[start]) + gap(to, roads.points[end])) return [to];
  const next: number[][] = roads.points.map(() => []);
  for (const [a, b] of roads.links) {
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
  if (far[end] === Infinity) return [to];
  const way: RoadPoint[] = [];
  for (let i = end; i >= 0; i = back[i]) way.unshift(roads.points[i]);
  /* Already past the first road point (heading the same way)? Skip it. */
  if (way.length > 1 && (gap(from, way[0]) < 0.3 || (gap(from, way[1]) < gap(way[0], way[1]) && gap(from, way[0]) < 1.5))) way.shift();
  const out = way.map((p) => ({ x: p.x, z: p.z }));
  if (gap(out[out.length - 1], to) > 0.05) out.push({ x: to.x, z: to.z });
  return out;
}
