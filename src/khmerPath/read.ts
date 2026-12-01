/**
 * "Read": the questions for a stop's reading, from its published content.
 *
 * At a letter: tap the sounds to hear them, read each word (choosing its
 * picture when it has one), then build one or two words from tiles. At a check:
 * read each sentence and answer its question, then build the group's words.
 * Only what can be got wrong is scored; hearing sounds and reading along are not.
 */

import type { PathSentence, PathWord } from "./content";
import type { PublishedStop } from "./readContent";

export type ReadStep =
  | { kind: "sounds"; sounds: string[]; audio: Record<string, string> }
  | { kind: "picture"; word: PathWord; choices: string[] }
  | { kind: "listen"; word: PathWord }
  | { kind: "sentence"; sentence: PathSentence }
  | { kind: "build"; word: PathWord; tiles: string[] };

/** Scored steps: the ones with a right answer. */
export const isScored = (s: ReadStep): boolean => s.kind === "picture" || s.kind === "build" || (s.kind === "sentence" && s.sentence.choices.length >= 2 && Boolean(s.sentence.answer));

/** Pictures every child knows, for wrong choices when a stop has few of its own. */
const FALLBACK_PICTURES = ["cat", "sun", "car", "tree", "fish", "house", "ball", "apple", "book", "star", "flower", "cup"];

function shuffle<T>(list: readonly T[], seed: number): T[] {
  const out = [...list];
  let s = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const seedOf = (text: string) => [...text].reduce((h, c) => (h * 31 + (c.codePointAt(0) ?? 0)) & 0x7fffffff, 11);

/** Tiles in an order that is not already the answer (a word of one tile cannot be built). */
export function mixedTiles(tiles: readonly string[], seed: number): string[] {
  if (tiles.length < 2) return [...tiles];
  for (let k = 0; k < 6; k++) {
    const out = shuffle(tiles, seed + k);
    if (out.join("|") !== tiles.join("|")) return out;
  }
  return [...tiles].reverse();
}

/** The picture and two wrong ones: other pictures on the path first, then everyday ones. */
export function pictureChoices(answer: string, others: readonly string[], seed: number): string[] {
  const pool = [...new Set([...shuffle(others, seed), ...shuffle(FALLBACK_PICTURES, seed + 1)])].filter((p) => p !== answer);
  return shuffle([answer, ...pool.slice(0, 2)], seed + 2);
}

/** Words a child builds: those of more than one tile. At a letter, two at most. */
const buildable = (words: readonly PathWord[], max: number) => words.filter((w) => w.tiles.length >= 2).slice(0, max);

export function readSteps(stop: PublishedStop, all: Readonly<Record<string, PublishedStop>>): ReadStep[] {
  const seed = seedOf(stop.id);
  const pictures = Object.values(all).flatMap((s) => [...s.words, ...s.build].map((w) => w.picture).filter((p): p is string => Boolean(p)));
  const steps: ReadStep[] = [];
  if (stop.sounds.length) steps.push({ kind: "sounds", sounds: stop.sounds, audio: stop.soundAudio ?? {} });
  stop.words.forEach((word, i) => {
    steps.push(word.picture ? { kind: "picture", word, choices: pictureChoices(word.picture, pictures, seed + i * 13) } : { kind: "listen", word });
  });
  for (const sentence of stop.sentences) steps.push({ kind: "sentence", sentence });
  const toBuild = stop.build.length ? buildable(stop.build, 8) : buildable(stop.words, 2);
  toBuild.forEach((word, i) => steps.push({ kind: "build", word, tiles: mixedTiles(word.tiles, seed + 100 + i) }));
  return steps;
}
