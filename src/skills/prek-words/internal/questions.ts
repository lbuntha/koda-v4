import { createMixer, growing, sortFrom, tapFrom, type Mixer } from "../../kit/early";
import type * as Early from "../../kit/early";
import { modeAt, preferInterests, type Pace } from "../../kit";
import {
  ACTIONS, ALPHABET, BLENDS, BOOK, CLAPS, COLOURS, COUNTED, DESCRIBED, ENDS, FEELINGS, INTERESTS, LOOKALIKES, NUMBERS, OPPOSITES, PAIRS, POOLS, PRETEND, REAL,
  RHYMES, SAME_SOUND, SENTENCES, SHORT, SIGHT, STARTS, START_PAIRS, STORIES, VOWELS, pictureOf,
  type Colour, type Described, type PoolName, type Vowel,
} from "./words";

/*
 * Every question of Words for Little Ones, made fresh each time: which word,
 * how many choices, in what order. Nothing here draws or speaks.
 */

/** One picture on screen. */
export type Art =
  | { kind: "picture"; name: string }
  /** Several of the same, for "cats". */
  | { kind: "some"; name: string; count: number }
  /** `large` when the letter is all there is to look at. */
  | { kind: "letter"; letter: string; large?: boolean }
  /** A written word, letter by letter; `_` is a gap to fill. `dots` count under a number word. */
  | { kind: "word"; text: string; paint?: Colour; dots?: number }
  | { kind: "sentence"; text: string }
  /** A picture over its word, with one letter missing. */
  | { kind: "spell"; name: string; text: string }
  /** What happened first, then next, and an empty place. */
  | { kind: "story"; items: readonly string[] };
export type Look = { kind: "pair"; names: readonly [string, string] } | { kind: "claps"; n: number } | { kind: "picture"; name: string };

export type Line = Early.Line;
type Tapped = Early.Tapped<Art>;
type TapDraft = Early.TapDraft<Art>;
export type TapQuestion = Early.TapQuestion<Art>;
export type SortQuestion = Early.SortQuestion<Art, Look>;

export interface WordSetup {
  /** Fewest and most pictures on screen. */
  countRange?: [number, number];
  mode?: string;
  /** A practice lesson mixes several. */
  modes?: string[];
  practice?: boolean;
  /** Which words: "animals", "food"; which letters: "abcdefg"; which little words: "0" to "3". */
  pool?: string;
}

const except = <T>(all: readonly T[], ...out: readonly T[]): T[] => all.filter((x) => !out.includes(x));
const name = (word: string): Line => ({ key: `things.${word}` });
const picture = (word: string): Tapped => ({ label: name(word), art: { kind: "picture", name: pictureOf(word) } });
const letter = (l: string): Tapped => ({ label: { key: `letters.${l}` }, art: { kind: "letter", letter: l } });
const large = (l: string): Tapped => ({ label: { key: `letters.${l}` }, art: { kind: "letter", letter: l, large: true } });
const written = (text: string, more: { paint?: Colour; dots?: number } = {}): Tapped => ({ label: { key: `written.${text}` }, art: { kind: "word", text, ...more } });
const digit = (n: number): Tapped => ({ label: { key: `written.${NUMBERS[n - 1]}` }, art: { kind: "picture", name: `number-${n}` } });
/** `n - 1` things to leave out of the answer, in any order. */
const some = <T>(mix: Mixer, from: readonly T[], n: number): T[] => mix.shuffle(from).slice(0, n - 1);
const lettersOf = (pool: string | undefined): string[] => (pool && !(pool in POOLS) && /[a-z]/.test(pool) ? [...pool] : ALPHABET);
/** Letters far enough apart in sound to choose between. */
const otherSounds = (pool: readonly string[], l: string) => pool.filter((x) => x !== l && !SAME_SOUND[l]?.includes(x));

/** Every way of asking "tap the right one". `count` is how many pictures there will be. */
const TAPS = {
  name(mix, count, pool) {
    const from: readonly string[] = pool && pool in POOLS ? POOLS[pool as PoolName] : POOLS[mix.pick("pool", preferInterests(Object.keys(POOLS) as PoolName[], (p) => INTERESTS[p], { random: mix.random, skillId: "prek-words" }))];
    const word = mix.pick("name", from);
    return { line: { key: "find", words: { thing: `things.${word}` } }, right: [picture(word)], others: some(mix, except(from, word), count).map(picture) };
  },
  /** The word is painted in its own colour, so a child who cannot read yet can still find it. */
  colour(mix, count) {
    const c = mix.pick("colour", COLOURS);
    const one = (paint: Colour) => written(paint, { paint });
    return { line: { key: "saysColour", words: { word: `written.${c}` } }, model: { label: { key: `written.${c}` }, art: { kind: "picture", name: `circle-${c}` } }, right: [one(c)], others: some(mix, except(COLOURS, c), count).map(one) };
  },
  number(mix, count) {
    const n = mix.pick("number", [1, 2, 3, 4, 5]);
    const one = (x: number) => written(NUMBERS[x - 1], { dots: x });
    return { line: { key: "saysNumber", words: { word: `written.${NUMBERS[n - 1]}` } }, model: digit(n), right: [one(n)], others: some(mix, except([1, 2, 3, 4, 5], n), count).map(one) };
  },
  "goes-with"(mix, count) {
    const pair = mix.pick("pair", PAIRS);
    const [one, other] = mix.shuffle<string>(pair);
    const rest = PAIRS.filter((p) => p !== pair).map((p) => mix.pick<string>(p[0], p));
    return { line: { key: "goesWith", words: { thing: `things.${one}` } }, model: picture(one), right: [picture(other)], others: some(mix, rest, count).map(picture) };
  },
  action(mix, count) {
    const a = mix.pick("action", ACTIONS);
    const one = (x: string): Tapped => ({ label: { key: `doing.${x}` }, art: { kind: "picture", name: x } });
    return { line: { key: `who.${a}` }, right: [one(a)], others: some(mix, except(ACTIONS, a), count).map(one) };
  },
  describe(mix, count) {
    const word = mix.pick("describe", Object.keys(DESCRIBED) as Described[]);
    const { yes, no } = DESCRIBED[word];
    return { line: { key: `something.${word}` }, right: [picture(mix.pick<string>(word, yes))], others: some<string>(mix, no, count).map(picture) };
  },
  opposite(mix, count) {
    const pair = mix.pick("opposite", OPPOSITES);
    const [[word, art], [answer, shown]] = mix.pick("way", [true, false]) ? pair : [pair[1], pair[0]];
    const one = ([w, p]: readonly [string, string]): Tapped => ({ label: { key: `written.${w}` }, art: { kind: "picture", name: p } });
    const rest = OPPOSITES.filter((p) => p !== pair).map((p) => mix.pick<readonly [string, string]>(p[0][0], p));
    return { line: { key: "opposite", words: { word: `written.${word}` } }, model: one([word, art]), right: [one([answer, shown])], others: some(mix, rest, count).map(one) };
  },
  /** One cat, or cats. */
  many(mix) {
    const word = mix.pick("many", COUNTED);
    const one: Tapped = { label: name(word), art: { kind: "some", name: word, count: 1 } };
    const lots: Tapped = { label: { key: `plural.${word}` }, art: { kind: "some", name: word, count: 3 } };
    return mix.pick("many-ask", ["one", "lots"]) === "one"
      ? { line: { key: "find", words: { thing: `things.${word}` } }, right: [one], others: [lots] }
      : { line: { key: "find", words: { thing: `plural.${word}` } }, right: [lots], others: [one] };
  },
  feeling(mix, count) {
    const f = mix.pick("feeling", FEELINGS);
    const one = (x: string): Tapped => ({ label: { key: `written.${x}` }, art: { kind: "picture", name: x } });
    return { line: { key: "feels", words: { word: `written.${f}` } }, right: [one(f)], others: some(mix, except(FEELINGS, f), count).map(one) };
  },
  rhyme(mix, count) {
    const set = mix.pick<readonly string[]>("rhyme", RHYMES);
    const [word, answer] = mix.shuffle(set);
    const rest = RHYMES.filter((s) => s !== set).map((s) => mix.pick<string>(s[0], s));
    return { line: { key: "rhyme", words: { thing: `things.${word}` } }, model: picture(word), right: [picture(answer)], others: some(mix, rest, count).map(picture) };
  },
  "rhyme-odd"(mix) {
    const set = mix.pick<readonly string[]>("rhyme", RHYMES);
    const odd = mix.pick("odd", RHYMES.filter((s) => s !== set).flatMap((s): readonly string[] => s));
    return { line: { key: "rhymeOdd" }, spoken: undefined, right: [picture(odd)], others: mix.shuffle(set).slice(0, 2).map(picture) };
  },
  claps(mix, count) {
    const n = mix.pick("claps", [1, 2, 3] as const);
    const word = mix.pick<string>(`claps-${n}`, CLAPS[n]);
    return { line: { key: "claps", words: { thing: `things.${word}` } }, model: picture(word), right: [digit(n)], others: some(mix, except([1, 2, 3], n), count).map(digit) };
  },
  /** Koda says "c... at"; the child hears cat. */
  blend(mix, count) {
    const word = mix.pick("blend", BLENDS);
    return { line: { key: "blend" }, spoken: { key: `blends.${word}` }, right: [picture(word)], others: some(mix, except(BLENDS, word), count).map(picture) };
  },
  "first-sound"(mix, count) {
    const l = mix.pick("start", START_PAIRS);
    const [word, answer] = mix.shuffle(STARTS[l]);
    return { line: { key: "startsLike", words: { thing: `things.${word}` } }, model: picture(word), right: [picture(answer)], others: some(mix, except(START_PAIRS, l), count).map((x) => picture(mix.pick(x, STARTS[x]))) };
  },
  "last-sound"(mix, count) {
    const ends = Object.keys(ENDS) as (keyof typeof ENDS)[];
    const l = mix.pick("end", ends);
    const [word, answer] = mix.shuffle<string>(ENDS[l]);
    return { line: { key: "endsLike", words: { thing: `things.${word}` } }, model: picture(word), right: [picture(answer)], others: some(mix, except(ends, l), count).map((x) => picture(mix.pick<string>(x, ENDS[x]))) };
  },
  big: (mix, count, pool) => findLetter(mix, count, lettersOf(pool).map((l) => l.toUpperCase())),
  small: (mix, count, pool) => findLetter(mix, count, lettersOf(pool)),
  "big-small"(mix, count, pool) {
    const from = lettersOf(pool);
    const l = mix.pick("case", from);
    return { line: { key: "smallOne" }, model: letter(l.toUpperCase()), right: [letter(l)], others: some(mix, except(from, l), count).map(letter) };
  },
  /** b or d? The one it is mixed up with is always there. */
  alike(mix, count) {
    const [l, twin] = mix.pick("alike", LOOKALIKES);
    const same = LOOKALIKES.flat().filter((x) => (x === x.toUpperCase()) === (l === l.toUpperCase()));
    return { line: { key: "findLetter", words: { letter: `letters.${l}` } }, right: [large(l)], others: [twin, ...some(mix, [...new Set(except(same, l, twin))], count - 1)].map(large) };
  },
  /** Which letter does "ball" start with? */
  "letter-sound"(mix, count, pool) {
    const from = lettersOf(pool).filter((l) => STARTS[l]);
    const l = mix.pick("sound", from);
    const word = mix.pick(l, STARTS[l]);
    return { line: { key: "startsWith", words: { thing: `things.${word}` } }, model: picture(word), right: [letter(l)], others: some(mix, otherSounds(from, l), count).map(letter) };
  },
  vowel(mix, count, pool) {
    const vowels = lettersOf(pool).filter((l): l is Vowel => l in SHORT);
    const v = mix.pick("vowel", vowels);
    const word = mix.pick<string>(v, SHORT[v]);
    return { line: { key: "missing", words: { thing: `things.${word}` } }, model: { label: name(word), art: { kind: "spell", name: word, text: word.replace(v, "_") } }, right: [letter(v)], others: some(mix, except(vowels, v), count).map(letter) };
  },
  /** Read it, then find it. Koda does not say the word: that would be the answer. */
  read(mix, count, pool) {
    const from = lettersOf(pool).filter((l): l is Vowel => l in SHORT).flatMap((v): readonly string[] => SHORT[v]);
    const word = mix.pick("read", from);
    return { line: { key: "read" }, model: { label: { key: "aWord" }, art: { kind: "word", text: word } }, right: [picture(word)], others: some(mix, except(from, word), count).map(picture) };
  },
  "same-word"(mix, count) {
    const all = SIGHT.flat().filter((w) => w.length > 1);
    const word = mix.pick("same-word", all);
    // The same length first: those have to be looked at letter by letter.
    const near = mix.shuffle(except(all, word)).sort((a, b) => Math.abs(a.length - word.length) - Math.abs(b.length - word.length));
    return { line: { key: "sameWord" }, model: written(word), right: [written(word)], others: near.slice(0, count - 1).map((w) => written(w)) };
  },
  sight(mix, count, pool) {
    const from: readonly string[] = SIGHT[Number(pool)] ?? SIGHT.flat();
    const word = mix.pick("sight", from);
    return { line: { key: "findWord", words: { word: `written.${word}` } }, right: [written(word)], others: some(mix, except(from, word), count).map((w) => written(w)) };
  },
  "word-count"(mix, count) {
    const text = mix.pick<string>("sentence", SENTENCES);
    const n = text.split(" ").length;
    return {
      line: { key: "howManyWords" }, spoken: { key: `sentences.${SENTENCES.indexOf(text as (typeof SENTENCES)[number])}` },
      model: { label: { key: "aSentence" }, art: { kind: "sentence", text } }, right: [digit(n)], others: some(mix, except([1, 2, 3, 4, 5], n), count).map(digit),
    };
  },
  book(mix, count) {
    const part = mix.pick("book", BOOK);
    const one = (p: string): Tapped => ({ label: { key: `bookPart.${p}` }, art: { kind: "picture", name: `book-${p}` } });
    return { line: { key: `book.${part}` }, right: [one(part)], others: some(mix, except(BOOK, part), count).map(one) };
  },
  next(mix, count) {
    const story = mix.pick<readonly string[]>("next", STORIES);
    const rest = STORIES.filter((s) => (s as readonly string[]) !== story).map((s) => s[2]);
    return { line: { key: "next" }, model: { label: { key: "aStory" }, art: { kind: "story", items: story.slice(0, 2) } }, right: [picture(story[2])], others: some<string>(mix, rest, count).map(picture) };
  },
} satisfies Record<string, (mix: Mixer, count: number, pool?: string) => TapDraft>;
export type TapMode = keyof typeof TAPS;
export const TAP_MODES = Object.keys(TAPS) as TapMode[];
/** Three, because two rhyme and one does not. */
const LEAST: Partial<Record<TapMode, number>> = { "rhyme-odd": 3 };
const MOST: Partial<Record<TapMode, number>> = { describe: 3, many: 2, "rhyme-odd": 3, claps: 3, "word-count": 3, book: 3, next: 3, colour: 3, number: 3, vowel: 3 };

function findLetter(mix: Mixer, count: number, from: readonly string[]): TapDraft {
  const l = mix.pick("letter", from);
  return { line: { key: "findLetter", words: { letter: `letters.${l}` } }, right: [large(l)], others: some(mix, except(from, l), count).map(large) };
}

const range = ({ countRange: [a, b] = [2, 4] }: WordSetup, least = 2): [number, number] => {
  const low = Math.min(4, Math.max(least, Math.round(a)));
  return [low, Math.min(4, Math.max(low, Math.round(b)))];
};

export function tapQuestion(setup: WordSetup, index: number, pace: Pace = 0, mix: Mixer = mixers.tap): TapQuestion {
  const asked = modeAt(setup, index, "name");
  const mode: TapMode = asked in TAPS ? asked as TapMode : "name";
  const count = Math.min(MOST[mode] ?? 4, growing(range(setup, LEAST[mode]), index, pace));
  return tapFrom(mode, TAPS[mode](mix, count, setup.pool), mix);
}

/** Which boxes there are, and how to make a piece for one of them. */
const SORTS = {
  /** One clap or two. */
  claps(mix) {
    return {
      line: { key: "sort.claps" },
      bins: [1, 2].map((n) => ({ id: String(n), label: { key: `written.${NUMBERS[n - 1]}` }, look: { kind: "claps", n } })),
      piece: (bin) => piece(bin, mix.pick<string>(`sort-${bin}`, CLAPS[Number(bin) as 1 | 2])),
    };
  },
  /** Each box has a picture: what starts like it goes in it. */
  first(mix) {
    const [a, b] = mix.shuffle(START_PAIRS.filter((l) => STARTS[l].length > 2));
    const key = { [a]: mix.pick(a, STARTS[a]), [b]: mix.pick(b, STARTS[b]) };
    return {
      line: { key: "sort.first" },
      bins: [a, b].map((l) => ({ id: l, label: name(key[l]), look: { kind: "picture", name: key[l] } })),
      piece: (bin) => piece(bin, mix.pick(`first-${bin}`, except(STARTS[bin], key[bin]))),
    };
  },
  real(mix) {
    return {
      line: { key: "sort.real" },
      bins: (["real", "pretend"] as const).map((id) => ({ id, label: { key: `truth.${id}` }, look: { kind: "pair", names: id === "real" ? ["dog", "car"] : ["flying-elephant", "singing-apple"] } })),
      piece: (bin) => piece(bin, mix.pick<string>(`real-${bin}`, bin === "real" ? REAL : PRETEND)),
    };
  },
} satisfies Record<string, (mix: Mixer) => Early.SortDraft<Art, Look>>;
export type SortMode = keyof typeof SORTS;
export const SORT_MODES = Object.keys(SORTS) as SortMode[];
const piece = (bin: string, word: string): Early.Piece<Art> => ({ bin, size: 104, ...picture(word) });

export function sortQuestion(setup: WordSetup, index: number, pace: Pace = 0, mix: Mixer = mixers.sort): SortQuestion {
  const asked = modeAt(setup, index, "claps");
  const mode: SortMode = asked in SORTS ? asked as SortMode : "claps";
  const draft: Early.SortDraft<Art, Look> = SORTS[mode](mix);
  return sortFrom(mode, draft, growing(range(setup), index, pace), mix);
}

export { VOWELS };
/** Kept between rounds, so playing again asks about different words. */
const mixers = { tap: createMixer(), sort: createMixer() };
