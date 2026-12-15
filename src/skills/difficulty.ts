/** Compare challenge within a concept. Practice mode and age are separate axes. */
export const LESSON_DIFFICULTY = {
  Easy: 1,
  Medium: 2,
  Hard: 3,
  Advanced: 4,
  Expert: 5,
} as const;

export type LessonDifficulty = keyof typeof LESSON_DIFFICULTY;

/** Unrated external or draft content has no safe default challenge. */
export function difficultyLevel(label: unknown) {
  if (typeof label !== "string" || !Object.hasOwn(LESSON_DIFFICULTY, label)) return undefined;
  return LESSON_DIFFICULTY[label as LessonDifficulty];
}
