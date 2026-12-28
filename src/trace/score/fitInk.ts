/**
 * Writing with no guide (copy, memory): the child's letter can be anywhere on
 * the grid, at any size. Before strokes are compared, move and resize the ink
 * onto the target — within limits, so a squashed or tilted letter still
 * looks squashed or tilted to the scorer.
 */

import { bounds, centroid } from "../geometry/polyline";
import type { Point } from "../geometry/types";
import { dist } from "../geometry/vec";

export interface FitLimits {
  /** ± degrees of rotation to try. */
  rotation?: number;
  /** ± fraction the aspect may drift (0.25 = 0.8×…1.25×). */
  aspect?: number;
  /** Allowed uniform scale range. */
  scale?: [number, number];
  /** Furthest the ink may be moved, in units. */
  shift?: number;
}

export interface Transform {
  /** Ink centroid, the pivot. */
  from: Point;
  /** Where the pivot lands. */
  to: Point;
  scale: number;
  aspect: number;
  rotation: number;
}

export const IDENTITY: Transform = { from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, scale: 1, aspect: 1, rotation: 0 };

export function applyTransform(p: Point, t: Transform): Point {
  const sx = t.scale * Math.sqrt(t.aspect);
  const sy = t.scale / Math.sqrt(t.aspect);
  const x = (p.x - t.from.x) * sx;
  const y = (p.y - t.from.y) * sy;
  const r = (t.rotation * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: t.to.x + x * c - y * s, y: t.to.y + x * s + y * c };
}

/** Points as x,y,x,y… : the fit compares every point with every point hundreds of times, so it walks plain numbers. */
const flatOf = (points: Point[]): Float64Array => {
  const out = new Float64Array(points.length * 2);
  points.forEach((p, i) => {
    out[2 * i] = p.x;
    out[2 * i + 1] = p.y;
  });
  return out;
};

/** Mean distance of each point to the nearest point of the other set, both ways. Gives up (Infinity) once it cannot be under `limit`. */
function chamferFlat(a: Float64Array, b: Float64Array, near: Float64Array, limit = Infinity): number {
  const na = a.length / 2;
  const nb = b.length / 2;
  near.fill(Infinity, 0, nb);
  let there = 0;
  for (let i = 0; i < a.length; i += 2) {
    const x = a[i];
    const y = a[i + 1];
    let best = Infinity;
    for (let j = 0, k = 0; k < nb; j += 2, k++) {
      const dx = b[j] - x;
      const dy = b[j + 1] - y;
      const d = dx * dx + dy * dy;
      if (d < best) best = d;
      if (d < near[k]) near[k] = d;
    }
    there += Math.sqrt(best);
    if (there / na / 2 > limit) return Infinity;
  }
  let back = 0;
  for (let k = 0; k < nb; k++) back += Math.sqrt(near[k]);
  return (there / Math.max(1, na) + back / Math.max(1, nb)) / 2;
}

/** Mean distance of each point to the nearest point of the other set, both ways. */
export const chamfer = (a: Point[], b: Point[]): number => (a.length && b.length ? chamferFlat(flatOf(a), flatOf(b), new Float64Array(b.length)) : Infinity);

const diagonal = (groups: Point[][]) => {
  const b = bounds(groups);
  return Math.hypot(b.maxX - b.minX, b.maxY - b.minY);
};

/**
 * The transform (within `limits`) that lays `ink` best over `target`. Both are
 * sampled point clouds (resample first). Returns the transform and its cost.
 */
export function fitInk(ink: Point[][], target: Point[][], limits: FitLimits = {}): { transform: Transform; cost: number } {
  const { rotation = 10, aspect = 0.25, scale: scaleRange = [0.2, 5], shift = Infinity } = limits;
  const inkPoints = ink.flat();
  const targetPoints = target.flat();
  if (inkPoints.length === 0 || targetPoints.length === 0) return { transform: IDENTITY, cost: Infinity };

  const from = centroid(ink);
  const aim = centroid(target);
  const shifted = dist(from, aim) > shift ? { x: from.x + ((aim.x - from.x) * shift) / dist(from, aim), y: from.y + ((aim.y - from.y) * shift) / dist(from, aim) } : aim;
  const inkDiag = diagonal(ink);
  const baseScale = inkDiag === 0 ? 1 : Math.min(scaleRange[1], Math.max(scaleRange[0], diagonal(target) / inkDiag));

  const goal = flatOf(targetPoints);
  const near = new Float64Array(targetPoints.length);
  const moved = new Float64Array(inkPoints.length * 2);
  /** How far the ink, moved by `t`, lies from the target; not worked out to the end when it is worse than `limit`. */
  const cost = (t: Transform, limit?: number) => {
    inkPoints.forEach((p, i) => {
      const q = applyTransform(p, t);
      moved[2 * i] = q.x;
      moved[2 * i + 1] = q.y;
    });
    return chamferFlat(moved, goal, near, limit);
  };

  let best: Transform = { from, to: shifted, scale: baseScale, aspect: 1, rotation: 0 };
  let bestCost = cost(best);

  const rotations = rotation > 0 ? [-rotation, -rotation / 2, 0, rotation / 2, rotation] : [0];
  const aspects = aspect > 0 ? [1 / (1 + aspect), 1 / (1 + aspect / 2), 1, 1 + aspect / 2, 1 + aspect] : [1];
  for (const r of rotations) {
    for (const a of aspects) {
      const t = { ...best, rotation: r, aspect: a };
      const c = cost(t, bestCost);
      if (c < bestCost) {
        best = t;
        bestCost = c;
      }
    }
  }

  // Refine: coordinate descent on position, scale, aspect and rotation with shrinking steps.
  const clampShift = (to: Point) => {
    const d = dist(from, to);
    return d <= shift ? to : { x: from.x + ((to.x - from.x) * shift) / d, y: from.y + ((to.y - from.y) * shift) / d };
  };
  let step = { move: 40, scale: 0.08, aspect: 0.06, rotation: rotation / 4 };
  for (let round = 0; round < 6; round++) {
    let improved = true;
    while (improved) {
      improved = false;
      const tries: Transform[] = [
        { ...best, to: clampShift({ x: best.to.x + step.move, y: best.to.y }) },
        { ...best, to: clampShift({ x: best.to.x - step.move, y: best.to.y }) },
        { ...best, to: clampShift({ x: best.to.x, y: best.to.y + step.move }) },
        { ...best, to: clampShift({ x: best.to.x, y: best.to.y - step.move }) },
        { ...best, scale: Math.min(scaleRange[1], best.scale * (1 + step.scale)) },
        { ...best, scale: Math.max(scaleRange[0], best.scale / (1 + step.scale)) },
      ];
      if (aspect > 0) {
        tries.push({ ...best, aspect: Math.min(1 + aspect, best.aspect * (1 + step.aspect)) });
        tries.push({ ...best, aspect: Math.max(1 / (1 + aspect), best.aspect / (1 + step.aspect)) });
      }
      if (rotation > 0) {
        tries.push({ ...best, rotation: Math.min(rotation, best.rotation + step.rotation) });
        tries.push({ ...best, rotation: Math.max(-rotation, best.rotation - step.rotation) });
      }
      for (const t of tries) {
        const c = cost(t, bestCost);
        if (c < bestCost - 1e-6) {
          best = t;
          bestCost = c;
          improved = true;
        }
      }
    }
    step = { move: step.move / 2, scale: step.scale / 2, aspect: step.aspect / 2, rotation: step.rotation / 2 };
  }
  return { transform: best, cost: bestCost };
}
