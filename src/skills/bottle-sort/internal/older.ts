import { activeLearnerId } from "../../../lib/learning/learningLog";
import { readLearningGrade } from "../../../lib/learningGrade";
import lessonsJson from "../lessons.json";

const bands = new Map(lessonsJson.lessons.map((l) => [l.id, l.ageBand]));

/**
 * Whether this child is on the older side for the lesson, so its racks start in
 * the harder half of the lesson's range. No grade chosen: no.
 */
export function olderFor(lessonId: string | undefined): boolean {
  const band = lessonId ? bands.get(lessonId) : undefined;
  const grade = readLearningGrade(activeLearnerId());
  if (!band || grade === null) return false;
  return grade + 5 > (band[0] + band[1]) / 2;
}
