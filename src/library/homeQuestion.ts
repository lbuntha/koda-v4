import type { JournalDay } from "../lib/learning/journal";
import { shiftDay } from "../lib/learning/journal";
import { localDayOf } from "../lib/learning/learningLog";
import type { ComprehensionQuestion, Passage } from "./data/passage";

/** Worth talking about: a reason or a way, not a number. */
const TALK = /^why\b|^how\b(?!\s+(many|much|long|old|far|big|tall)\b)|ហេតុអ្វី|យ៉ាងណា|ដូចម្ដេច|ដូចម្តេច/i;

/** The one question about a book a parent can ask at home, or null when it has none about its story. */
export function askAtHome(book: Passage): { question: string; answer: string } | null {
  const about = book.questions.filter((q): q is ComprehensionQuestion => q.kind === "comprehension");
  const q = about.find((each) => TALK.test(each.prompt)) ?? about.at(-1);
  return q ? { question: q.prompt, answer: q.options[q.answer] } : null;
}

/** The story finished last, today or in the two days before: older than that, a child may have forgotten it. */
export function lastStory(days: readonly JournalDay[], shelf: readonly Passage[], now = new Date()): Passage | null {
  const since = shiftDay(localDayOf(now), -2);
  for (const day of days) {
    if (day.day < since) break;
    for (const read of [...day.books].reverse()) {
      const book = read.finished ? shelf.find((p) => p.id === read.bookId) : undefined;
      if (book && askAtHome(book)) return book;
    }
  }
  return null;
}
