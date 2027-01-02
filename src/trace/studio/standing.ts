/**
 * Where a letter or picture stands, and what its set needs next.
 *
 * One answer each, so the first page, the set and the editor all say the same:
 * an item has no strokes, waits for someone to look, needs fixing, or is ready;
 * a set has one next step until every child can practise it.
 */

import type { StudioCollection } from "../data/api";
import { hasArt, modeOf, type TraceItem } from "../geometry/types";
import { needsAutoTest, needsLook, verdict } from "./autoTest";
import type { TraceDraft } from "./drafts";
import type { Issues } from "./issues";

/** Its name to show. A Khmer foot alone (្ក) draws as a speck, so it is said in words: ជើង ក. */
export const nameOf = (item: Pick<TraceItem, "title">) => {
  const title = item.title.trim();
  return title.startsWith("\u17d2") ? `ជើង ${title.slice(1)}` : title;
};

export type Standing = "draw" | "look" | "fix" | "ready";
export const STANDINGS: readonly Standing[] = ["draw", "look", "fix", "ready"];

/** Null while a picture's check is still being worked out. */
export function standingOf(draft: TraceDraft, issues: Issues | null): Standing | null {
  if (!hasArt(draft.item)) return "draw";
  if (verdict(draft) === "wrong") return "fix";
  if (!issues) return null;
  if (issues.count === 0) return "ready";
  return issues.onlyLook ? "look" : "fix";
}

/** Letters a person is asked about: the Studio writes them itself, so it cannot tell if the order is the taught one. */
export const isLookedAt = (draft: TraceDraft) => needsLook(draft) || needsAutoTest(draft);

export type SetKind = "writing" | "drawing" | "colour";
/** What children do with a set. One letter in it makes it a writing set. */
export function setKind(items: readonly Pick<TraceItem, "activity" | "kind">[]): SetKind {
  if (items[0]?.activity === "color") return "colour";
  return items.length > 0 && items.every((i) => modeOf(i.kind) === "drawing") ? "drawing" : "writing";
}

export type NextStep =
  | { do: "add" | "ages" | "publish" | "checking" }
  | { do: "draw" | "look" | "fix"; count: number };

/** Saved since it was published, the set itself or anything in it: children still have the older one. */
export const isChanged = (c: StudioCollection, drafts: readonly TraceDraft[]) =>
  c.publishedRev !== null && (c.changed || (c.publishedAt !== null && drafts.some((d) => d.updatedAt > Date.parse(c.publishedAt!))));

/** The one thing to do next, or null when nothing waits for this author. */
export function nextStep(c: StudioCollection, drafts: readonly TraceDraft[], standing: (d: TraceDraft) => Standing | null): NextStep | null {
  if (c.reviewState === "pending" && !c.changed) return null;
  if (c.publishedRev !== null && !isChanged(c, drafts)) return null;
  if (c.itemIds.length === 0) return { do: "add" };
  const counts: Record<Standing, number> = { draw: 0, look: 0, fix: 0, ready: 0 };
  let unknown = c.itemIds.length - drafts.length;
  for (const d of drafts) {
    const s = standing(d);
    if (s) counts[s]++;
    else unknown++;
  }
  for (const s of ["draw", "look", "fix"] as const) if (counts[s]) return { do: s, count: counts[s] };
  if (unknown > 0) return { do: "checking" };
  return c.ages ? { do: "publish" } : { do: "ages" };
}
