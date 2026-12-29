import { choose, picture, text, type, type Draft, type Maker, type Tools, type Unit } from "../question";

/*
 * Stories. Each has three tellings in `../../locales` (`tale.<lesson>.<telling>`), and a short
 * fixed list of numbers for each, so that every sentence Koda reads can be recorded.
 */
type Pair = readonly [a: number, b: number];
/** For each step, one pair of numbers for each telling. */
type Pairs = readonly [readonly Pair[], readonly Pair[], readonly Pair[]];
export const TALES: Record<string, Pairs> = {
  "join-story": [[[2, 1], [3, 2], [4, 1]], [[4, 2], [5, 2], [3, 4]], [[5, 4], [6, 3], [2, 6]]],
  "sum-story": [[[9, 2], [8, 3], [9, 4]], [[8, 5], [7, 6], [9, 6]], [[8, 7], [9, 8], [7, 9]]],
  "how-many-now": [[[5, 3], [6, 2], [4, 4]], [[8, 4], [7, 5], [9, 3]], [[9, 7], [8, 6], [7, 8]]],
  "how-many-came": [[[4, 7], [3, 8], [5, 9]], [[6, 10], [8, 12], [7, 11]], [[8, 15], [9, 14], [6, 13]]],
  "how-many-first": [[[2, 6], [3, 8], [4, 9]], [[5, 11], [3, 12], [4, 10]], [[6, 14], [7, 15], [8, 13]]],
  "other-part": [[[4, 6], [3, 7], [5, 9]], [[6, 10], [4, 11], [7, 12]], [[8, 14], [9, 16], [6, 15]]],
  "how-many-more": [[[7, 4], [6, 3], [8, 6]], [[10, 6], [9, 4], [11, 8]], [[14, 8], [15, 9], [13, 6]]],
  "the-bigger": [[[4, 2], [5, 3], [6, 1]], [[7, 3], [8, 4], [6, 5]], [[9, 5], [8, 7], [11, 4]]],
  "the-smaller": [[[6, 2], [8, 3], [7, 1]], [[9, 2], [10, 4], [11, 3]], [[14, 5], [15, 6], [13, 7]]],
  "story-equation": [[[4, 7], [3, 8], [5, 9]], [[6, 11], [8, 12], [7, 10]], [[8, 15], [9, 16], [6, 14]]],
  "big-story": [[[20, 30], [14, 5], [32, 10]], [[23, 14], [35, 20], [41, 8]], [[28, 6], [37, 15], [46, 27]]],
};
/** The thing each telling is about. */
const THINGS: Record<string, readonly [string, string, string]> = {
  "join-story": ["duck", "mango", "bird"], "sum-story": ["fish", "egg", "banana"], "how-many-now": ["frog", "orange", "book"],
  "how-many-came": ["bird", "balloon", "carrot-big"], "how-many-first": ["egg", "duck", "apple"], "other-part": ["ball", "flower", "fish"],
  "how-many-more": ["mango", "book", "shell"], "the-bigger": ["banana", "balloon", "orange"], "the-smaller": ["apple", "flower", "egg"],
  "story-equation": ["duck", "book", "mango"], "big-story": ["seedling", "egg", "fish"],
};

const answers: Record<string, (a: number, b: number) => Draft["reply"]> = {
  "join-story": (a, b) => choose(text(`${a} + ${b}`), text(`${a + b} − ${b}`), text(`${a} + ${b + 1}`)),
  "sum-story": (a, b) => choose(text(`${a} + ${b}`), text(`${Math.max(a, b)} − ${Math.min(a, b)}`), text(`${a} + ${b - 1}`)),
  "story-equation": (a, all) => choose(text(`${a} + □ = ${all}`), text(`${a} + ${all} = □`), text(`□ − ${a} = ${all}`)),
  "how-many-now": (a, b) => type(a + b),
  "how-many-came": (a, all) => type(all - a),
  "how-many-first": (b, all) => type(all - b),
  "other-part": (a, all) => type(all - a),
  "how-many-more": (a, b) => type(a - b),
  "the-bigger": (a, more) => type(a + more),
  "the-smaller": (a, fewer) => type(a - fewer),
  "big-story": (a, b) => type(a + b),
};

const tale = (mode: string): Maker => ({ step, pick }: Tools) => {
  const telling = pick(0, 2), [a, b] = TALES[mode][step - 1][telling], name = THINGS[mode][telling];
  // Comparing is seen before it is imagined.
  const rows = mode === "how-many-more" && step < 3;
  return {
    ask: { key: `tale.${mode}.${telling}`, vars: { a, b } },
    art: rows ? { is: "rows", rows: [{ name, count: a }, { name, count: b }] } : picture(name),
    reply: answers[mode](a, b),
  };
};
export const STORIES: Unit = Object.fromEntries(Object.keys(TALES).map((mode) => [mode, tale(mode)]));
