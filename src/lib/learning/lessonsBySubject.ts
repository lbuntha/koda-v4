import type { SubjectCatalog } from "../subjects";

export interface LessonCounts {
  /** Every finished lesson. */
  total: number;
  /** Finished lessons by subject id; only subjects with at least one. */
  bySubject: ReadonlyMap<string, number>;
  /** Finished lessons of a skill in no subject, or no longer in the course. */
  other: number;
}

/** What the child has finished, by subject. A lesson counts once, however often it was played. */
export function lessonsBySubject(
  completed: Readonly<Record<number, number>>,
  course: readonly { levelNumber: number; skillId: string }[],
  assignments: SubjectCatalog["assignments"],
): LessonCounts {
  const skillOf = new Map(course.map((lesson) => [lesson.levelNumber, lesson.skillId]));
  const bySubject = new Map<string, number>();
  let total = 0;
  let other = 0;
  for (const [level, stars] of Object.entries(completed)) {
    if (!(stars > 0)) continue;
    total += 1;
    const subject = assignments[skillOf.get(Number(level)) ?? ""];
    if (subject) bySubject.set(subject, (bySubject.get(subject) ?? 0) + 1);
    else other += 1;
  }
  return { total, bySubject, other };
}
