import { LIBRARY_SKILL_ID } from "../../library/ids";
import type { JournalDay } from "./journal";

/**
 * "Talent & Insights": how often a child gets it right first try, per
 * Discovery place (Math, Reading, Writing & Drawing, a language course…).
 *
 * The places are the Discovery tiles, so the admin's order, names and hidden
 * rows apply here too, and a new subject (Programming) becomes a new corner.
 * A place says a number only after enough answers to mean something.
 */

/** Answers before a place's % counts as sure: below this it is drawn grey, since two answers saying "100%" would mislead a parent. */
export const TALENT_MIN_ANSWERS = 10;
/** Corners a shape needs; with fewer, the card lists the rows alone. */
export const TALENT_MIN_CORNERS = 3;

// Literal ids, not imports: those modules pull their whole feature in. talent.test.ts checks they match.
const TRACE = "koda-trace";
const LANGUAGE_PATH = "koda-khmer-path";
const LANGUAGE_PATHS = "koda-path-";
const WORD_GUESS = "koda-word-guess";
const REBUS = "koda-rebus";

/** The Discovery place (a tile id) a finished round counts toward, or null for none. */
export function placeOfRound(skillId: string, lessonId: string, assignments: Record<string, string>): string | null {
  if (skillId === LIBRARY_SKILL_ID) return "books";
  if (skillId === TRACE) return "trace";
  if (skillId === LANGUAGE_PATH) return `course:${/^path-([^:]+):/.exec(lessonId)?.[1] ?? "km"}`;
  if (skillId.startsWith(LANGUAGE_PATHS)) return `course:${skillId.slice(LANGUAGE_PATHS.length)}`;
  if (skillId === WORD_GUESS) return "game:word";
  if (skillId === REBUS) return "game:rebus";
  const subject = assignments[skillId];
  return subject ? `subject:${subject}` : null;
}

export interface TalentPlace {
  id: string;
  label: string;
}

export interface TalentRow extends TalentPlace {
  answered: number;
  correctFirstTry: number;
  /** Right first try, 0–100. */
  percent: number;
  /** At least TALENT_MIN_ANSWERS answers: the % is drawn in colour rather than grey. */
  sure: boolean;
}

/** One row per place the child has answered something in, in the places' order. */
export function talentRows(days: readonly JournalDay[], places: readonly TalentPlace[], assignments: Record<string, string>): TalentRow[] {
  const totals = new Map<string, { answered: number; right: number }>();
  const add = (place: string | null, answered: number, right: number) => {
    if (!place || answered <= 0) return;
    const total = totals.get(place) ?? { answered: 0, right: 0 };
    total.answered += answered;
    total.right += right;
    totals.set(place, total);
  };
  for (const day of days) {
    for (const lesson of day.lessons) add(placeOfRound(lesson.skillId, lesson.lessonId, assignments), lesson.answered, lesson.correctFirstTry);
    for (const book of day.books) if (book.quiz) add("books", book.quiz.answered, book.quiz.correctFirstTry);
  }
  return places.flatMap((place) => {
    const total = totals.get(place.id);
    if (!total) return [];
    const percent = Math.round((100 * Math.min(total.right, total.answered)) / total.answered);
    return [{ ...place, answered: total.answered, correctFirstTry: total.right, percent, sure: total.answered >= TALENT_MIN_ANSWERS }];
  });
}
