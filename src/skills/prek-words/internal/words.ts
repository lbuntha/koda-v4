import type { Interest } from "../../../lib/interests";

/*
 * Every word this skill teaches, and what is true about it: how many claps,
 * which sound it starts with, what it rhymes with. A new word needs a picture
 * in `scripts/prek-pictures` and its name in `locales/en.json`.
 */

/** Words whose picture has another name. */
const PICTURE: Record<string, string> = { tree: "tree-middle", snake: "snake-middle", carrot: "carrot-middle", pencil: "pencil-middle", tower: "tower-middle" };
export const pictureOf = (word: string): string => PICTURE[word] ?? word;

export const HOME = ["bed", "chair", "lamp", "clock", "door", "spoon", "cup", "umbrella"] as const;
export const ANIMALS = ["dog", "cat", "pig", "goat", "hen", "duck", "fox", "lion", "frog", "rabbit"] as const;
export const FOOD = ["apple", "banana", "cake", "milk", "egg", "carrot", "pizza", "soup", "orange"] as const;
export const POOLS = { home: HOME, animals: ANIMALS, food: FOOD } as const;
export type PoolName = keyof typeof POOLS;
export const INTERESTS: Record<PoolName, readonly Interest[]> = { home: ["family"], animals: ["animals"], food: ["food"] };

/** Two things we use, or find, together. */
export const PAIRS = [["key", "lock"], ["sock", "shoe"], ["hen", "egg"], ["bird", "nest"], ["soup", "spoon"], ["rabbit", "carrot"], ["bee", "flower"], ["umbrella", "cloud"]] as const;

export const ACTIONS = ["sleep", "eat", "read", "jump", "swim", "kick"] as const;
export const FEELINGS = ["happy", "sad", "angry", "scared", "sleepy"] as const;

/** A describing word, what it is true of, and what nobody would say it of. */
export const DESCRIBED = {
  hot: { yes: ["soup", "sun"], no: ["ice-cream", "igloo", "milk"] },
  cold: { yes: ["ice-cream", "igloo"], no: ["soup", "sun"] },
  big: { yes: ["elephant", "bus"], no: ["ant", "bug", "nut"] },
  tiny: { yes: ["ant", "bug"], no: ["elephant", "bus", "tree"] },
  round: { yes: ["ball", "orange"], no: ["book", "door", "ladder-middle"] },
  loud: { yes: ["drum"], no: ["book", "flower", "egg"] },
  sweet: { yes: ["cake", "ice-cream"], no: ["sock", "key", "rock"] },
} as const;
export type Described = keyof typeof DESCRIBED;

/** Each word with a picture that shows it, and its opposite. */
export const OPPOSITES = [
  [["big", "elephant"], ["small", "ant"]], [["hot", "soup"], ["cold", "ice-cream"]], [["happy", "happy"], ["sad", "sad"]], [["day", "sun"], ["night", "moon"]],
  [["open", "book-page"], ["shut", "book-front"]], [["long", "pencil-big"], ["short", "pencil-small"]], [["heavy", "rock"], ["light", "balloon"]],
] as const;

/** Words that only need an s for more than one. */
export const COUNTED = ["cat", "dog", "car", "ball", "egg", "apple", "hat", "bird"] as const;

export const RHYMES = [
  ["cat", "hat"], ["dog", "frog", "log"], ["star", "car", "jar"], ["bee", "tree", "key"], ["sock", "rock", "lock", "clock"],
  ["moon", "spoon"], ["goat", "boat"], ["pan", "fan", "van", "can"], ["cake", "snake"],
] as const;

export const CLAPS = {
  1: ["cat", "dog", "sun", "ball", "fish", "bus", "cake", "drum"],
  2: ["rabbit", "apple", "lion", "carrot", "mango", "table", "pencil", "tower"],
  3: ["banana", "elephant", "umbrella", "octopus"],
} as const;

/** Words said in two parts, c... at, for the child to put together. */
export const BLENDS = ["cat", "dog", "sun", "bus", "pig", "hen", "fox", "net", "van", "bed", "moon", "fish"] as const;

/** Pictures for the first sound of each letter. No c with k: they sound the same. No x: hardly a word starts with it. */
export const STARTS: Record<string, readonly string[]> = {
  a: ["ant", "apple"], b: ["ball", "bus", "bed", "boat"], c: ["cat", "car", "cup"], d: ["dog", "duck", "door"], e: ["egg", "elephant"], f: ["fish", "fox", "fan"],
  g: ["goat", "gift"], h: ["hat", "hen"], i: ["igloo"], j: ["jar"], k: ["key", "kite"], l: ["lamp", "lion", "log"], m: ["moon", "milk", "mango"], n: ["nest", "net", "nut"],
  o: ["octopus", "orange"], p: ["pig", "pan", "pizza"], q: ["queen"], r: ["rabbit", "ring", "rock"], s: ["sun", "sock", "soap"], t: ["table", "toothbrush"], u: ["umbrella"],
  v: ["van"], w: ["web"], y: ["yo-yo"], z: ["zip"],
};
/** Letters that make one sound: never right and wrong in the same question. */
export const SAME_SOUND: Record<string, string> = { c: "k", k: "c", q: "ck" };
/** Letters with two pictures or more, so one can start like the other. */
export const START_PAIRS = Object.keys(STARTS).filter((l) => STARTS[l].length > 1 && !"ck".includes(l));

export const ENDS = { t: ["cat", "net", "nut", "goat"], g: ["pig", "dog", "bug", "egg"], n: ["sun", "van", "hen", "lion"], p: ["cup", "soap", "zip"] } as const;

/** Three-letter words, by the short vowel in the middle. */
export const SHORT = { a: ["cat", "hat", "van", "fan", "pan", "can"], e: ["hen", "net", "bed", "web"], i: ["pig", "zip"], o: ["dog", "fox", "log"], u: ["sun", "bus", "cup", "nut", "bug"] } as const;
export type Vowel = keyof typeof SHORT;
export const VOWELS = Object.keys(SHORT) as Vowel[];

export const ALPHABET = [..."abcdefghijklmnopqrstuvwxyz"];
/** Letters children mix up. */
export const LOOKALIKES = ["bd", "pq", "bp", "dq", "mn", "nu", "hn", "il", "MW", "EF", "OQ", "CG", "PR", "VW"].flatMap((two) => [[two[0], two[1]], [two[1], two[0]]] as [string, string][]);

export const COLOURS = ["red", "blue", "green", "purple", "orange"] as const;
export type Colour = (typeof COLOURS)[number];
export const NUMBERS = ["one", "two", "three", "four", "five"] as const;

/** Small words we meet on every page, a few at a time. */
export const SIGHT = [["I", "a", "the", "see", "can"], ["my", "go", "to", "we", "is"], ["you", "he", "she", "it", "and"], ["like", "up", "in", "me", "look"]] as const;
/** Short sentences made only of those words and words with a picture. */
export const SENTENCES = ["I see", "I can jump", "I see a cat", "we go up", "look at me", "it is a dog", "I like the cat", "you and me"] as const;

export const BOOK = ["front", "back", "page"] as const;
/** What is true, and what happens only in stories. */
export const REAL = ["elephant", "car", "apple", "fish", "dog", "duck"] as const;
export const PRETEND = ["flying-elephant", "car-with-legs", "singing-apple", "fish-on-a-bike"] as const;

/** First, then, and last. */
export const STORIES = [["egg", "egg-cracked", "chick"], ["apple", "apple-bitten", "apple-core"], ["flower-small", "flower-middle", "flower-big"]] as const;
