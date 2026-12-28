/**
 * Ink made from an item's own strokes: exactly on the line, or with the small
 * waves of a careful hand. Seeded, so the same item always gives the same ink.
 * The Studio test-writes letters with it; the tests stand it in for children.
 */

import { strokePolyline } from "../geometry/bezier";
import { resample, track } from "../geometry/polyline";
import type { Point, Stroke, TraceItem } from "../geometry/types";
import { normal, sub } from "../geometry/vec";

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ordered = (item: TraceItem) => [...item.strokes].sort((a, b) => a.order - b.order);

/** Exactly on the stroke. */
export function ideal(stroke: Stroke, step = 6): Point[] {
  const poly = strokePolyline(stroke);
  return poly.length === 1 ? [poly[0]] : resample(poly, step);
}

export const idealAll = (item: TraceItem, step?: number) => ordered(item).map((s) => ideal(s, step));

/** Sideways waves of about `amp` units, like an unsteady hand. */
export function wobble(points: Point[], amp: number, seed: number): Point[] {
  if (points.length < 2) return points;
  const r = rng(seed);
  const t = track(points);
  const f1 = 2 + r();
  const f2 = 5 + 2 * r();
  const p1 = r() * Math.PI * 2;
  const p2 = r() * Math.PI * 2;
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    const n = normal(sub(b, a));
    const u = t.length === 0 ? 0 : t.cum[i] / t.length;
    const off = amp * (0.6 * Math.sin(2 * Math.PI * f1 * u + p1) + 0.4 * Math.sin(2 * Math.PI * f2 * u + p2));
    return { x: p.x + n.x * off, y: p.y + n.y * off };
  });
}

export const wobbleAll = (item: TraceItem, amp: number, seed = 1, step?: number) => idealAll(item, step).map((s, i) => wobble(s, amp, seed + i));
