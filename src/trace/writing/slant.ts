/**
 * Khmer letters in the leaning style (អក្សរជ្រៀង): the upright letters
 * (អក្សរឈរ) with their tops moved right. The strokes, their order and what is
 * said about them stay the same, so the style is made from a set and never
 * drawn twice — fixing the upright letter fixes this one.
 *
 * The round style (អក្សរមូល) has shapes of its own and needs its own set.
 */

import type { CollectionBundle } from "../data/api";
import type { Point, TraceItem } from "../geometry/types";

/** About 12°, as school copy-books lean. */
export const SLANT = 0.21;
/** Everything leans about the middle of the paper, so a letter stays centred. */
const PIVOT = 500;

export const lean = <T extends Point>(p: T, by: number): T => ({ ...p, x: p.x - by * (p.y - PIVOT) });

const leanItem = (item: TraceItem): TraceItem => ({
  ...item,
  id: slantId(item.id),
  slant: SLANT,
  // The upright print behind the strokes would no longer match them.
  guide: undefined,
  strokes: item.strokes.map((s) => ({
    ...s,
    nodes: s.nodes.map((n) => ({
      ...lean(n, SLANT),
      ...(n.in && { in: { dx: n.in.dx - SLANT * n.in.dy, dy: n.in.dy } }),
      ...(n.out && { out: { dx: n.out.dx - SLANT * n.out.dy, dy: n.out.dy } }),
    })),
  })),
});

export const slantId = (id: string) => `${id}~slant`;

/** Whole Khmer letters and numbers have the style; a mark around another letter, a word and a picture do not. */
const leans = (item: TraceItem) => item.script === "khmer" && (item.kind === "letter" || item.kind === "numeral") && !item.carrier && !item.colorAfter;

const made = new WeakMap<CollectionBundle["items"], CollectionBundle | null>();

/** The set in the leaning style, or null when it has none. Made once for each set. */
export function slantedSet(set: CollectionBundle): CollectionBundle | null {
  let out = made.get(set.items);
  if (out === undefined) {
    out = set.items.length && set.items.every((e) => leans(e.item)) ? { ...set, id: slantId(set.id), items: set.items.map((e) => ({ ...e, item: leanItem(e.item) })) } : null;
    made.set(set.items, out);
  }
  return out;
}
