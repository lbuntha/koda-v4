/** A learning grade in words: "Pre-K" for 0, "Grade 3" for 3. The one place that decides. */
export const gradeName = (t: (key: string, vars?: Record<string, string | number>) => string, grade: number): string =>
  grade === 0 ? t("ages.preK") : t("ages.grade", { grade });
