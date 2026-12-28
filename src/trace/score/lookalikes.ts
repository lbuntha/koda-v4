/**
 * Letters easily taken for one another (ច ឆ · ប ម · រ វ). A child's hand is
 * judged generously, and generous enough for a shaky ច is generous enough for
 * a neat ឆ — so with no guide, writing is also held against the other letters
 * of its set, and one that is clearly another letter is called by its name.
 *
 * Quick first: every letter is compared once, laid on the same square. Only a
 * letter nearer than the one asked for is then fitted properly, so writing the
 * right letter costs next to nothing.
 */

import { bounds, resample } from "../geometry/polyline";
import type { Point, TraceItem } from "../geometry/types";
import { modeOf } from "../geometry/types";
import { chamfer, fitInk } from "./fitInk";
import { prepareItem } from "./score";

/** Points this far apart are enough to tell letters by. */
const STEP = 28;
/** How many nearer letters are fitted properly. */
const CLOSE_LOOK = 2;
/** Another letter must fit this much better before the writing is called that letter. */
const CLEARLY = 0.7;

const thin = (strokes: Point[][]) => strokes.map((s) => (s.length > 1 ? resample(s, STEP) : s));

/** Laid on a unit square, so only the shape counts. */
function unit(strokes: Point[][]): Point[] {
  const b = bounds(strokes);
  const size = Math.max(b.maxX - b.minX, b.maxY - b.minY) || 1;
  return strokes.flat().map((p) => ({ x: (p.x - (b.minX + b.maxX) / 2) / size, y: (p.y - (b.minY + b.maxY) / 2) / size }));
}

interface Shape {
  strokes: Point[][];
  unit: Point[];
}
const shapes = new WeakMap<TraceItem, Shape>();
function shapeOf(item: TraceItem): Shape {
  let s = shapes.get(item);
  if (!s) {
    const strokes = thin(prepareItem(item).map((t) => t.samples));
    shapes.set(item, (s = { strokes, unit: unit(strokes) }));
  }
  return s;
}

const isLetter = (i: TraceItem) => modeOf(i.kind) === "writing" && !i.carrier && i.strokes.length > 0;

/** The letter of `set` that the ink clearly is instead of `item`, or null. */
export function writtenInstead(ink: Point[][], item: TraceItem, set: readonly TraceItem[]): TraceItem | null {
  if (!isLetter(item)) return null;
  const pen = thin(ink);
  const flat = unit(pen);
  const asked = shapeOf(item);
  const far = chamfer(flat, asked.unit);
  const nearer = set
    .filter((o) => o.id !== item.id && o.title !== item.title && isLetter(o))
    .map((o) => ({ o, d: chamfer(flat, shapeOf(o).unit) }))
    .filter(({ d }) => d < far)
    .sort((a, b) => a.d - b.d)
    .slice(0, CLOSE_LOOK);
  if (nearer.length === 0) return null;
  const own = fitInk(pen, asked.strokes).cost;
  const best = nearer.map(({ o }) => ({ o, cost: fitInk(pen, shapeOf(o).strokes).cost })).sort((a, b) => a.cost - b.cost)[0];
  return best.cost < own * CLEARLY ? best.o : null;
}
