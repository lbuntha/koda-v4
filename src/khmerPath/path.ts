/**
 * The Khmer Path's rules, apart from any screen: which trace item writes each
 * letter, what each child has done, and which letter is next.
 */

import type { TraceItem } from "../trace/geometry/types";
import type { StepPlan } from "../trace/progress/ladder";
import type { ItemProgress } from "../trace/progress/ladder";
import type { CollectionBundle } from "../trace/data/api";
import { PATH_LETTERS, type PathLetter } from "./letters";
import { PATH_STEPS, type PathRecord } from "./progress";

export interface TraceEntry {
  item: TraceItem;
  plan: StepPlan;
  source: { collectionId: string; rev: number };
}

/** The letter an item writes: its title up to the first space ("ក — កង្កែប" → "ក"). */
const letterOf = (item: TraceItem): string => (item.title ?? "").trim().split(/\s/)[0] ?? "";

/**
 * The published trace item for each letter, found by what it writes rather than
 * by id, so the path follows whichever Khmer letter set the owner publishes.
 * A Khmer collection that has more of the letters wins; within one, the first.
 */
export function traceItemsFor(bundles: readonly CollectionBundle[]): Map<string, TraceEntry> {
  const wanted = new Set(PATH_LETTERS.map((l) => l.letter));
  const khmer = bundles
    .filter((b) => b.language === "km")
    .map((b) => ({ b, n: b.items.filter((e) => e.item.kind === "letter" && wanted.has(letterOf(e.item))).length }))
    .filter((x) => x.n > 0)
    .sort((x, y) => y.n - x.n);
  const out = new Map<string, TraceEntry>();
  for (const { b } of khmer) {
    for (const e of b.items) {
      const letter = letterOf(e.item);
      if (e.item.kind === "letter" && wanted.has(letter) && !out.has(letter)) {
        out.set(letter, { item: e.item, plan: e.plan, source: { collectionId: b.id, rev: b.rev } });
      }
    }
  }
  return out;
}

export type LetterState = "done" | "started" | "new";

export function stateOf(letter: PathLetter, record: PathRecord): LetterState {
  const rec = record[letter.id];
  if (!rec) return "new";
  return PATH_STEPS.every((s) => rec[s]) ? "done" : PATH_STEPS.some((s) => rec[s]) ? "started" : "new";
}

/** The letter the big button opens: the first in book order not done. Null when all are. */
export function nextLetter(record: PathRecord, letters: readonly PathLetter[] = PATH_LETTERS): PathLetter | null {
  return letters.find((l) => stateOf(l, record) !== "done") ?? null;
}

export const doneCount = (record: PathRecord, letters: readonly PathLetter[] = PATH_LETTERS): number =>
  letters.filter((l) => stateOf(l, record) === "done").length;

/** The trace ladder says the child can write it (and has not lost it at a check-up). */
export const canWrite = (p: ItemProgress | undefined): boolean => p?.status === "canDo" || p?.status === "learned";

/** What a child is shown: the word and hint only once a Khmer reader has checked them; authors see them anyway. */
export const showsContent = (letter: PathLetter, isAuthor: boolean): boolean => letter.checked || isAuthor;
