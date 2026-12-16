import type { LearningEvent, LessonCompletedEvent, LessonAbandonedEvent } from "./learning/events";
import type { TodayPlan } from "./todayPlan";
import { teachingBandFor, type TeachingBand } from "../skills/kit/teaching";

type Round = LessonCompletedEvent | LessonAbandonedEvent;
type Moment = "welcome" | "resume" | "returned" | "improved" | "supported" | "finished";
export interface CompanionMoment {
  kind: Moment;
  band: TeachingBand;
}

/** Recognise observable effort. Never infer feelings, compare children, or read conversation text. */
export function companionMoment(input: {
  learner: string;
  today: string;
  age: number | null;
  plan: TodayPlan | null;
  done: readonly boolean[];
  history: readonly LearningEvent[];
}): CompanionMoment | null {
  const { learner, today, plan, done, history } = input;
  if (!learner || !plan?.steps.length || plan.day !== today) return null;
  const moment = (kind: Moment): CompanionMoment => ({ kind, band: teachingBandFor(input.age ?? undefined) ?? "guided" });
  if (plan.steps.every((_, i) => done[i])) return moment("finished");

  // The log may contain events pulled out of order. Compare only the same lesson.
  const cutoff = Date.parse(today) - 14 * 86400000;
  let latest: Round | undefined;
  let previous: Round | undefined;
  const newer = (a: Round, b: Round) => a.ts > b.ts || (a.ts === b.ts && a.seq > b.seq);
  const eligible = (e: LearningEvent): e is Round =>
    (e.type === "lesson_completed" || e.type === "lesson_abandoned") &&
    e.learnerId === learner && e.entry !== "preview" && Boolean(e.skillId && e.lessonId);
  for (const event of history) {
    if (!eligible(event) || event.localDay !== today) continue;
    if (!latest || newer(event, latest)) latest = event;
  }
  if (!latest) {
    if (done.some(Boolean)) return null;
    if (plan.welcomeBack) return moment("welcome");
    return plan.steps[0].kind === "continue" ? moment("resume") : null;
  }
  if (latest.type === "lesson_abandoned") {
    const ref = `${latest.skillId}/${latest.lessonId}`;
    return plan.steps.some((step, i) => !done[i] && step.ref === ref) ? moment("resume") : null;
  }
  if (latest.questionsAnswered <= 0) return null;
  for (const event of history) {
    if (!eligible(event) || event.skillId !== latest.skillId || event.lessonId !== latest.lessonId ||
        !newer(latest, event) || !(Date.parse(event.localDay) >= cutoff) || event.localDay > today) continue;
    if (!previous || newer(event, previous)) previous = event;
  }
  if (previous?.type === "lesson_abandoned") return moment("returned");
  if (previous && previous.questionsAnswered === latest.questionsAnswered &&
      latest.correctFirstTry > previous.correctFirstTry) return moment("improved");
  return latest.supportsUsed > 0 ? moment("supported") : null;
}
