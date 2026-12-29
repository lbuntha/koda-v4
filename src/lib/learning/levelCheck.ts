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

/** The skills a few right and wrong answers can place a child in. */
const CHECKED = new Set(Object.values(MATH_OF_GRADE).flat());

/** The math a grade leads with, for anything that lists its main subjects. */
export const leadMath = (grade: number): readonly string[] => MATH_OF_GRADE[grade as LearningGrade] ?? [];

/** `chosen` is the skill a parent put first: asked about when it can be, and no check at all when it cannot. */
export function levelCheckFor(grade: LearningGrade, viewer: Viewer, chosen?: string): LevelCheck | null {
  if (chosen && !CHECKED.has(chosen)) return null;
  const math = MATH_OF_GRADE[grade] ?? [];
  for (const skillId of chosen && math.length ? [chosen, ...math] : math) {
    const lessons = getSkillLessons(skillId, viewer).filter(
      (lesson) => !isPracticeLesson(lesson) && (browsingLessonGrade(lesson) ?? grade) <= grade && !premiumLocked(lesson),
    );
    const first = lessons.findIndex((lesson) => browsingLessonGrade(lesson) === grade);
    if (first >= 0 && lessons.length - first >= ENOUGH) return { skillId, lessons, first };
  }
  return null;
}
