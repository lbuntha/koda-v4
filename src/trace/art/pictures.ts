/**
 * Drawing pictures: the one format a guided drawing is written in, by hand, by
 * a script or by any AI. Koda's own pictures (pictures.json) and the ones added
 * in Trace Studio from a file both come through here, and become ordinary
 * trace items — so collections, ages, publishing and offline use all apply.
 *
 * The format is described in docs/DRAWING_PICTURES.md.
 */

import { isAgeRange, type AgeRange } from '../../lib/ages';
import { strokePolyline } from '../geometry/bezier';
import { polylineLength } from '../geometry/polyline';
import { stackOrder } from '../geometry/layers';
import type { Point, Stroke, TraceItem, TraceNode } from '../geometry/types';
import { labelAreas } from '../paint/areas';
import { GRID, CELL } from '../paint/grid';
import { PALETTE } from '../paint/palette';
import { makePrimitive } from '../studio/primitives';
import shipped from './pictures.json';

type Pair = [number, number];
/** x, y, then the handle toward the point before, and the handle toward the next. */
type CurvePoint = [number, number, number, number, number, number];
export type PictureShape =
  | { rect: [number, number, number, number] }
  | { oval: [number, number, number, number] }
  | { points: Pair[] }
  | { curve: CurvePoint[] };
export type Words = Record<string, string>;
export interface ArtPicture {
  id: string;
  title: Words;
  ages: AgeRange;
  parts: { color: string; say: Words; shape: PictureShape }[];
}

export const LANGUAGES = ['en', 'km'] as const;
export const MAX_PARTS = 10;
/** A file is added in one go; more pictures go in another file. */
export const MAX_PICTURES = 200;

const nums = (v: unknown, n: number): v is number[] =>
  Array.isArray(v) && v.length === n && v.every((x) => typeof x === 'number' && Number.isFinite(x));

function nodesOf(shape: PictureShape): TraceNode[] | null {
  const corners = (pts: number[][]): TraceNode[] => pts.map(([x, y]) => ({ x, y, type: 'corner' }));
  if (!shape || typeof shape !== 'object') return null;
  if ('rect' in shape) {
    if (!nums(shape.rect, 4)) return null;
    const [x, y, w, h] = shape.rect;
    return corners([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  }
  if ('oval' in shape) {
    if (!nums(shape.oval, 4)) return null;
    const [x, y, rx, ry] = shape.oval;
    return makePrimitive('circle', '', 1).nodes.map((n) => ({
      type: n.type,
      x: x + ((n.x - 500) * rx) / 220,
      y: y + ((n.y - 500) * ry) / 220,
      in: { dx: (n.in!.dx * rx) / 220, dy: (n.in!.dy * ry) / 220 },
      out: { dx: (n.out!.dx * rx) / 220, dy: (n.out!.dy * ry) / 220 },
    }));
  }
  if ('points' in shape)
    return Array.isArray(shape.points) && shape.points.length >= 3 && shape.points.every((p) => nums(p, 2))
      ? corners(shape.points)
      : null;
  if ('curve' in shape)
    return Array.isArray(shape.curve) && shape.curve.length >= 2 && shape.curve.every((p) => nums(p, 6))
      ? shape.curve.map(([x, y, ix, iy, ox, oy]) => ({
          x,
          y,
          type: 'corner',
          ...(ix || iy ? { in: { dx: ix, dy: iy } } : {}),
          ...(ox || oy ? { out: { dx: ox, dy: oy } } : {}),
        }))
      : null;
  return null;
}

export const outline = (s: Pick<Stroke, 'nodes'>): Point[] => strokePolyline({ nodes: s.nodes, closed: true }, 1);

function inside(p: Point, shape: Point[]) {
  let hit = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const a = shape[i];
    const b = shape[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit;
  }
  return hit;
}

/** For each part, one point in every area of it a child can see and colour. Later parts sit in front. */
export function coloursOf(strokes: Stroke[]): Point[][] {
  const { labels, sizes } = labelAreas({ strokes });
  // The middle of an area's longest row is well clear of its lines.
  const best = sizes.map(() => ({ run: 0, x: 0, y: 0 }));
  for (let y = 0; y < GRID; y += 4) {
    let start = 0;
    for (let x = 1; x <= GRID; x++) {
      const label = labels[y * GRID + start];
      if (x < GRID && labels[y * GRID + x] === label) continue;
      if (label >= 0 && x - start > best[label].run) best[label] = { run: x - start, x: (start + x) / 2, y: y + 0.5 };
      start = x;
    }
  }
  const outlines = strokes.map(outline);
  const front = stackOrder(strokes).reverse();
  const seeds: Point[][] = strokes.map(() => []);
  best.forEach(({ run, x, y }, k) => {
    if (!run || sizes[k] < 400) return;
    const p = { x: Math.round(x * CELL), y: Math.round(y * CELL) };
    const owner = front.find((i) => inside(p, outlines[i]));
    if (owner !== undefined) seeds[owner].push(p);
  });
  return seeds;
}

/** The trace item a picture becomes. `seeds` (where to colour) take a moment to work out, so they can wait until painting. */
export function pictureItem(picture: ArtPicture, id: string, lang = 'en', withSeeds = true): TraceItem {
  const strokes = picture.parts.map(({ shape, say }, i): Stroke => {
    const nodes = nodesOf(shape) ?? [];
    return {
      id: 'part-' + i,
      order: i + 1,
      shape: 'oval' in shape ? 'loop' : 'free',
      nodes,
      closed: true,
      join: 'lift',
      width: 46,
      fill: 'paper',
      checkpoints: [],
      instruction: wordIn(say, lang),
    };
  });
  const seeds = withSeeds ? coloursOf(strokes) : strokes.map(() => []);
  return {
    id,
    rev: 1,
    kind: 'drawing',
    title: wordIn(picture.title, lang),
    grid: 'none',
    strokes,
    flow: 'guided',
    guided: { title: picture.title, say: picture.parts.map((p) => p.say), ages: picture.ages },
    sensitivity: 'relaxed',
    paint: {
      shading: 'soft',
      steps: picture.parts.map(({ color }, i) => ({ id: 'paint-' + i, color, seeds: seeds[i] })),
    },
  };
}

/** Words in the child's language, else English, else whatever there is. */
export const wordIn = (words: Words | undefined, lang: string): string =>
  words?.[lang] ?? words?.en ?? Object.values(words ?? {})[0] ?? '';

export const isGuided = (item: Pick<TraceItem, 'flow' | 'activity'>) => item.flow === 'guided' && item.activity !== 'color';

/** The same picture as a page to colour. */
export const paintItem = (item: TraceItem): TraceItem => ({ ...item, id: paintId(item.id), activity: 'color' });
export const paintId = (id: string) => 'art-color-' + id.replace(/^art-/, '');

export const PICTURES = shipped as unknown as ArtPicture[];

/** Koda's own pictures, as items. Colour points are added when one is opened to paint. */
export const shippedItems = PICTURES.map((p) => pictureItem(p, 'art-' + p.id, 'en', false));

/** `item` ready to paint: Koda's own pictures get their colour points here. */
export function readyToPaint(item: TraceItem): TraceItem {
  if (item.paint?.steps.every((s) => s.seeds.length)) return paintItem(item);
  const seeds = coloursOf(item.strokes);
  return paintItem({ ...item, paint: { ...item.paint, steps: item.paint!.steps.map((s, i) => ({ ...s, seeds: seeds[i] ?? [] })) } });
}

/** The age groups pictures are shown in. */
export const AGE_GROUPS: readonly AgeRange[] = [[4, 6], [7, 9], [10, 12]];

/** Pictures by age: the child's own group first, then the others from easy to hard. Empty groups are left out. */
export function byAge(items: readonly TraceItem[], age: number | null): { ages: AgeRange; own: boolean; items: TraceItem[] }[] {
  const middle = (r: AgeRange) => (r[0] + r[1]) / 2;
  const at = (n: number) => (n < 7 ? 0 : n < 10 ? 1 : 2);
  const own = age === null ? -1 : at(age);
  return AGE_GROUPS.map((ages, i) => ({ ages, own: i === own, items: items.filter((it) => at(middle(it.guided?.ages ?? ages)) === i) }))
    .filter((g) => g.items.length)
    .sort((a, b) => Number(b.own) - Number(a.own));
}

/* ------------------------------------------------- checking a file */

export type PictureProblem =
  | 'id' | 'sameId' | 'title' | 'ages' | 'parts' | 'color' | 'say' | 'shape' | 'outside' | 'small' | 'hidden';
export interface CheckedPicture {
  /** Its place in the file, from 1. */
  n: number;
  name: string;
  picture?: ArtPicture;
  item?: TraceItem;
  /** What is wrong, and in which part (from 1) when it is one part's fault. */
  problems: { id: PictureProblem; part?: number }[];
}

const wordsOk = (w: unknown, max: number): w is Words =>
  Boolean(w) && typeof w === 'object' && LANGUAGES.every((l) => {
    const text = (w as Words)[l];
    return typeof text === 'string' && text.trim().length > 0 && text.length <= max;
  });

const span = (line: Point[], axis: 'x' | 'y') => Math.max(...line.map((p) => p[axis])) - Math.min(...line.map((p) => p[axis]));

/** Every check a person would otherwise make by hand, for one picture. */
export function checkPicture(raw: unknown, n: number, seen: Set<string>): CheckedPicture {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<ArtPicture>;
  const problems: CheckedPicture['problems'] = [];
  const name = wordsOk(p.title, 40) ? p.title.en : typeof p.id === 'string' ? p.id : `#${n}`;
  if (typeof p.id !== 'string' || p.id.length > 48 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(p.id)) problems.push({ id: 'id' });
  else if (seen.has(p.id)) problems.push({ id: 'sameId' });
  else seen.add(p.id);
  if (!wordsOk(p.title, 40)) problems.push({ id: 'title' });
  if (!isAgeRange(p.ages)) problems.push({ id: 'ages' });
  const parts = Array.isArray(p.parts) ? p.parts : [];
  if (parts.length < 2 || parts.length > MAX_PARTS) problems.push({ id: 'parts' });
  parts.forEach((part, i) => {
    const bad = (id: PictureProblem) => problems.push({ id, part: i + 1 });
    if (!PALETTE.some((c) => c.id === part?.color)) bad('color');
    if (!wordsOk(part?.say, 120)) bad('say');
    const nodes = nodesOf(part?.shape);
    if (!nodes) return bad('shape');
    const line = outline({ nodes });
    if (line.some((q) => q.x < 20 || q.x > 980 || q.y < 20 || q.y > 980)) bad('outside');
    // Smaller than this, a finger cannot follow it.
    if (polylineLength(line) < 190 || Math.min(span(line, 'x'), span(line, 'y')) < 60) bad('small');
  });
  if (problems.length) return { n, name, problems };
  const picture = p as ArtPicture;
  const item = pictureItem(picture, 'pic-' + picture.id);
  item.paint!.steps.forEach((s, i) => !s.seeds.length && problems.push({ id: 'hidden', part: i + 1 }));
  return { n, name, picture, item: problems.length ? undefined : item, problems };
}

/** Read a file's text: a list of pictures, or `{ "pictures": [...] }`. Null when it is not one. */
export function readPictures(text: string): unknown[] | null {
  try {
    const raw = JSON.parse(text);
    const list = Array.isArray(raw) ? raw : raw?.pictures;
    return Array.isArray(list) && list.length ? list : null;
  } catch {
    return null;
  }
}

