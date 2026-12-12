/**
 * Skills with a 3D twin on the Math Visual Kit: the same lessons, same ids and
 * concepts, taught in 3D. A lesson that exists in both offers "Play in 3D".
 * Add a line when a skill gets its 3D version (e.g. addition: "addition-adventure").
 */
export const VISUAL_TWINS: Readonly<Record<string, string>> = {
  counting: "counting-adventure",
};

interface CourseLessonRef {
  skillId: string;
  id: string;
  levelNumber: number;
}

/** The 3D version of `lesson` in this learner's course, if one is built and visible. */
export function visualTwin<L extends CourseLessonRef>(lesson: CourseLessonRef, course: readonly L[]): L | undefined {
  const twinSkill = VISUAL_TWINS[lesson.skillId];
  if (!twinSkill) return undefined;
  return course.find((l) => l.skillId === twinSkill && l.id === lesson.id);
}
