/**
 * Synthetic ink for the golden set: ideal, wobbly, reversed, half, scribbled,
 * moved. Seeded, so every run is the same.
 *
 * These stand in for real children's traces until the Phase 1 player can
 * record them; recorded traces are then added beside these, not instead.
 */

import { pointAt, track } from "../geometry/polyline";
import type { Point } from "../geometry/types";
import type { InkPoint } from "../score/capture";
export * from "../score/ink";

export const reversed = (points: Point[]) => [...points].reverse();

/** The part of the ink from `from` to `to` (fractions of its length). */
export function part(points: Point[], from: number, to: number, step = 6): Point[] {
  const t = track(points);
  const out: Point[] = [];
  const a = from * t.length;
  const b = to * t.length;
  for (let s = a; s < b; s += step) out.push(pointAt(t, s));
  out.push(pointAt(t, b));
  return out;
}

/** Back and forth along the stroke. */
export function scribble(points: Point[], passes = 5): Point[] {
  const out: Point[] = [];
  for (let k = 0; k < passes; k++) out.push(...(k % 2 === 0 ? points : reversed(points)));
  return out;
}

/** Resize, rotate and move a whole drawing about the canvas centre. */
export function moved(strokes: Point[][], { scale = 1, dx = 0, dy = 0, rotation = 0 } = {}): Point[][] {
  const r = (rotation * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return strokes.map((stroke) =>
    stroke.map((p) => {
      const x = (p.x - 500) * scale;
      const y = (p.y - 500) * scale;
      return { x: 500 + x * c - y * s + dx, y: 500 + x * s + y * c + dy };
    }),
  );
}

/** As pointer events, `dt` ms apart, strokes `gap` ms apart. */
export function timed(strokes: Point[][], dt = 10, gap = 400): InkPoint[][] {
  let t = 0;
  return strokes.map((stroke) => {
    const out = stroke.map((p) => ({ ...p, t: (t += dt) }));
    t += gap;
    return out;
  });
}
