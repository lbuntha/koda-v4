import { layoutBook } from "./bookLayout";
import type { Passage } from "./data/passage";
import type { BookProgress } from "./progress";

/** Pictures to choose from: more than a phone shows at once is a list, not a choice. */
const MOST = 6;
const chosen = new WeakMap<Passage, string[]>();

/**
 * The story's own page pictures, spread from its beginning to its end. None for
 * a book with fewer than two: a letter lesson has nothing to like best.
 */
export function storyPictures(book: Passage): string[] {
  let pictures = chosen.get(book);
  if (!pictures) {
    const all = [...new Set(layoutBook(book).pictures.filter((p): p is string => Boolean(p)))];
    pictures = all.length < 2 ? [] : all.length <= MOST ? all : Array.from({ length: MOST }, (_, i) => all[Math.round((i * (all.length - 1)) / (MOST - 1))]);
    chosen.set(book, pictures);
  }
  return pictures;
}

/** What stands on the child's shelf for a finished story: the picture they liked best, else its cover. */
export function keepsakeOf(book: Passage, progress: BookProgress | null): string | null {
  if (progress?.stage !== "done" || storyPictures(book).length === 0) return null;
  return progress.favourite ?? book.picture;
}
