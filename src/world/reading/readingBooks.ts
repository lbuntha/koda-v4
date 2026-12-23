import { readPickFrom } from "../../components/learn/useToday";
import type { TodayContext } from "../../lib/today";
import { bookAges, type Language, type Passage } from "../../library/data/passage";
import { LibraryProgress } from "../../library/progress";

/** Few enough to choose from at a glance; the full Library has the rest. */
export const SHELF_SIZE = 6;

export type BookState = "reading" | "new" | "done";
export interface ShelfBook {
  book: Passage;
  state: BookState;
}

/** How many years a book is from this child's age; 0 = made for them. */
const yearsOff = (book: Passage, age: number | null): number => {
  if (age === null) return 0;
  const [from, to] = bookAges(book);
  return Math.max(0, from - age, age - to);
};

/**
 * The Reading Room's small shelf in one language: books being read (latest
 * first), then Today's pick, then new books nearest the child's age, and
 * finished ones only to fill the space.
 */
export function readingShelf(books: readonly Passage[], lang: Language, ctx: TodayContext, size = SHELF_SIZE): ShelfBook[] {
  const mine = books.filter((b) => b.language === lang).map((book) => {
    const p = LibraryProgress.get(book.id, book.rev);
    const state: BookState = !p ? "new" : p.stage === "done" ? "done" : "reading";
    return { book, state, at: p?.updatedAt ?? 0 };
  });
  const reading = mine.filter((b) => b.state === "reading").sort((a, b) => b.at - a.at);
  const fresh = mine.filter((b) => b.state === "new").sort((a, b) => yearsOff(a.book, ctx.age) - yearsOff(b.book, ctx.age));
  /* Longest ago first: that is the one most worth reading again. */
  const done = mine.filter((b) => b.state === "done").sort((a, b) => a.at - b.at);
  const pick = readPickFrom(books, lang, ctx)?.book.id;
  fresh.sort((a, b) => Number(b.book.id === pick) - Number(a.book.id === pick));
  return [...reading, ...fresh, ...done].slice(0, size).map(({ book, state }) => ({ book, state }));
}
