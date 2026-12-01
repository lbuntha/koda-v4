/**
 * Stroke order and direction for a Khmer vowel or sign, after Auto strokes has
 * found its pieces. Auto strokes reads pieces in reading order and in whatever
 * direction the outline gave; children are taught otherwise:
 *
 * - a part left of the letter (the េ shape) comes FIRST, starting at its
 *   bottom loop, going up and ending with the hook at the top;
 * - a part above (ិ ី ឹ ឺ) starts at its left end and goes over the top
 *   (clockwise); its upright ticks are written top to bottom;
 * - a part right of the letter (ា) and a part below (ុ) start at the top;
 *   ូ ួ start at their left end;
 * - small circles (ំ ះ) start on the left and go clockwise; ំ is the last
 *   thing written, ះ's top circle comes before its bottom one.
 *
 * Taken from Khmer tracing sheets with numbered arrows (Rermork vowel set).
 * The author still checks each item: these are the common rules, not every
 * teacher's.
 */

import { reverseStroke } from "../geometry/edit";
import type { Box, Stroke } from "../geometry/types";

type Part = "left" | "above" | "right" | "below" | "ring";

interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const bounds = (s: Stroke): Bounds => {
  const xs = s.nodes.map((n) => n.x);
  const ys = s.nodes.map((n) => n.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
};

/** Where the base letter's ink sits inside its box (Noto Sans Khmer: about the middle third of the em). */
const inkOf = (box: Box) => ({ left: box.x, right: box.x + box.w, top: box.y + box.h * 0.24, bottom: box.y + box.h * 0.78 });

export function partOf(s: Stroke, box: Box): Part {
  const b = bounds(s);
  const ink = inkOf(box);
  const small = b.maxX - b.minX < box.h * 0.18 && b.maxY - b.minY < box.h * 0.18;
  if (s.closed && small) return "ring";
  if (b.maxX <= ink.left + box.w * 0.08) return "left";
  if (b.minX >= ink.right - box.w * 0.08) return "right";
  if (b.maxY <= ink.top + box.h * 0.04) return "above";
  if (b.minY >= ink.bottom - box.h * 0.04) return "below";
  return (b.minX + b.maxX) / 2 < box.x + box.w / 2 ? "left" : "right";
}

const start = (s: Stroke) => s.nodes[0];
const end = (s: Stroke) => s.nodes[s.nodes.length - 1];

/** Signed area on screen (y down): positive = clockwise as the child sees it. */
const turn = (s: Stroke) => {
  let a = 0;
  for (let i = 0; i < s.nodes.length; i++) {
    const p = s.nodes[i];
    const q = s.nodes[(i + 1) % s.nodes.length];
    a += p.x * q.y - q.x * p.y;
  }
  return a;
};

/** A closed stroke beginning at its leftmost point and going clockwise. */
function fromLeftClockwise(s: Stroke): Stroke {
  let out = turn(s) < 0 ? reverseStroke(s) : s;
  let at = 0;
  out.nodes.forEach((n, i) => {
    if (n.x < out.nodes[at].x) at = i;
  });
  if (at) out = { ...out, nodes: [...out.nodes.slice(at), ...out.nodes.slice(0, at)] };
  return out;
}

const startAtBottom = (s: Stroke) => (start(s).y < end(s).y ? reverseStroke(s) : s);
const startAtTop = (s: Stroke) => (start(s).y > end(s).y ? reverseStroke(s) : s);
const startAtLeft = (s: Stroke) => (start(s).x > end(s).x ? reverseStroke(s) : s);

const RANK: Record<Part, number> = { left: 0, above: 1, right: 2, below: 3, ring: 4 };

/** Reorder and turn a Khmer mark's strokes the way it is taught; renumbered from 1. */
export function orderKhmerMark(strokes: readonly Stroke[], box: Box, mark: string): Stroke[] {
  // ះ is two circles beside the letter, not a final ring above it.
  const visarga = mark.endsWith("ះ");
  const tagged = strokes.map((s, i) => {
    let part = partOf(s, box);
    if (part === "ring" && visarga && bounds(s).minX >= inkOf(box).right - box.w * 0.08) part = "right";
    return { s, part, i };
  });
  tagged.sort((a, b) => RANK[a.part] - RANK[b.part] || bounds(a.s).minY - bounds(b.s).minY || a.i - b.i);
  const belowLong = /[ូួ]/.test(mark);
  return tagged.map(({ s, part }, n) => {
    let out = s;
    if (s.closed) out = fromLeftClockwise(s);
    else if (part === "left") out = startAtBottom(s);
    else if (part === "below" && belowLong) out = startAtLeft(s);
    else if (part === "above") out = bounds(s).maxX - bounds(s).minX > (bounds(s).maxY - bounds(s).minY) * 1.5 ? startAtLeft(s) : startAtTop(s);
    else out = startAtTop(s);
    return { ...out, order: n + 1, join: n === 0 ? "lift" : out.join };
  });
}
