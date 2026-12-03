/**
 * "Hear and find": the questions for one letter, or for a group's check stop.
 *
 * Three kinds, so the round works on every phone:
 * - hear: Koda says a letter's name, the child taps it — only when this device
 *   can say it (a recording, or a Khmer voice);
 * - picture: a word's picture, the child taps the letter it starts with — only
 *   for a word a Khmer reader has checked (or an author testing);
 * - same: a letter shown, the child taps the same one among look-alikes — needs
 *   nothing, so a round is never empty.
 *
 * Wrong choices come from letters the child has met first, then the letter's
 * own group, so early on the choices are few and fair, and later they are the
 * letters that are easy to mix up.
 */

import type { PathLetter } from "./letters";

export type FindKind = "hear" | "picture" | "same";

export interface FindQuestion {
  kind: FindKind;
  answer: PathLetter;
  /** The letters to tap, the answer among them. */
  choices: PathLetter[];
}

/**
 * Khmer's letters that look alike, so "find the same" is worth doing. Every course keeps its own
 * groups in its settings (Language Studio); this is Khmer's seed, and what a phone uses for Khmer
 * when its saved course came down before courses had them.
 */
export const KHMER_LOOKALIKES: readonly (readonly string[])[] = [
  ["ក", "គ", "ត"],
  ["ខ", "ឆ", "ឌ", "ឃ"],
  ["ច", "ថ", "ឋ"],
  ["ដ", "ជ", "ឈ"],
  ["ទ", "ធ", "ឍ"],
  ["ប", "ព", "ផ", "ភ", "ម", "ឃ", "យ"],
  ["ន", "ហ", "អ", "ឡ"],
  ["ណ", "ញ", "ង"],
  ["ល", "វ", "ស", "រ"],
  // Vowels
  ["ិ", "ី", "ឹ", "ឺ"],
  ["ុ", "ូ", "ួ"],
  ["េ", "ែ", "ៃ", "ើ"],
  ["ោ", "ៅ", "ា"],
]

/** A course's look-alike groups: one group is letters children mix up. */
export type Lookalikes = readonly (readonly string[])[];

/** The letters that look like `letter` in `groups` (itself left out). */
export const lookalikesOf = (letter: string, groups: Lookalikes = KHMER_LOOKALIKES): string[] =>
  [...new Set(groups.filter((g) => g.includes(letter)).flat())].filter((l) => l !== letter);

/** A seeded shuffle, so a round is the same when replayed in a test and different from letter to letter. */
export function shuffle<T>(list: readonly T[], seed: number): T[] {
  const out = [...list];
  let s = seed || 1;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const seedOf = (text: string) => [...text].reduce((h, c) => (h * 31 + (c.codePointAt(0) ?? 0)) & 0x7fffffff, 7);

/** Wrong choices for `answer`: look-alikes for "same", else met letters, then its group, then neighbours. */
export function distractors(
  answer: PathLetter,
  all: readonly PathLetter[],
  met: ReadonlySet<string>,
  count: number,
  kind: FindKind,
  seed: number,
  groups: Lookalikes = KHMER_LOOKALIKES,
): PathLetter[] {
  // Found among its own kind: the course's kind when both letters have one (English vowels, consonants),
  // else a vowel among vowels and a consonant among consonants, as the built-in Khmer letters always were.
  const sameKind = (l: PathLetter) => (l.kind && answer.kind ? l.kind === answer.kind : (l.series === 0) === (answer.series === 0));
  const others = all.filter((l) => l.id !== answer.id && sameKind(l));
  const byLetter = new Map(all.map((l) => [l.letter, l]));
  const lookalikes = lookalikesOf(answer.letter, groups)
    .map((ch) => byLetter.get(ch))
    .filter((l): l is PathLetter => Boolean(l) && l!.id !== answer.id);
  const tiers =
    kind === "same"
      ? [lookalikes, others.filter((l) => l.group === answer.group), others]
      : [others.filter((l) => met.has(l.id)), others.filter((l) => l.group === answer.group), others];
  const out: PathLetter[] = [];
  for (const tier of tiers) {
    for (const l of shuffle(tier, seed)) {
      if (out.length >= count) return out;
      if (!out.some((o) => o.id === l.id)) out.push(l);
    }
  }
  return out;
}

export interface RoundSettings {
  /** This device can say this letter's name. */
  canHear(letter: PathLetter): boolean;
  /** The word and its picture may be shown. */
  showsWord(letter: PathLetter): boolean;
}

/**
 * The questions for a stop. One letter: 4 questions about it. A check stop:
 * every letter of the group once, plus one more, mixed.
 */
export function findRound(
  targets: readonly PathLetter[],
  all: readonly PathLetter[],
  met: ReadonlySet<string>,
  settings: RoundSettings,
  /** Letters from before this check that the learner missed: each asked once more (at most 3). */
  review: readonly PathLetter[] = [],
  groups: Lookalikes = KHMER_LOOKALIKES,
): FindQuestion[] {
  const seed = seedOf(targets.map((t) => t.letter).join(""));
  const single = targets.length === 1;
  const again = single ? [] : review.filter((r) => !targets.some((t) => t.id === r.id)).slice(0, 3);
  const answers = single ? [targets[0], targets[0], targets[0], targets[0]] : shuffle([...targets, targets[0], ...again], seed);
  return answers.map((answer, i) => {
    // A single letter: hear it, see it among look-alikes, its picture, hear it again with more choices.
    const wanted: FindKind[] = single ? ["hear", "same", "picture", "hear"] : (["hear", "picture", "same"] as FindKind[]);
    let kind = wanted[i % wanted.length];
    if (kind === "picture" && !(settings.showsWord(answer) && answer.word?.picture)) kind = "hear";
    if (kind === "hear" && !settings.canHear(answer)) kind = "same";
    const count = single && i === 3 ? 3 : 2;
    const choices = shuffle([answer, ...distractors(answer, all, met, count, kind, seed + i, groups)], seed + i * 7);
    return { kind, answer, choices };
  });
}
