import { getCourseLessons } from "../curriculum";
import type { PlanStep } from "../lib/todayPlan";
import type { Viewer } from "../skills/viewer";

type WorldTarget =
  | { kind: "lesson"; levelNumber: number }
  | { kind: "puzzle" }
  | { kind: "books"; bookId: string }
  | { kind: "trace"; collectionId: string };

/** Resolve against the current viewer, never the first lesson or book in a category. */
export function worldStepTarget(step: PlanStep, viewer?: Viewer): WorldTarget | null {
  if (step.ref) {
    const lesson = getCourseLessons(viewer).find(lesson => lesson.ref === step.ref);
    return lesson ? { kind: "lesson", levelNumber: lesson.levelNumber } : null;
  }
  if (step.kind === "puzzle") return { kind: "puzzle" };
  if (step.bookId) return { kind: "books", bookId: step.bookId };
  if (step.collectionId) return { kind: "trace", collectionId: step.collectionId };
  return null;
}
