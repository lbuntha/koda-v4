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
