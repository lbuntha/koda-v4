import { satisfiedConcepts, type ResolvedLesson } from "./index";
import { challengeDirection, selectChallenge, teachingRound } from "./challenge";
import type { LearningEvent } from "../lib/learning/events";
import { recommendNow } from "../lib/learning/recommend";
import type { DailyLessonChoices } from "../lib/todayPlan";
import { fromTheirStart } from "../lib/mainSkills";
import { buildCatalog } from "../skills/catalog";
import type { Viewer } from "../skills/viewer";

interface DailyLessonInput {
  learner: string;
  viewer: Viewer;
  learnerAge: number | null;
  byRef: ReadonlyMap<string, ResolvedLesson>;
  completedLevels: Record<number, number>;
  preferredSkills: ReadonlySet<string>;
  gradeSkills?: ReadonlySet<string>;
  grade?: number;
  startable(ref: string): boolean;
  history: readonly LearningEvent[];
}

/** Keep each subject's course order. Performance can change which subject
 * leads today, and supply a familiar warm-up if no spaced review is due. */
export function dailyLessonChoices(input: DailyLessonInput): DailyLessonChoices {
  const { learner, viewer, learnerAge, byRef, completedLevels, preferredSkills, gradeSkills, grade, startable, history } = input;
  const completed = new Set<string>();
  for (const lesson of byRef.values()) {
    if (completedLevels[lesson.levelNumber] > 0) completed.add(lesson.ref);
  }
  const satisfied = satisfiedConcepts(completedLevels, viewer);
  const catalog = fromTheirStart(buildCatalog(viewer), { viewer, completedLevels, grade, gradeSkills });
  const picks = recommendNow(
    { ...catalog, lessons: catalog.lessons.filter(l => startable(l.ref)) },
    {
      preferredSkills, gradeSkills, completed, learnerAge, isSatisfied: key => satisfied.has(key),
      // Include each subject's first unfinished lesson even if a review leads.
      limit: catalog.skills.length + 1,
    },
  );
  const heads = new Map<string, string>();
  for (const { lesson } of picks) {
    if (!completed.has(lesson.ref) && !heads.has(lesson.skillId)) heads.set(lesson.skillId, lesson.ref);
  }

  const stretch = new Set<string>();
  const warmups: string[] = [];
  const seen = new Set<string>();
  // A newer mixed result cancels an older streak for the same concept.
  for (let i = history.length - 1; learnerAge != null && i >= 0; i--) {
    const event = history[i];
    if (!teachingRound(event) || event.learnerId !== learner) continue;
    const key = `${event.skillId}/${event.conceptKey}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const current = byRef.get(`${event.skillId}/${event.lessonId}`);
    if (!current || current.conceptKey !== event.conceptKey || !completed.has(current.ref)) continue;
    const direction = challengeDirection(event, history);
    if (!direction) continue;
    const target = selectChallenge(current, direction, completedLevels, viewer)?.lesson;
    if (!target || !startable(target.ref)) continue;
    if (direction === "warmup") warmups.push(target.ref);
    else if (heads.get(target.skillId) === target.ref) stretch.add(target.ref);
  }

  const preferred = (ref: string) => preferredSkills.has(ref.split("/")[0]);
  // Stable sort keeps the recommender's order within each priority.
  const rank = (ref: string) => Number(!preferred(ref)) * 2 + Number(!stretch.has(ref));
  return {
    warmup: warmups.find(preferred) ?? warmups[0],
    forward: stretch.size ? [...heads.values()].sort((a, b) => rank(a) - rank(b)) : [...heads.values()],
  };
}
