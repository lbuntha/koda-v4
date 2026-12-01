/**
 * The Khmer Path's rules, apart from any screen: which trace item writes each
 * letter, what each child has done, and which letter is next.
 */

import type { TraceItem } from "../trace/geometry/types";
import type { StepPlan } from "../trace/progress/ladder";
import type { ItemProgress } from "../trace/progress/ladder";
import type { CollectionBundle } from "../trace/data/api";
import { PATH_LETTERS, type PathLetter } from "./letters";
import type { PathMeet } from "./content";
import { PATH_STEPS, type PathRecord, type PathStep } from "./progress";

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

/** Whether a stop has reading published, so its Read step is part of being done. */
export type NeedsRead = (stopId: string) => boolean;
const noRead: NeedsRead = () => false;

const CORE: readonly PathStep[] = ["meet", "find", "trace"];

export function stateOf(letter: PathLetter, record: PathRecord, needsRead: NeedsRead = noRead): LetterState {
  const rec = record[letter.id];
  if (!rec) return "new";
  const steps = needsRead(letter.id) ? [...CORE, "read" as const] : CORE;
  return steps.every((s) => rec[s]) ? "done" : PATH_STEPS.some((s) => rec[s]) ? "started" : "new";
}

/** A stop on the path: one letter, or the check after a group (as the book's review pages). */
export type Stop = { kind: "letter"; id: string; letter: PathLetter } | { kind: "check"; id: string; group: number; letters: PathLetter[] };

export const checkId = (group: number) => `check-${group}`;

/** Every stop in order: each group's letters, then its check. */
export function pathStops(letters: readonly PathLetter[] = PATH_LETTERS): Stop[] {
  const out: Stop[] = [];
  letters.forEach((letter, i) => {
    out.push({ kind: "letter", id: letter.id, letter });
    const next = letters[i + 1];
    if (!next || next.group !== letter.group) {
      out.push({ kind: "check", id: checkId(letter.group), group: letter.group, letters: letters.filter((l) => l.group === letter.group) });
    }
  });
  return out;
}

export const stopDone = (stop: Stop, record: PathRecord, needsRead: NeedsRead = noRead): boolean =>
  stop.kind === "letter"
    ? stateOf(stop.letter, record, needsRead) === "done"
    : Boolean(record[stop.id]?.find) && (!needsRead(stop.id) || Boolean(record[stop.id]?.read));

/** What the big button opens: the first stop in order not done. Null when all are. */
export function nextStop(record: PathRecord, letters: readonly PathLetter[] = PATH_LETTERS, needsRead: NeedsRead = noRead): Stop | null {
  return pathStops(letters).find((s) => !stopDone(s, record, needsRead)) ?? null;
}

/** The next letter to learn (check stops aside). Null when all are. */
export function nextLetter(record: PathRecord, letters: readonly PathLetter[] = PATH_LETTERS, needsRead: NeedsRead = noRead): PathLetter | null {
  return letters.find((l) => stateOf(l, record, needsRead) !== "done") ?? null;
}

/** Letters the child has at least met: the pool for wrong choices. */
export const metLetters = (record: PathRecord): Set<string> => new Set(Object.keys(record).filter((id) => record[id]?.meet));

export const doneCount = (record: PathRecord, letters: readonly PathLetter[] = PATH_LETTERS, needsRead: NeedsRead = noRead): number =>
  letters.filter((l) => stateOf(l, record, needsRead) === "done").length;

/** The trace ladder says the child can write it (and has not lost it at a check-up). */
export const canWrite = (p: ItemProgress | undefined): boolean => p?.status === "canDo" || p?.status === "learned";

/** What a child is shown: the word and hint only once a Khmer reader has checked them; authors see them anyway. */
export const showsContent = (letter: PathLetter, isAuthor: boolean): boolean => letter.checked || isAuthor;

/**
 * The letters as children see them: where the owner has published a letter's
 * meeting content (Khmer Path Studio), it replaces the built-in name, hint and
 * word, and counts as checked. Elsewhere the built-in list stands as it was.
 */
export function withPublished(letters: readonly PathLetter[], meetOf: (id: string) => PathMeet | null | undefined): PathLetter[] {
  return letters.map((l) => {
    const m = meetOf(l.id);
    if (!m) return l;
    const word = m.word ? { km: m.word.km, en: m.word.en, picture: m.word.picture ?? null, audio: m.word.audio ?? null } : undefined;
    return { ...l, name: m.name || l.name, hint: m.hint || l.hint, word, checked: true };
  });
}
