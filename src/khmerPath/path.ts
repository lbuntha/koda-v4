/**
 * The Khmer Path's rules, apart from any screen: which trace item writes each
 * letter, what each child has done, and which letter is next.
 */

import type { TraceItem } from "../trace/geometry/types";
import type { StepPlan } from "../trace/progress/ladder";
import type { ItemProgress } from "../trace/progress/ladder";
import type { CollectionBundle } from "../trace/data/api";
import { bareSymbol, PATH_LETTERS, type PathLetter } from "./letters";
import type { PathMeet, StopContent } from "./content";
import { helpOf } from "./items";
import { PATH_STEPS, type PathRecord, type PathStep } from "./progress";

export interface TraceEntry {
  item: TraceItem;
  plan: StepPlan;
  source: { collectionId: string; rev: number };
}

/** The letter an item writes: its title up to the first space ("ក — កង្កែប" → "ក", "◌ា" → "ា"). */
const letterOf = (item: TraceItem): string => bareSymbol((item.title ?? "").trim().split(/\s/)[0] ?? "");

/**
 * The published trace item for each letter, found by what it writes rather than
 * by id, so the path follows whichever Khmer letter set the owner publishes.
 * A Khmer collection that has more of the letters wins; within one, the first.
 */
export function traceItemsFor(bundles: readonly CollectionBundle[], letters: readonly PathLetter[] = PATH_LETTERS, language = "km"): Map<string, TraceEntry> {
  const wanted = new Set(letters.map((l) => l.letter));
  const khmer = bundles
    .filter((b) => b.language === language)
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

/** What each of the Studio's steps is on the path: spelling and sentences are part of Read. */
const AS_PATH_STEP: Record<string, PathStep> = { meet: "meet", find: "find", write: "trace", read: "read", spell: "read", sentence: "read" };

/**
 * The path steps a stop asks for, in order. None chosen: a letter's four
 * (meet, find, write, read), a check's two (find, read).
 */
export function flowOf(steps: readonly string[] | undefined, isCheck: boolean): PathStep[] {
  const chosen = [...new Set((steps ?? []).map((s) => AS_PATH_STEP[s]).filter(Boolean))];
  if (chosen.length) return PATH_STEPS.filter((s) => chosen.includes(s));
  return isCheck ? ["find", "read"] : [...PATH_STEPS];
}

/**
 * What makes a stop learned. A letter: meeting, finding and writing it; its
 * reading is offered next, so a tick never goes away when reading is published
 * later. A stop without find or write (a finals lesson, a story): its reading.
 */
export function coreOf(flow: readonly PathStep[]): PathStep[] {
  const practised = flow.includes("find") || flow.includes("trace");
  return practised ? flow.filter((s) => s !== "read") : [...flow];
}

/** Done: its core steps, and its reading too when it has reading published. */
function doneWith(flow: readonly PathStep[], rec: Partial<Record<PathStep, unknown>> | undefined, readWaiting: boolean): boolean {
  if (!rec) return false;
  const steps = readWaiting && flow.includes("read") ? [...new Set([...coreOf(flow), "read" as const])] : coreOf(flow);
  return steps.every((s) => rec[s]);
}

export function stateOf(letter: PathLetter, record: PathRecord, needsRead: NeedsRead = noRead): LetterState {
  const rec = record[letter.id];
  if (!rec) return "new";
  return doneWith(flowOf(letter.steps, false), rec, needsRead(letter.id)) ? "done" : PATH_STEPS.some((s) => rec[s]) ? "started" : "new";
}

/** A stop on the path: one letter, or the check after a group (as the book's review pages). */
export type Stop =
  | { kind: "letter"; id: string; letter: PathLetter }
  | { kind: "check"; id: string; group: number; letters: PathLetter[]; steps?: readonly string[] };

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

/** A unit as the path needs it: its order and its stops (`PathUnit` from the course index). */
export interface UnitStops {
  id: string;
  order: number;
  stops: readonly string[];
  /** Symbols of the unit's published non-letter stops, from the course index. */
  symbols?: Readonly<Record<string, string>>;
}

/**
 * A stop that is not one of the built-in letters (a vowel, a sign, a word
 * family), from its published meeting: its symbol, name, hint and word. None
 * until the stop is published with a symbol; it is learned like a letter.
 */
export function stopLetter(id: string, unit: UnitStops, c: Published | null | undefined, help: string | null = "en"): PathLetter | null {
  const symbol = bareSymbol(c?.symbol ?? "");
  if (!c || !symbol || id.startsWith("check-")) return null;
  const h = help ? helpOf(c.meet, help) : null;
  return {
    id,
    letter: symbol,
    series: 0,
    ...(c.kind ? { kind: c.kind } : {}),
    group: unit.order,
    name: h?.sayAs ?? "",
    hint: h?.hint ?? "",
    word: letterWord(c.meet, help),
    checked: true,
  };
}

/** What the path needs of a stop's published content to draw it: its symbol, its kind and its meeting. */
export type Published = Pick<StopContent, "symbol" | "meet"> & Partial<Pick<StopContent, "kind">>;

/** A meeting's word as the path's letters carry it, with its meaning in the learner's help language (none: no meaning). */
function letterWord(meet: PathMeet | null | undefined, help: string | null): PathLetter["word"] {
  const w = meet?.word;
  if (!w?.text) return undefined;
  const h = help ? helpOf(w, help) : null;
  const meaningAudio = help ? (w.help?.[help]?.audio ?? null) : null;
  return { km: w.text, en: h?.meaning ?? "", picture: w.picture ?? null, audio: w.audio ?? null, meaningAudio };
}

/**
 * Every stop in order, from the course's units (the Studio's), each unit's
 * letters then its check. Before the first download, the built-in groups.
 * A stop that is not a built-in letter shows once its published meeting has
 * a symbol (`stopLetter`); until then it is left out.
 */
export function stopsFromUnits(
  units: readonly UnitStops[] | null,
  letters: readonly PathLetter[] = PATH_LETTERS,
  contentOf: (id: string) => Published | null | undefined = () => null,
  stepsOf: (id: string) => readonly string[] | undefined = () => undefined,
  help: string | null = "en",
): Stop[] {
  if (!units?.length) return pathStops(letters);
  const builtIn = new Map(letters.map((l) => [l.id, l]));
  const out: Stop[] = [];
  for (const u of units) {
    const byId = new Map(u.stops.flatMap((id) => {
      // Its meeting once the unit's content is on the phone; before that, its symbol from the index.
      const symbol = u.symbols?.[id];
      const l = builtIn.get(id) ?? stopLetter(id, u, contentOf(id) ?? (symbol ? { symbol, meet: null } : null), help);
      const steps = stepsOf(id);
      const placed = l && l.group !== u.order ? { ...l, group: u.order } : l;
      return placed ? [[id, steps?.length ? { ...placed, steps } : placed] as const] : [];
    }));
    // A unit with only a check (the whole consonant chart) reviews every letter before it.
    const own = u.stops.every((id) => id.startsWith("check-")) ? lettersOf(out) : [...byId.values()];
    for (const id of u.stops) {
      const letter = byId.get(id);
      if (letter) out.push({ kind: "letter", id, letter });
      else if (id.startsWith("check-") && own.length) {
        const steps = stepsOf(id);
        out.push({ kind: "check", id, group: u.order, letters: own, ...(steps?.length ? { steps } : {}) });
      }
    }
  }
  return out;
}

/** Every letter (and vowel …) on these stops, in order. */
export const lettersOf = (stops: readonly Stop[]): PathLetter[] => stops.flatMap((s) => (s.kind === "letter" ? [s.letter] : []));

/** The index of the unit the child is working in: the first with a stop not yet done. */
export function unitReached(units: readonly UnitStops[], record: PathRecord): number {
  // Without the stops' steps here: a stop counts as passed once found (and written), or read.
  const core = (id: string) => {
    const r = record[id];
    return Boolean(r?.read) || (id.startsWith("check-") ? Boolean(r?.find) : Boolean(r?.meet && r?.find && r?.trace));
  };
  const i = units.findIndex((u) => u.stops.some((id) => !core(id)));
  return i < 0 ? Math.max(0, units.length - 1) : i;
}

/** The stop's steps (the Studio's choice, else the defaults). */
export const flowOfStop = (stop: Stop): PathStep[] => (stop.kind === "letter" ? flowOf(stop.letter.steps, false) : flowOf(stop.steps, true));

export const stopDone = (stop: Stop, record: PathRecord, needsRead: NeedsRead = noRead): boolean =>
  stop.kind === "letter"
    ? stateOf(stop.letter, record, needsRead) === "done"
    : doneWith(flowOf(stop.steps, true), record[stop.id], needsRead(stop.id));

/** What the big button opens: the first stop in order not done. Null when all are. */
export function nextStop(record: PathRecord, letters: readonly PathLetter[] = PATH_LETTERS, needsRead: NeedsRead = noRead): Stop | null {
  return pathStops(letters).find((s) => !stopDone(s, record, needsRead)) ?? null;
}

/** The first of these stops not done: what the big button opens. Null when all are. */
export const firstNotDone = (stops: readonly Stop[], record: PathRecord, needsRead: NeedsRead = noRead): Stop | null =>
  stops.find((s) => !stopDone(s, record, needsRead)) ?? null;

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
export function withPublished(letters: readonly PathLetter[], contentOf: (id: string) => Published | null | undefined, help: string | null = "en"): PathLetter[] {
  return letters.map((l) => {
    const m = contentOf(l.id)?.meet;
    // The built-in letters' names, hints and meanings are English: kept only for a learner reading English help.
    const own = help === "en" ? l : { ...l, name: "", hint: "", word: l.word ? { ...l.word, en: "" } : undefined };
    if (!m) return own;
    const h = help ? helpOf(m, help) : null;
    return { ...own, name: h?.sayAs || own.name, hint: h?.hint || own.hint, word: letterWord(m, help), checked: true };
  });
}
