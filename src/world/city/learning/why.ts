import { dueTopics, type ReviewStore } from "../../../lib/learning/review";
import type { PlanStep } from "../../../lib/todayPlan";
import type { GrowthBook } from "./growth";

/**
 * SC9-01 · Why this step, from the child's own records.
 *
 * Returns the evidence behind a plan step, or null when there is none to show —
 * then the card keeps its plain sentence. It never claims more than the records
 * hold: a review is "due" only if the review list has it due today, otherwise
 * the plan put it there as a warm-up.
 */
export type Why =
  | { id: "dueReview"; daysAgo: number }
  | { id: "warmUp" }
  | { id: "fix"; daysAgo: number }
  | { id: "read"; pages: number };

const daysBetween = (from: string, to: string): number =>
  Math.max(0, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000));

export function whyFor({ step, review, books, today }: {
  step: Readonly<PlanStep>;
  review: ReviewStore;
  /** This week's books, from growthFor. */
  books: readonly GrowthBook[];
  today: string;
}): Why | null {
  if (step.kind === "review") {
    const due = dueTopics(review, today).find((t) => `${t.skillId}/${t.lessonId}` === step.ref);
    return due ? { id: "dueReview", daysAgo: daysBetween(due.lastDay, today) } : { id: "warmUp" };
  }
  if (step.kind === "fix") {
    const mistake = step.ref ? review.mistakes[step.ref] : undefined;
    return mistake ? { id: "fix", daysAgo: daysBetween(mistake.lastWrongDay, today) } : null;
  }
  if (step.kind === "read") {
    const book = books.find((b) => b.bookId === step.bookId);
    return book && !book.finished && book.pages > 0 ? { id: "read", pages: book.pages } : null;
  }
  return null;
}
