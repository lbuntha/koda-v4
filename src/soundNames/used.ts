import type { Passage } from "../library/data/passage";
import { tilesOf } from "../library/data/tiles";

/** The Khmer pieces a set of Library books asks children to spell. */
export function unitsUsedBy(books: readonly Pick<Passage, "language" | "questions">[]): Set<string> {
  const out = new Set<string>();
  for (const book of books) {
    if (book.language !== "km") continue;
    for (const q of book.questions) if (q.kind === "spell") tilesOf(q.word, "km").forEach((u) => out.add(u));
  }
  return out;
}
