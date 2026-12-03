/**
 * How a story is set on the page, as plain data.
 *
 * Pages, headings and emphasis are decided here and drawn by `BookReader`. Kept
 * pure so the rules — which words are bold, where a page breaks — can be tested
 * without a screen, and so the same book always lays out the same way.
 *
 * Nothing here changes a story. A heading is a way of *showing* the start of a
 * sentence; the sentence, its words, its recording and its questions are exactly
 * what the author published.
 */

import type { Band, PageDesign, PageTextAlign, PageTextSize, Passage, PicturePlace, Sentence } from "./data/passage";
import { core } from "./data/text";

export type Emphasis = "key" | "name" | null;

export interface SetToken {
  /** The token as written, punctuation included. */
  text: string;
  /** The word without its punctuation — what a tap looks up. */
  word: string;
  emphasis: Emphasis;
  /** An author put a space after this word (Khmer is otherwise set unspaced). */
  spaced?: boolean;
}

export interface SetSentence {
  sentence: Sentence;
  /** "The Straw House" from "The Straw House: The first pig…", or null. */
  heading: string | null;
  /** The sentence's words after any heading. */
  tokens: SetToken[];
}

/** Sentences per page, and roughly how many characters a page holds. */
const GRADE_1_PAGE = { sentences: 2, chars: 170 };
const OLDER_PAGE = { sentences: 3, chars: 340 };
const PAGE: Record<Band, { sentences: number; chars: number }> = {
  A: GRADE_1_PAGE, B: OLDER_PAGE, C: OLDER_PAGE, D: OLDER_PAGE, E: OLDER_PAGE, F: OLDER_PAGE,
  G: OLDER_PAGE, H: OLDER_PAGE, I: OLDER_PAGE, J: OLDER_PAGE, K: OLDER_PAGE, L: OLDER_PAGE,
};

/**
 * Pages of sentences. A page holds up to its band's sentence count and about its
 * band's characters; a sentence is never split, so a single long one gets a page
 * to itself. An author's break wins over both: `pageBreak: true` always starts a
 * page, and `false` never does.
 */
export function paginate(book: Pick<Passage, "band" | "sentences">): Sentence[][] {
  const { sentences: max, chars } = PAGE[book.band] ?? PAGE.A;
  const pages: Sentence[][] = [];
  let cur: Sentence[] = [];
  let size = 0;
  for (const s of book.sentences) {
    const len = [...s.text].length;
    const full = cur.length >= max || size + len > chars;
    if (cur.length && (s.pageBreak ?? full)) {
      pages.push(cur);
      cur = [];
      size = 0;
    }
    cur.push(s);
    size += len;
  }
  if (cur.length) pages.push(cur);
  return pages;
}

/** The words the quiz will ask about: every Words and Spell word. Lower case for English. */
export function keyWordsOf(book: Pick<Passage, "language" | "questions">): Set<string> {
  const low = (w: string) => (book.language === "km" ? w.normalize("NFC") : w.toLowerCase());
  const out = new Set<string>();
  for (const q of book.questions) if (q.kind === "vocab" || q.kind === "spell") out.add(low(q.word));
  return out;
}

/**
 * A heading at the start of a sentence: up to five capitalised words and a
 * colon, then more of the sentence. "Setting Out: Three young pigs…" has one;
 * "Then Dara said: come here" does not, because "said" is not capitalised.
 * English only — Khmer has no capitals to tell a heading from a sentence.
 */
export function headingLength(s: Sentence, lang: Passage["language"]): number {
  if (lang !== "en") return 0;
  for (let n = 1; n <= Math.min(5, s.words.length - 1); n++) {
    const head = s.words.slice(0, n);
    if (!head.every((t) => /^[A-Z0-9]/.test(t))) return 0;
    if (head[n - 1].endsWith(":")) return n;
  }
  return 0;
}

/** Does the word at `i` begin a sentence? The first word does, and so does one after closing punctuation. */
function startsSentence(tokens: readonly string[], i: number): boolean {
  if (/^["“‘'(]/.test(tokens[i])) return true;
  let j = i - 1;
  while (j >= 0 && !core(tokens[j])) {
    if (/[.!?:;]/.test(tokens[j])) return true; // a lone mark: ` ! " He`
    j--;
  }
  return j < 0 || /[.!?:;]["”’')]*$/.test(tokens[j]);
}

/** One sentence, set: its heading, and each word with its emphasis. */
export function setSentence(s: Sentence, book: Pick<Passage, "language" | "noRecording">, keys: ReadonlySet<string>): SetSentence {
  const lang = book.language;
  const names = new Set(book.noRecording ?? []);
  const h = headingLength(s, lang);
  const heading = h ? s.words.slice(0, h).join(" ").replace(/:$/, "") : null;
  const body = s.words.slice(h);
  const tokens = body.map((text, i) => {
    const word = core(text);
    const key = lang === "km" ? word.normalize("NFC") : word.toLowerCase();
    let emphasis: Emphasis = null;
    if (word && keys.has(key)) emphasis = "key";
    // A name: capitalised where a sentence does not start. One story "sentence"
    // can hold several, and speech — `vows: "Then I'll…` — starts one too, so a
    // word after . ! ? : ; (or after a quote) is not taken for a name. "I" is
    // not a name. Names the book lists (they have no recording) count anywhere.
    else if (names.has(word) || (lang === "en" && !startsSentence(body, i) && /^[A-Z][a-z]/.test(word))) emphasis = "name";
    return { text: text.trimEnd(), word, emphasis, spaced: /\s$/.test(text) || undefined };
  });
  return { sentence: s, heading, tokens };
}

export type PagePicture = { key: string | null; how: "chosen" | "none" | "auto"; at: PicturePlace };

/**
 * The illustration for a page, and where it sits. What the author chose wins —
 * a picture, or "none" — from the first sentence on the page that says.
 * Otherwise it is automatic: the picture of the first word on the page that has
 * one, so a page about the mango shows the mango. Top unless placed.
 */
export function pagePicture(page: readonly Pick<SetSentence, "sentence" | "tokens">[], book: Pick<Passage, "pictures">): PagePicture {
  const at = page.find((s) => s.sentence.pictureAt)?.sentence.pictureAt ?? "top";
  for (const s of page) {
    const chosen = s.sentence.picture;
    if (chosen === null) return { key: null, how: "none", at };
    if (typeof chosen === "string" && chosen) return { key: chosen, how: "chosen", at };
  }
  for (const s of page)
    for (const t of s.tokens) {
      const pic = book.pictures[t.word.toLowerCase()] ?? book.pictures[t.word];
      if (pic) return { key: pic, how: "auto", at };
    }
  return { key: null, how: "auto", at };
}

export type PageText = { size: PageTextSize; align: PageTextAlign };
export type PageChoice = { picture?: string | null | undefined; at?: PicturePlace; textSize?: PageTextSize; textAlign?: PageTextAlign; design?: PageDesign };

export function pageDesign(page: readonly Pick<SetSentence, "sentence">[]): PageDesign {
  return page.find((s) => s.sentence.pageDesign)?.sentence.pageDesign ?? {};
}

/** How a page's words are set: the first sentence on it that says, else normal and left. */
export function pageText(page: readonly Pick<SetSentence, "sentence">[]): PageText {
  return {
    size: page.find((s) => s.sentence.textSize)?.sentence.textSize ?? "normal",
    align: page.find((s) => s.sentence.textAlign)?.sentence.textAlign ?? "left",
  };
}

/**
 * Change one page's choices. `picture`: a key to choose one, null for none,
 * undefined for automatic; `at`: where it sits; `textSize` and `textAlign`: how
 * its words are set. Whatever the patch leaves out is kept. All live on the
 * page's first sentence and are cleared from the rest, so a page never carries
 * two choices that could disagree.
 */
export function withPageChoice<T extends Pick<Passage, "sentences">>(
  book: T,
  pageIds: readonly string[],
  patch: PageChoice,
): T {
  const on = new Set(pageIds);
  const page = book.sentences.filter((s) => on.has(s.id));
  const hasPic = page.find((s) => s.picture !== undefined);
  const picture = "picture" in patch ? patch.picture : hasPic?.picture;
  const at = patch.at ?? page.find((s) => s.pictureAt)?.pictureAt;
  const size = patch.textSize ?? page.find((s) => s.textSize)?.textSize;
  const align = patch.textAlign ?? page.find((s) => s.textAlign)?.textAlign;
  const design = patch.design ?? page.find((s) => s.pageDesign)?.pageDesign;
  return {
    ...book,
    sentences: book.sentences.map((s) => {
      if (!on.has(s.id)) return s;
      const { picture: _p, pictureAt: _a, textSize: _s, textAlign: _l, pageDesign: _d, ...rest } = s;
      if (s.id !== pageIds[0]) return rest;
      return {
        ...rest,
        ...(picture !== undefined ? { picture } : {}),
        ...(at && at !== "top" ? { pictureAt: at } : {}),
        ...(size && size !== "normal" ? { textSize: size } : {}),
        ...(align && align !== "left" ? { textAlign: align } : {}),
        ...(design && (design.heading || design.layout || design.tone || design.intro || design.why || design.recap) ? { pageDesign: design } : {}),
      };
    }),
  };
}

/** Set one page's picture: a key, null for none, undefined for automatic. Its place is kept. */
export const withPagePicture = <T extends Pick<Passage, "sentences">>(book: T, pageIds: readonly string[], key: string | null | undefined): T =>
  withPageChoice(book, pageIds, { picture: key });

/**
 * Start a new page at sentence `id` (true), keep it on the page before (false),
 * or leave it to the band's rule (undefined). The first sentence always starts
 * page 1, so it never carries a break.
 */
export function withPageBreak<T extends Pick<Passage, "sentences">>(book: T, id: string, pageBreak: boolean | undefined): T {
  return {
    ...book,
    sentences: book.sentences.map((s, i) => {
      if (s.id !== id) return s;
      const { pageBreak: _b, ...rest } = s;
      return i > 0 && pageBreak !== undefined ? { ...rest, pageBreak } : rest;
    }),
  };
}

/**
 * A page joined to the one before it. None of its sentences starts a page any
 * more — the whole page moves, not just its first line — and the two pages'
 * picture choices become one: the earlier page's, unless it was left automatic,
 * so the joined page never carries two that disagree.
 */
export function joinPageToPrevious<T extends Pick<Passage, "sentences">>(book: T, before: readonly string[], page: readonly string[]): T {
  if (!before.length || !page.length) return book;
  const joined = page.reduce((b, id) => withPageBreak(b, id, false), book);
  return withPageChoice(joined, [...before, ...page], {});
}

/** Every page break back to the band's rule. */
export function withAutomaticPages<T extends Pick<Passage, "sentences">>(book: T): T {
  return { ...book, sentences: book.sentences.map(({ pageBreak: _b, ...rest }) => rest) };
}

/** Has the author placed any break of their own? */
export const hasOwnPages = (book: Pick<Passage, "sentences">) => book.sentences.some((s) => s.pageBreak !== undefined);

export interface BookPages {
  /** Page 0 is the cover; pages 1…n hold the story. */
  story: SetSentence[][];
  /** Each story page's illustration, or null. */
  pictures: (string | null)[];
  /** Where each story page's illustration sits. */
  places: PicturePlace[];
  /** How each story page's words are set. */
  texts: PageText[];
  /** First step number on each page. Consecutive step pages share a sequence. */
  stepStarts: number[];
  keys: Set<string>;
  count: number;
}

export function layoutBook(book: Pick<Passage, "band" | "language" | "sentences" | "questions" | "noRecording" | "pictures">): BookPages {
  const keys = keyWordsOf(book);
  const story = paginate(book).map((page) => page.map((s) => setSentence(s, book, keys)));
  const chosen = story.map((pg) => pagePicture(pg, book));
  let nextStep = 1;
  const stepStarts = story.map((page) => {
    const design = pageDesign(page);
    if (design.layout !== "steps") {
      nextStep = 1;
      return 1;
    }
    const start = nextStep;
    nextStep += page.length - Number(!!design.intro && page.length > 1);
    return start;
  });
  return { story, pictures: chosen.map((c) => c.key), places: chosen.map((c) => c.at), texts: story.map(pageText), stepStarts, keys, count: story.length + 1 };
}

/**
 * The sheet that decides how large the whole book's words are set: the page with
 * the most characters, since that is the one that runs out of room first. A page
 * whose size the author chose is left out — they picked it for that page, and it
 * should not make every other page smaller — unless every page was chosen. Sheet
 * numbers, so 1 is the first story page; null for a book with none.
 */
export function widestPage(pages: Pick<BookPages, "story" | "texts">): number | null {
  const size = (i: number) => pages.story[i].reduce((n, s) => n + [...s.sentence.text].length, 0);
  const all = pages.story.map((_, i) => i);
  const automatic = all.filter((i) => (pages.texts[i]?.size ?? "normal") === "normal");
  const pool = automatic.length ? automatic : all;
  if (!pool.length) return null;
  return pool.reduce((best, i) => (size(i) > size(best) ? i : best)) + 1;
}
