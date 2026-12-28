import type { AgeBand, Point, TraceItem, TraceNode } from '../geometry/types';
import { outline } from './pictures';

export function artBand(age: number | null): AgeBand {
  return age === null ? 'B' : age <= 6 ? 'A' : age <= 9 ? 'B' : 'C';
}

/** What is open: a guided picture, or a page of the child's own. */
export type Activity = TraceItem | 'free' | 'mix';
export const stages = ['watch', 'follow', 'practice', 'create', 'celebrate'] as const;
export type Stage = (typeof stages)[number];

export const pathOf = (pts: Point[]) => 'M' + pts.map((p) => p.x + ' ' + p.y).join('L');

/**
 * Points every 12 units along a line. Equal intervals keep a long straight edge
 * as important as a curved one — and a line drawn slowly, which arrives as many
 * tiny steps, the same as one drawn fast.
 */
export function samples(line: Point[]): Point[] {
  if (line.length < 2) return [];
  const out = [line[0]];
  let left = 12;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1];
    const b = line[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    let at = left;
    for (; at <= d; at += 12) out.push({ x: a.x + ((b.x - a.x) * at) / d, y: a.y + ((b.y - a.y) * at) / d });
    left = at - d;
  }
  return out;
}

/** How far a line may stray from the shape, and how much of it must keep to it, by age. */
const TOLERANCE: Record<AgeBand, number> = { A: 54, B: 40, C: 30 };
const ON_PATH: Record<AgeBand, number> = { A: 0.7, B: 0.78, C: 0.82 };
/** The widest opening that still counts as closed: a finger rarely lands exactly where it began. */
const OPENING: Record<AgeBand, number> = { A: 90, B: 75, C: 65 };
/** How near a line must come to each corner. */
const CORNER: Record<AgeBand, number> = { A: 52, B: 40, C: 32 };

/**
 * The longest stretch of the shape nobody has drawn yet. The lines are followed
 * along the shape, so a shaky line still counts as drawn and an open side does not.
 */
export function undrawn(target: Point[], strokes: Point[][]): Point[] {
  const model = samples(target);
  const n = model.length;
  const done = new Array<boolean>(n).fill(false);
  for (const stroke of strokes) {
    let before = -1;
    for (const p of samples(stroke)) {
      let at = 0;
      let best = Infinity;
      model.forEach((q, i) => {
        const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
        if (d < best) [best, at] = [d, i];
      });
      done[at] = true;
      // Fill in between two neighbouring points of one line, the short way round; a jump across the shape is not a line along it.
      const step = before < 0 ? 0 : ((at - before + n + n / 2) % n) - n / 2;
      if (Math.abs(step) <= 6) for (let k = 0; k !== Math.trunc(step); k += Math.sign(step)) done[(before + k + n) % n] = true;
      before = at;
    }
  }
  const from = done.indexOf(true);
  if (from < 0) return model;
  let longest: Point[] = [];
  let run: Point[] = [];
  for (let k = 1; k <= n; k++) {
    const i = (from + k) % n;
    if (done[i]) {
      if (run.length > longest.length) longest = run;
      run = [];
    } else run.push(model[i]);
  }
  return longest;
}

/** Where the shape turns sharply: what makes a rectangle a rectangle and not an oval. */
function corners(target: Point[]): Point[] {
  const pts = target.filter((p, i) => !i || Math.hypot(p.x - target[i - 1].x, p.y - target[i - 1].y) > 0.5);
  if (pts.length > 2 && Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.5) pts.pop();
  return pts.filter((p, i) => {
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const turn = Math.abs(Math.atan2(b.y - p.y, b.x - p.x) - Math.atan2(p.y - a.y, p.x - a.x));
    return Math.min(turn, 2 * Math.PI - turn) > 0.6;
  });
}

function missesCorner(target: Point[], strokes: Point[][], band: AgeBand): boolean {
  const ink = strokes.flatMap(samples);
  const xs = target.map((p) => p.x);
  const ys = target.map((p) => p.y);
  const narrow = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  // On a shape a finger wide, a round corner and a sharp one cannot be told apart.
  if (narrow <= 130) return false;
  const reach = Math.min(CORNER[band], narrow * 0.18);
  return corners(target).some((c) => !ink.some((q) => Math.hypot(q.x - c.x, q.y - c.y) <= reach));
}

/** The share of the lines that keeps to the shape. */
function onPath(target: Point[], strokes: Point[][], tolerance: number) {
  const model = samples(target);
  const ink = strokes.flatMap(samples);
  return ink.length ? ink.filter((p) => model.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= tolerance)).length / ink.length : 0;
}

/** 0 when the shape is not finished or not right; else how well it is drawn, 1–100. */
export function matchScore(target: Point[], strokes: Point[][], band: AgeBand) {
  const model = samples(target);
  const inked = strokes.reduce((n, s) => n + lengthOf(s), 0);
  const whole = lengthOf(target);
  if (inked < whole * 0.75 || inked > whole * 3) return 0;
  const opening = Math.min(OPENING[band], whole * 0.15);
  if (undrawn(target, strokes).length * 12 > opening) return 0;
  const ink = strokes.flatMap(samples);
  if (missesCorner(target, strokes, band)) return 0;
  const tolerance = TOLERANCE[band];
  const coverage = model.filter((p) => ink.some((q) => Math.hypot(p.x - q.x, p.y - q.y) <= tolerance)).length / model.length;
  const precision = onPath(target, strokes, tolerance);
  return coverage >= 0.85 && precision >= ON_PATH[band] ? Math.round(50 * (coverage + precision)) : 0;
}

const lengthOf = (pts: Point[]) => pts.slice(1).reduce((n, p, i) => n + Math.hypot(p.x - pts[i].x, p.y - pts[i].y), 0);

/** Slide and resize a copy onto the model, when it is near enough in place and size to be that shape. */
function fitted(target: Point[], strokes: Point[][]): Point[][] | null {
  const box = (pts: Point[]) => {
    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  };
  const a = box(target);
  const b = box(strokes.flat());
  if (!b.w || !b.h) return null;
  const sx = a.w / b.w;
  const sy = a.h / b.h;
  const shift = Math.hypot(a.x + a.w / 2 - b.x - b.w / 2, a.y + a.h / 2 - b.y - b.h / 2);
  if (Math.min(sx, sy) < 0.6 || Math.max(sx, sy) > 1.7 || shift > 200) return null;
  return strokes.map((s) => s.map((p) => ({ x: a.x + (p.x - b.x) * sx, y: a.y + (p.y - b.y) * sy })));
}

/** What the last line did: finished the shape, drew part of it, or went astray. `gap`: the side still to draw, once most of it is there. `all`: the whole shape is drawn, but it is not this shape. */
export type Judged = { kind: 'done'; score: number } | { kind: 'part'; gap?: Point[] } | { kind: 'miss'; all?: boolean } | { kind: 'tap' };

/**
 * Judge a shape after each line. Many children draw a rectangle side by side,
 * so a line that keeps to the path is progress, never a mistake — and a shape
 * left open is never finished.
 * `copying`: drawn by eye, so the shape counts and not its exact place.
 */
export function judge(target: Point[], strokes: Point[][], band: AgeBand, copying = false): Judged {
  const last = strokes[strokes.length - 1];
  if (!last || lengthOf(last) < 30) return { kind: 'tap' };
  // As drawn, and (when copying) slid onto the model.
  const tries = [strokes, ...(strokes.length > 1 ? [[last]] : [])].flatMap((ink) => {
    const moved = copying ? fitted(target, ink) : null;
    return moved ? [ink, moved] : [ink];
  });
  const score = Math.max(...tries.map((ink) => matchScore(target, ink, band)));
  if (score) return { kind: 'done', score };
  const inked = strokes.reduce((n, s) => n + lengthOf(s), 0);
  const whole = lengthOf(target);
  // One line that comes back to where it began is a finished shape, and not this one: nothing is left to add to it.
  const round = Math.hypot(last[0].x - last[last.length - 1].x, last[0].y - last[last.length - 1].y) <= OPENING[band];
  if (round && lengthOf(last) > whole * 0.7 && missesCorner(target, [last], band)) return { kind: 'miss', all: true };
  const gap = inked > whole * 0.6 ? undrawn(target, strokes) : undefined;
  const part: Judged = { kind: 'part', gap: gap && gap.length > 2 ? gap : undefined };
  const tolerance = TOLERANCE[band] + 10;
  if (copying) {
    if (inked < whole * 0.7) return { kind: 'part' };
    const moved = fitted(target, strokes);
    const right = Math.max(onPath(target, strokes, tolerance), moved ? onPath(target, moved, tolerance) : 0) >= ON_PATH[band];
    return right && part.gap && inked < whole * 2 ? part : { kind: 'miss', all: true };
  }
  if (inked > whole * 0.9 && !part.gap) return { kind: 'miss', all: true };
  return onPath(target, [last], tolerance) >= 0.65 && inked < whole * 2.5 ? part : { kind: 'miss' };
}

/** Join the small openings left in a finished shape, so its outline meets like a drawn one. */
export function closed(strokes: Point[][]): Point[][] {
  const ends = strokes.flatMap((s, i) => [{ i, p: s[0] }, { i, p: s[s.length - 1] }]);
  const joins: Point[][] = [];
  while (ends.length > 1) {
    const { i, p } = ends.pop()!;
    // One line closes on itself; several lines join their neighbours.
    const near = ends
      .map((e, k) => ({ e, k, d: Math.hypot(e.p.x - p.x, e.p.y - p.y) }))
      .filter(({ e }) => strokes.length === 1 || e.i !== i)
      .sort((a, b) => a.d - b.d)[0];
    if (!near) continue;
    ends.splice(near.k, 1);
    if (near.d > 1 && near.d <= 130) joins.push([p, near.e.p]);
  }
  return joins;
}

/** The dots to join: the shape's own corners, or dots spread along a curve. */
export function guideDots(nodes: TraceNode[]): Point[] {
  if (nodes.length > 2) return nodes;
  const line = samples(outline({ nodes }));
  return Array.from({ length: 8 }, (_, i) => line[Math.floor((i * line.length) / 8)]);
}

/**
 * The shape as this child drew it, to colour in: the model's outline, each
 * point moved to the nearest place on their own lines. Works for one line or
 * many, drawn in any direction.
 */
export function drawnShape(target: Point[], strokes: Point[][]): Point[] {
  const cut = strokes.map(samples).filter((s) => s.length);
  const ink = cut.flat();
  // A copy may sit a little away from the model: match them up before looking for the nearest point.
  const moved = (ink.length && fitted(target, cut)) || cut;
  if (!ink.length) return target;
  const near = moved.flat();
  return samples(target).map((p) => {
    let best = 0;
    let gap = Infinity;
    near.forEach((q, i) => {
      const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2;
      if (d < gap) {
        gap = d;
        best = i;
      }
    });
    return ink[best];
  });
}

/** The few spoken lines any picture can use when its own words are not recorded. */
export const shapeSay = (nodes: TraceNode[]): 'sayRound' | 'sayThree' | 'sayFour' | 'sayShape' =>
  nodes.some((n) => n.in || n.out)
    ? nodes.length === 4 && nodes.every((n) => n.in && n.out) ? 'sayRound' : 'sayShape'
    : nodes.length === 3 ? 'sayThree' : nodes.length === 4 ? 'sayFour' : 'sayShape';

/** Ideas for a blank page: `artFlow.idea1` … */
export const IDEAS = 8;

export const primaries = ['red', 'yellow', 'blue'] as const;
export type Primary = (typeof primaries)[number];
export function mix(a: Primary, b: Primary) {
  if (a === b) return a;
  if (a !== 'blue' && b !== 'blue') return 'orange';
  return a === 'yellow' || b === 'yellow' ? 'green' : 'purple';
}
