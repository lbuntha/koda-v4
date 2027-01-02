/**
 * How a grade is named and pictured. The one place that decides: every page,
 * studio and report asks here (or uses `UIGradeIcon` / `UIGradeBadge`), so a
 * grade never has two names or two pictures.
 *
 * A grade is its age less five, so the two years before Grade 1 count down:
 * 0 is Kindergarten (age 5) and -1 is Pre-K (age 4).
 */
export const PRE_K = -1;
export const KINDERGARTEN = 0;

/**
 * The grades a child can be in. Kept here, not with the course: a skill may read
 * a child's grade, and the course lists the skills, so asking the course would
 * be a circle of imports that can hand over a half-loaded file.
 */
export const LEARNING_GRADES = [-1, 0, 1, 2, 3, 4, 5, 6] as const;
export type LearningGrade = (typeof LEARNING_GRADES)[number];

export function isLearningGrade(value: unknown): value is LearningGrade {
  return LEARNING_GRADES.some((grade) => grade === value);
}

export function learningGradeForAge(age: number): LearningGrade {
  return Math.min(6, Math.max(PRE_K, Math.floor(age) - 5)) as LearningGrade;
}

type T = (key: string, vars?: Record<string, string | number>) => string;

/** "Pre-K", "Kindergarten", then "Grade 3" for 3. */
export const gradeName = (t: T, grade: number): string =>
  grade <= PRE_K ? t("ages.preK") : grade === KINDERGARTEN ? t("ages.kindergarten") : t("ages.grade", { grade });

/**
 * "Math Builders · Kindergarten". One course name runs through every grade, so
 * wherever the grade is not already on screen it is said beside the name. A
 * skill that spans grades has no `grade`, and keeps its bare name.
 */
export const withGrade = (t: T, name: string, grade: number | undefined): string =>
  grade === undefined ? name : name ? `${name} · ${gradeName(t, grade)}` : gradeName(t, grade);

/** "Pre-K – Grade 2", or one name when both are the same. */
export const gradesName = (t: T, first: number, last: number): string =>
  first === last ? gradeName(t, first) : `${gradeName(t, first)} – ${gradeName(t, last)}`;

/** Its picture; `null` is every grade. Made by `scripts/prek-pictures`, and kept for offline play. */
export const gradePicture = (grade: number | null): string =>
  `/grades/grade-${grade === null ? "all" : grade <= PRE_K ? "pre-k" : grade === KINDERGARTEN ? "k" : grade}.webp`;
