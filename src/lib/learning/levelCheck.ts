import { browsingLessonGrade, getSkillLessons, type LearningGrade, type ResolvedLesson } from "../../curriculum";
import { isPracticeLesson } from "../../skills/kit/practice";
import type { Viewer } from "../../skills/viewer";
import { premiumLocked } from "../premiumLessons";

/**
 * The level check a new child does on their first day: which math skill to ask
 * from, and where in it to begin asking.
 *
 * From Grade 2. A child in Pre-K or Grade 1 begins at the beginning, and a
 * check would only stand between them and their first lesson.
 */

/** The math a child in each grade is learning at school, and what to ask from when that is not open. */
const MATH_OF_GRADE: Partial<Record<LearningGrade, readonly string[]>> = {
  2: ["addition", "subtraction"],
  3: ["multiplication", "addition"],
  4: ["division", "multiplication"],
  5: ["fractions", "division"],
  6: ["fractions", "division"],
};

/** Fewer open lessons than this at the child's own grade, and there is nowhere to go up to. */
const ENOUGH = 4;

export interface LevelCheck {
  skillId: string;
  /** The skill's lessons up to the child's own grade: a check never starts a child above it. */
  lessons: ResolvedLesson[];
  /** Asked first: the first lesson of the child's grade. */
  first: number;
}

export function levelCheckFor(grade: LearningGrade, viewer: Viewer): LevelCheck | null {
  for (const skillId of MATH_OF_GRADE[grade] ?? []) {
    const lessons = getSkillLessons(skillId, viewer).filter(
      (lesson) => !isPracticeLesson(lesson) && (browsingLessonGrade(lesson) ?? grade) <= grade && !premiumLocked(lesson),
    );
    const first = lessons.findIndex((lesson) => browsingLessonGrade(lesson) === grade);
    if (first >= 0 && lessons.length - first >= ENOUGH) return { skillId, lessons, first };
  }
  return null;
}
