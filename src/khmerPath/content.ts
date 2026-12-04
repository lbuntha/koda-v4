/**
 * The Khmer Path's reading content: what a child reads at each stop.
 *
 * Content, not code: it is drafted and checked in the Khmer Path Studio and
 * published by the owner, then read from the server (`/khmer-path/stops`).
 * Every item carries an `ok` mark while it is a draft; a published stop is
 * only ever made of items a Khmer reader marked OK.
 */

/** Help for a learner who reads one language: what it means, how it sounds in their script, a hint, the meaning said aloud. */
export interface HelpText {
  meaning?: string;
  sayAs?: string;
  hint?: string;
  audio?: string | null;
}

/** Help per learner language, by language code: `{ en: { meaning: "frog" } }`. */
export type Help = Record<string, HelpText>;

export interface PathWord {
  /** The word in the course's language. */
  text: string;
  help: Help;
  /** One of Koda's icons by name (`island`, drawn as `rebus-island`), a library photo (`photo-<hash>`), or none. */
  picture?: string | null;
  /** A recording of it (a library clip id). None yet: the device's voice reads it. */
  audio?: string | null;
  /** The pieces a child puts in order to build it: ច · េ · ក. Empty: not built. */
  tiles: string[];
}

export interface PathSentence {
  text: string;
  help: Help;
  question: string;
  choices: string[];
  answer: string;
  /** Pictures for the choices, by position, when the question is answered with pictures. */
  pictures?: (string | null)[];
  audio?: string | null;
}

/** Meeting a letter: a word that starts with it, and help (how it sounds, a hint) per learner language. */
export interface PathMeet {
  help: Help;
  /** The main key word: the one the unit's prize picture comes from. */
  word: PathWord | null;
  /** Other key words for the letter. Each child is shown one of all of them (`meetWordFor`), the same one every time. */
  more?: PathWord[];
}

/** What children get for one stop. */
export interface StopContent {
  /** The stop's name per language ("Book lesson 42"). */
  title?: Record<string, string>;
  /** What is learned, as written: ក, ា, កក, "sh". Empty for a check. */
  symbol?: string;
  /** Which of the course's kinds of letter it is (Khmer "1" or "2"). */
  kind?: string;
  sounds: string[];
  /** Recordings of the sounds, by sound. */
  soundAudio?: Record<string, string>;
  /** Letter stops: what a child sees when meeting the letter. */
  meet?: PathMeet | null;
  words: PathWord[];
  sentences: PathSentence[];
  /** Words to build at a check stop. */
  build: PathWord[];
}

/** The same, as an editor works on it: every item with its own "OK" mark. */
/** The steps a stop can ask for, the same for every language. */
export const STEPS = ["meet", "find", "write", "read", "spell", "sentence"] as const;
export type StepKind = (typeof STEPS)[number];

/** A stop's steps when the Studio has not chosen them: a letter's, or a unit check's. */
export const defaultSteps = (isCheck: boolean): StepKind[] => (isCheck ? ["find", "sentence", "spell"] : ["meet", "find", "write", "read", "spell"]);

export interface StopDraft {
  title?: Record<string, string>;
  symbol?: string;
  kind?: string;
  /** What the child does at this stop, in order. Empty: `defaultSteps`. */
  steps?: StepKind[];
  sounds: string[];
  soundsOk: boolean;
  soundAudio?: Record<string, string>;
  meet?: (PathMeet & { ok: boolean }) | null;
  words: (PathWord & { ok: boolean })[];
  sentences: (PathSentence & { ok: boolean })[];
  build: (PathWord & { ok: boolean })[];
  /** For the Khmer reader: questions, doubts. Never shown to children. */
  note: string;
}

export const emptyDraft = (): StopDraft => ({ sounds: [], soundsOk: false, words: [], sentences: [], build: [], note: "" });

/** Items in a draft, and how many are marked OK (the sounds count as one item). */
export function checkedCount(d: StopDraft): { ok: number; total: number } {
  const marks = [...(d.meet ? [d.meet.ok] : []), ...(d.sounds.length ? [d.soundsOk] : []), ...d.words.map((w) => w.ok), ...d.sentences.map((s) => s.ok), ...d.build.map((w) => w.ok)];
  return { ok: marks.filter(Boolean).length, total: marks.length };
}

/** "ក · ោះ" → ["ក", "ោះ"]: tiles typed with dots, spaces or commas between them. */
export const parseTiles = (text: string): string[] =>
  text
    .split(/[·,\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);

export const tilesText = (tiles: readonly string[]): string => tiles.join(" · ");

/** The id `WordPicture` draws: a library photo as it is, an icon by its art name. */
export const pictureId = (picture: string): string => (picture.startsWith("photo-") ? picture : `rebus-${picture}`);
