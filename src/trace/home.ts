/**
 * What the learner's Trace home is made of, as plain data: when an item counts
 * as finished, each item once, and how far a child is with a collection. Kept
 * out of the page so it can be tested without a screen.
 */

import type { TraceItem } from "./geometry/types";
import { colorsAfter } from "./geometry/types";
import type { ItemProgress } from "./progress/ladder";

export const isDone = (p: ItemProgress): boolean => p.status === "canDo" || p.status === "learned";

/** Drawn, but its colour step is still to do: the item opens on colouring, and is not finished yet. */
export const needsColoring = (item: Pick<TraceItem, "activity" | "colorAfter" | "paint">, p: ItemProgress): boolean => colorsAfter(item) && isDone(p) && !p.coloredAt;

/** Done with everything the publisher asked: traced (or coloured), and coloured too when there is a colour step. */
export const isFinished = (item: Pick<TraceItem, "activity" | "colorAfter" | "paint">, p: ItemProgress): boolean => isDone(p) && !needsColoring(item, p);

/**
 * One entry per item, the first one kept. Published entries come first, so an
 * author's draft of a published item, or an item in two collections, is shown
 * once and plays from its collection.
 */
export function uniqueById<T extends { item: { id: string } }>(entries: readonly T[]): T[] {
  const seen = new Set<string>();
  return entries.filter((e) => (seen.has(e.item.id) ? false : (seen.add(e.item.id), true)));
}

export interface ShelfCollection {
  id: string;
  itemIds: readonly string[];
}

export interface CollectionState {
  done: number;
  total: number;
  started: boolean;
  /** When an item of it was last practised; 0 if never. */
  lastAt: number;
}

export function stateOf(c: ShelfCollection, progress: (id: string) => ItemProgress): CollectionState {
  const ps = c.itemIds.map(progress);
  return {
    done: ps.filter(isDone).length,
    total: ps.length,
    started: ps.some((p) => p.step !== "watch" || isDone(p)),
    lastAt: Math.max(0, ...ps.map((p) => (p.step !== "watch" || isDone(p) ? p.updatedAt : 0))),
  };
}
