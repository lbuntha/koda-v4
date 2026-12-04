/**
 * The Khmer Path's letters, in the order of the MoEYS Grade 1 book's chart of
 * the 33 consonants (lesson 4, ព្យញ្ជនៈ ៣៣ តួ): five to a row, each row a unit.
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
  /** The word in the course's language, which contains the letter (usually starts with it). Named `km` from the first course. */
  km: string;
  /** What it means, in the learner's help language (English for the built-in letters). */
  en: string;
  /** An art-library picture name (`src/rebus/icons`), a library photo (`photo-<hash>`), or none. */
  picture?: string | null;
  /** A recording of the word (a library clip id), once one is published. */
  audio?: string | null;
  /** A recording of `en` (the meaning, in the learner's help language). */
  meaningAudio?: string | null;
}

export interface PathLetter {
  /** Stable id, used in progress. Never change one once children have played it. */
  id: string;
  letter: string;
  series: Series;
  /** The course's kind of letter (Khmer "1"/"2", English "vowel" …). None: found among every letter. */
  kind?: string;
  /** The group of letters the book teaches together, then reviews. */
  group: number;
  /** How the name sounds, written for an English reader ("kaw", "koh"). */
  name: string;
  /** One short line for a child who reads English: what the letter sounds like. */
  hint: string;
  word?: PathWord;
  /** Every key word of the meeting, the main one (`word`) first, when it has more than one. */
  meetWords?: PathWord[];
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
  // Row 1 of the book's chart (lesson 4, ព្យញ្ជនៈ ៣៣ តួ).
  L("ka", "ក", 1, 1, "kaw", "k, like the k in skip", { km: "កង្កែប", en: "frog", picture: "frog" }),
  L("kha", "ខ", 1, 1, "khaw", "k with a puff of air, like the k in kite", { km: "ខែ", en: "moon", picture: "moon" }),
  L("ko", "គ", 2, 1, "koh", "k, like ក, but said with oh", { km: "គោ", en: "cow", picture: "cow" }),
  L("kho", "ឃ", 2, 1, "khoh", "k with a puff of air, said with oh", { km: "ឃ្មុំ", en: "bee", picture: "bee" }),
  L("ngo", "ង", 2, 1, "ngoh", "ng, like the ng at the end of sing", { km: "ងងុយ", en: "sleepy", picture: "sleep" }),
  // Row 2 of the book's chart (lesson 4, ព្យញ្ជនៈ ៣៣ តួ).
  L("ca", "ច", 1, 2, "chaw", "a soft ch, between the j in jam and the ch in chip", { km: "ចាប", en: "sparrow", picture: "bird" }),
  L("cha", "ឆ", 1, 2, "chhaw", "ch with a puff of air, like the ch in cheese", { km: "ឆ្មា", en: "cat", picture: "cat" }),
  L("co", "ជ", 2, 2, "choh", "a soft ch, like ច, but said with oh", { km: "ជ្រូក", en: "pig", picture: "pig" }),
  L("cho", "ឈ", 2, 2, "chhoh", "ch with a puff of air, said with oh", { km: "ឈើ", en: "wood", picture: "wood" }),
  L("nyo", "ញ", 2, 2, "nyoh", "ny, like the ny in canyon", { km: "ញញឹម", en: "smile", picture: "happy" }),
  // Row 3 of the book's chart (lesson 4, ព្យញ្ជនៈ ៣៣ តួ).
  L("da", "ដ", 1, 3, "daw", "d, like the d in dog", { km: "ដៃ", en: "hand", picture: "hand" }),
  L("ttha", "ឋ", 1, 3, "thaw", "t with a puff of air, like the t in top"),
  L("ddo", "ឌ", 2, 3, "doh", "d, like ដ, but said with oh"),
  L("ttho", "ឍ", 2, 3, "thoh", "t with a puff of air, said with oh"),
  L("nna", "ណ", 1, 3, "naw", "n, like the n in net"),
  // Row 4 of the book's chart (lesson 4, ព្យញ្ជនៈ ៣៣ តួ).
  L("ta", "ត", 1, 4, "taw", "t, like the t in stop", { km: "តុ", en: "table", picture: "table" }),
  L("tha", "ថ", 1, 4, "thaw", "t with a puff of air, like the t in top", { km: "ថ្ម", en: "stone", picture: "stone" }),
  L("to", "ទ", 2, 4, "toh", "t, like ត, but said with oh", { km: "ទឹក", en: "water", picture: "water" }),
  L("tho", "ធ", 2, 4, "thoh", "t with a puff of air, said with oh", { km: "ធ្មេញ", en: "tooth", picture: "tooth" }),
  L("no", "ន", 2, 4, "noh", "n, like the n in no", { km: "នំ", en: "cake", picture: "cake" }),
  // Row 5 of the book's chart (lesson 4, ព្យញ្ជនៈ ៣៣ តួ).
  L("ba", "ប", 1, 5, "baw", "b, like the b in ball", { km: "ប្រអប់", en: "box", picture: "box" }),
  L("pha", "ផ", 1, 5, "phaw", "p with a puff of air, like the p in pen", { km: "ផ្កា", en: "flower", picture: "flower" }),
  L("po", "ព", 2, 5, "poh", "p, like the p in spin", { km: "ពពក", en: "cloud", picture: "cloud" }),
  L("pho", "ភ", 2, 5, "phoh", "p with a puff of air, said with oh", { km: "ភ្នំ", en: "mountain", picture: "mountain" }),
  L("mo", "ម", 2, 5, "moh", "m, like the m in moon", { km: "មាន់", en: "hen", picture: "hen" }),
  // Row 6 of the book's chart (lesson 4, ព្យញ្ជនៈ ៣៣ តួ).
  L("yo", "យ", 2, 6, "yoh", "y, like the y in yes", { km: "យន្តហោះ", en: "plane", picture: "plane" }),
  L("ro", "រ", 2, 6, "roh", "r, a quick tap of the tongue", { km: "រទេះ", en: "cart", picture: "cart" }),
  L("lo", "ល", 2, 6, "loh", "l, like the l in long", { km: "ល្ពៅ", en: "pumpkin", picture: "pumpkin" }),
  L("vo", "វ", 2, 6, "voh", "v, a soft w-like v, like the w in wet"),
  L("sa", "ស", 1, 6, "saw", "s, like the s in sun", { km: "សេះ", en: "horse", picture: "horse" }),
  // Row 7 of the book's chart (lesson 4, ព្យញ្ជនៈ ៣៣ តួ).
  L("ha", "ហ", 1, 7, "haw", "h, like the h in hat", { km: "ហាង", en: "shop", picture: "shop" }),
  L("la1", "ឡ", 1, 7, "law", "l, like the l in lamp", { km: "ឡាន", en: "car", picture: "car" }),
  L("qa", "អ", 1, 7, "aw", "no sound of its own: it carries the vowel, like the a in all", { km: "អាវ", en: "shirt", picture: "shirt" }),
];

/** A mark written on a letter (a Khmer or Thai vowel sign, a Hindi matra, an accent): any combining mark. */
const ON_A_LETTER = /^\p{M}/u;
const CIRCLE = "\u25CC";

/** How a symbol is drawn on its own: a mark sits on a dotted circle, as in the book (◌ា), in every script. */
export const glyph = (letter: string): string => (ON_A_LETTER.test(letter) ? CIRCLE + letter : letter);

/** The symbol without a dotted circle someone typed in, as voices and tracings know it. */
export const bareSymbol = (symbol: string): string => symbol.replaceAll(CIRCLE, "").trim();

export const letterById = (id: string): PathLetter | undefined => PATH_LETTERS.find((l) => l.id === id);
