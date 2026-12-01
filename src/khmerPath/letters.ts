/**
 * The Khmer Path's letters, in the order the MoEYS Grade 1 book teaches them
 * (see docs/khmer-g1-lessons-map.md), not alphabet order: ក ខ ច ឆ first, the
 * second series after the whole first one.
 *
 * Content, not code: the word, its picture and the English hint for each letter
 * are written here and stay hidden from children until a Khmer reader has
 * checked them (`checked: true`). The letter itself, its spoken name and its
 * tracing are always shown — the letters are the owner's published trace set.
 * Letters with no everyday word that starts with them (ឋ ឌ ឍ ណ វ) leave `word`
 * empty for the checker to fill.
 */

/** The consonant series (1, 2), or 0 for what is not a consonant: a vowel, a sign, a word family. */
export type Series = 0 | 1 | 2;

export interface PathWord {
  /** The Khmer word, which contains the letter (usually starts with it). */
  km: string;
  /** What it means, for the English hint line. */
  en: string;
  /** An art-library picture name (`src/rebus/icons`), a library photo (`photo-<hash>`), or none. */
  picture?: string | null;
  /** A recording of the word (a library clip id), once one is published. */
  audio?: string | null;
}

export interface PathLetter {
  /** Stable id, used in progress. Never change one once children have played it. */
  id: string;
  letter: string;
  series: Series;
  /** The group of letters the book teaches together, then reviews. */
  group: number;
  /** How the name sounds, written for an English reader ("kaw", "koh"). */
  name: string;
  /** One short line for a child who reads English: what the letter sounds like. */
  hint: string;
  word?: PathWord;
  /** A Khmer reader has checked `name`, `hint` and `word`. Until then children see only the letter. */
  checked: boolean;
  /** The steps the Studio chose for this stop (meet, find, write, read, spell, sentence). None: every step. */
  steps?: readonly string[];
}

const L = (
  id: string,
  letter: string,
  series: Series,
  group: number,
  name: string,
  hint: string,
  word?: PathWord,
): PathLetter => ({ id, letter, series, group, name, hint, word, checked: false });

export const PATH_LETTERS: readonly PathLetter[] = [
  // First series — the inherent vowel sounds like "aw".
  L("ka", "ក", 1, 1, "kaw", "k, like the k in skip", { km: "កង្កែប", en: "frog", picture: "frog" }),
  L("kha", "ខ", 1, 1, "khaw", "k with a puff of air, like the k in kite", { km: "ខែ", en: "moon", picture: "moon" }),
  L("ca", "ច", 1, 1, "chaw", "a soft ch, between the j in jam and the ch in chip", { km: "ចាប", en: "sparrow", picture: "bird" }),
  L("cha", "ឆ", 1, 1, "chhaw", "ch with a puff of air, like the ch in cheese", { km: "ឆ្មា", en: "cat", picture: "cat" }),
  L("da", "ដ", 1, 2, "daw", "d, like the d in dog", { km: "ដៃ", en: "hand", picture: "hand" }),
  L("ttha", "ឋ", 1, 2, "thaw", "t with a puff of air, like the t in top"),
  L("nna", "ណ", 1, 2, "naw", "n, like the n in net"),
  L("ta", "ត", 1, 3, "taw", "t, like the t in stop", { km: "តុ", en: "table", picture: "table" }),
  L("tha", "ថ", 1, 3, "thaw", "t with a puff of air, like the t in top", { km: "ថ្ម", en: "stone", picture: "stone" }),
  L("ba", "ប", 1, 3, "baw", "b, like the b in ball", { km: "ប្រអប់", en: "box", picture: "box" }),
  L("pha", "ផ", 1, 3, "phaw", "p with a puff of air, like the p in pen", { km: "ផ្កា", en: "flower", picture: "flower" }),
  L("sa", "ស", 1, 4, "saw", "s, like the s in sun", { km: "សេះ", en: "horse", picture: "horse" }),
  L("ha", "ហ", 1, 4, "haw", "h, like the h in hat", { km: "ហាង", en: "shop", picture: "shop" }),
  L("la1", "ឡ", 1, 4, "law", "l, like the l in lamp", { km: "ឡាន", en: "car", picture: "car" }),
  L("qa", "អ", 1, 4, "aw", "no sound of its own: it carries the vowel, like the a in all", { km: "អាវ", en: "shirt", picture: "shirt" }),
  // Second series — the same mouth shapes, but the inherent vowel sounds like "oh".
  L("ko", "គ", 2, 5, "koh", "k, like ក, but said with oh", { km: "គោ", en: "cow", picture: "cow" }),
  L("kho", "ឃ", 2, 5, "khoh", "k with a puff of air, said with oh", { km: "ឃ្មុំ", en: "bee", picture: "bee" }),
  L("ngo", "ង", 2, 5, "ngoh", "ng, like the ng at the end of sing", { km: "ងងុយ", en: "sleepy", picture: "sleep" }),
  L("co", "ជ", 2, 5, "choh", "a soft ch, like ច, but said with oh", { km: "ជ្រូក", en: "pig", picture: "pig" }),
  L("cho", "ឈ", 2, 5, "chhoh", "ch with a puff of air, said with oh", { km: "ឈើ", en: "wood", picture: "wood" }),
  L("nyo", "ញ", 2, 5, "nyoh", "ny, like the ny in canyon", { km: "ញញឹម", en: "smile", picture: "happy" }),
  L("ddo", "ឌ", 2, 6, "doh", "d, like ដ, but said with oh"),
  L("ttho", "ឍ", 2, 6, "thoh", "t with a puff of air, said with oh"),
  L("to", "ទ", 2, 6, "toh", "t, like ត, but said with oh", { km: "ទឹក", en: "water", picture: "water" }),
  L("tho", "ធ", 2, 6, "thoh", "t with a puff of air, said with oh", { km: "ធ្មេញ", en: "tooth", picture: "tooth" }),
  L("no", "ន", 2, 7, "noh", "n, like the n in no", { km: "នំ", en: "cake", picture: "cake" }),
  L("po", "ព", 2, 7, "poh", "p, like the p in spin", { km: "ពពក", en: "cloud", picture: "cloud" }),
  L("pho", "ភ", 2, 7, "phoh", "p with a puff of air, said with oh", { km: "ភ្នំ", en: "mountain", picture: "mountain" }),
  L("mo", "ម", 2, 7, "moh", "m, like the m in moon", { km: "មាន់", en: "hen", picture: "hen" }),
  L("yo", "យ", 2, 8, "yoh", "y, like the y in yes", { km: "យន្តហោះ", en: "plane", picture: "plane" }),
  L("ro", "រ", 2, 8, "roh", "r, a quick tap of the tongue", { km: "រទេះ", en: "cart", picture: "cart" }),
  L("lo", "ល", 2, 8, "loh", "l, like the l in long", { km: "ល្ពៅ", en: "pumpkin", picture: "pumpkin" }),
  L("vo", "វ", 2, 8, "voh", "v, a soft w-like v, like the w in wet"),
];

/** Khmer marks that are written on a consonant (dependent vowels, signs). */
const ON_A_LETTER = /^[\u17B6-\u17D3\u17DD]/u;
const CIRCLE = "\u25CC";

/** How a letter is drawn on its own: a vowel sits on a dotted circle, as in the book (◌ា). */
export const glyph = (letter: string): string => (ON_A_LETTER.test(letter) ? CIRCLE + letter : letter);

/** The symbol without a dotted circle someone typed in, as voices and tracings know it. */
export const bareSymbol = (symbol: string): string => symbol.replaceAll(CIRCLE, "").trim();

export const letterById = (id: string): PathLetter | undefined => PATH_LETTERS.find((l) => l.id === id);
