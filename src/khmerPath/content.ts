/**
 * The Khmer Path's reading content: what a child reads at each stop.
 *
 * Content, not code: it is drafted and checked in the Khmer Path Studio and
 * published by the owner, then read from the server (`/khmer-path/stops`).
 * Every item carries an `ok` mark while it is a draft; a published stop is
 * only ever made of items a Khmer reader marked OK.
 */

export interface PathWord {
  km: string;
  /** Roughly how it sounds, for English readers ("kaoh"). */
  say: string;
  en: string;
  /** An art-library picture name (`island`, drawn as `rebus-island`), or none. */
  picture?: string | null;
  /** The pieces a child puts in order to build it: ច · េ · ក. Empty: not built. */
  tiles: string[];
}

export interface PathSentence {
  km: string;
  en: string;
  question: string;
  choices: string[];
  answer: string;
  /** Pictures for the choices, by position, when the question is answered with pictures. */
  pictures?: (string | null)[];
}

/** What children get for one stop. */
export interface StopContent {
  sounds: string[];
  words: PathWord[];
  sentences: PathSentence[];
  /** Words to build at a check stop. */
  build: PathWord[];
}

/** The same, as an editor works on it: every item with its own "OK" mark. */
export interface StopDraft {
  sounds: string[];
  soundsOk: boolean;
  words: (PathWord & { ok: boolean })[];
  sentences: (PathSentence & { ok: boolean })[];
  build: (PathWord & { ok: boolean })[];
  /** For the Khmer reader: questions, doubts. Never shown to children. */
  note: string;
}

export const emptyDraft = (): StopDraft => ({ sounds: [], soundsOk: false, words: [], sentences: [], build: [], note: "" });

/** Items in a draft, and how many are marked OK (the sounds count as one item). */
export function checkedCount(d: StopDraft): { ok: number; total: number } {
  const marks = [...(d.sounds.length ? [d.soundsOk] : []), ...d.words.map((w) => w.ok), ...d.sentences.map((s) => s.ok), ...d.build.map((w) => w.ok)];
  return { ok: marks.filter(Boolean).length, total: marks.length };
}

/** "ក · ោះ" → ["ក", "ោះ"]: tiles typed with dots, spaces or commas between them. */
export const parseTiles = (text: string): string[] =>
  text
    .split(/[·,\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);

export const tilesText = (tiles: readonly string[]): string => tiles.join(" · ");
