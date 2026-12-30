import type { SetSentence } from "./bookLayout";
import type { ComprehensionQuestion, Passage } from "./data/passage";

/**
 * Was a page read, or only turned?
 *
 * The bar is far below any real reading speed, about 240 words a minute where a
 * six-year-old reads 60, so a quick reader is never doubted. It only tells
 * reading from tapping.
 */
const MS_PER_WORD = 250;
const SHORTEST = 1500;
const LONGEST = 8000;

/** The least time a page of this many words takes. A page of pictures takes none. */
export const pageMs = (words: number): number => (words > 0 ? Math.min(LONGEST, Math.max(SHORTEST, words * MS_PER_WORD)) : 0);

/** Below this share of its pages read, a book was tapped through. */
export const READ_SHARE = 0.7;

export const wordsPerPage = (story: readonly SetSentence[][]): number[] =>
  story.map((page) => page.reduce((n, { sentence }) => n + sentence.words.length, 0));

/** Books shorter than this get one stop, not two. */
const TWO_STOPS_FROM = 6;

/**
 * Where the story stops for a question, as page → question: near a third and
 * two thirds of the way in, on the page that holds the answer. The questions
 * are the book's own. Never the last page, which the questions follow anyway.
 */
export function storyStops(book: Pick<Passage, "questions">, story: readonly SetSentence[][]): Map<number, ComprehensionQuestion> {
  const found = new Map<number, ComprehensionQuestion>();
  for (const q of book.questions) {
    if (q.kind !== "comprehension") continue;
    const page = story.findIndex((sentences) => sentences.some(({ sentence }) => sentence.id === q.evidence)) + 1;
    if (page > 0 && page < story.length && !found.has(page)) found.set(page, q);
  }
  const stops = new Map<number, ComprehensionQuestion>();
  for (const at of story.length < TWO_STOPS_FROM ? [1 / 2] : [1 / 3, 2 / 3]) {
    const near = [...found.keys()]
      .filter((page) => [...stops.keys()].every((other) => Math.abs(other - page) > 1))
      .sort((a, b) => Math.abs(a - at * story.length) - Math.abs(b - at * story.length) || a - b)[0];
    if (near !== undefined) stops.set(near, found.get(near)!);
  }
  return stops;
}
