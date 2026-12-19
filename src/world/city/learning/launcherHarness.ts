/** Test-only inputs for the current plan screens and the SC1-05 adapter. */
import { vi } from "vitest";
import type { LearningEvent, LessonCompletedEvent } from "../../../lib/learning/events";
import { stepDoneAnywhere, type PlanStep } from "../../../lib/todayPlan";
import { exampleSnapshot } from "./fixtures";

// Record every attempt so duplicate launches remain visible to the caller.
export const fakeLauncher = () => vi.fn<(step: PlanStep) => void>();

export const reviewFinished: LessonCompletedEvent = {
  id: "review-1", sessionId: "session-1", seq: 1, type: "lesson_completed",
  learnerId: "example-learner", localDay: "2026-12-18", tzOffsetMinutes: 0,
  ts: "2026-12-18T02:05:00Z", skillId: "addition", lessonId: "count-on",
  activityId: "practice", conceptKey: "count-on", questionsAnswered: 4,
  correctFirstTry: 4, firstTryAccuracy: 1, medianResponseMs: 2000,
  supportsUsed: 0, durationMs: 12000,
};

export function journey(events: readonly LearningEvent[] = []) {
  const { learner, plan } = exampleSnapshot();
  if (!plan) throw new Error("The review and reading fixture requires a plan");
  const done = plan.steps.map(step => stepDoneAnywhere(step, plan, events, learner));
  return { learner, plan, done };
}
