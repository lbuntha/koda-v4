/**
 * How a grade is named and pictured. The one place that decides: every page,
 * studio and report asks here (or uses `UIGradeIcon` / `UIGradeBadge`), so a
 * grade never has two names or two pictures. 0 is Pre-K.
 */
type T = (key: string, vars?: Record<string, string | number>) => string;

/** "Pre-K" for 0, "Grade 3" for 3. */
export const gradeName = (t: T, grade: number): string => (grade === 0 ? t("ages.preK") : t("ages.grade", { grade }));

/** "Pre-K – Grade 2", or one name when both are the same. */
export const gradesName = (t: T, first: number, last: number): string =>
  first === last ? gradeName(t, first) : `${gradeName(t, first)} – ${gradeName(t, last)}`;

/** Its picture; `null` is every grade. Made by `scripts/prek-pictures`, and kept for offline play. */
export const gradePicture = (grade: number | null): string => `/grades/grade-${grade ?? "all"}.webp`;
