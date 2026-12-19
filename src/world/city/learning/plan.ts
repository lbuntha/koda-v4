import { STEP_MINUTES, stepKey, type TodayPlan } from "../../../lib/todayPlan";
import type { LearningActivity, RecommendActivity } from "./types";

export function selectActivity(learner: string, plan: TodayPlan, step: LearningActivity["step"]): LearningActivity {
  return {
    id: { learner, day: plan.day, createdAt: plan.createdAt, stepKey: stepKey(step) },
    step,
    minutes: STEP_MINUTES[step.kind],
  };
}

/** Follow the platform's order, including welcome-back plans and replacement content. */
export const recommendActivity: RecommendActivity = ({ learner, plan, done }) => {
  if (!learner || !plan?.steps.length) return { status: "no-plan" };

  // A synced completion may arrive before the caller refreshes its per-step flags.
  const finished = plan.steps.map((step, i) => done[i] || Boolean(plan.done?.[stepKey(step)]));
  const progress = { completed: finished.filter(Boolean).length, total: plan.steps.length };
  const next = finished.indexOf(false);
  if (next === -1) return { status: "complete", progress };

  return { status: "next", progress, activity: selectActivity(learner, plan, plan.steps[next]) };
};
