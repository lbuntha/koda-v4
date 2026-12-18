import { STEP_MINUTES, stepKey } from "../../../lib/todayPlan";
import type { RecommendActivity } from "./types";

/** Follow the platform's order, including welcome-back plans and replacement content. */
export const recommendActivity: RecommendActivity = ({ learner, plan, done }) => {
  if (!learner || !plan?.steps.length) return { status: "no-plan" };

  // A synced completion may arrive before the caller refreshes its per-step flags.
  const finished = plan.steps.map((step, i) => done[i] || Boolean(plan.done?.[stepKey(step)]));
  const progress = { completed: finished.filter(Boolean).length, total: plan.steps.length };
  const next = finished.indexOf(false);
  if (next === -1) return { status: "complete", progress };

  const step = plan.steps[next];
  return {
    status: "next",
    progress,
    activity: {
      id: { learner, day: plan.day, createdAt: plan.createdAt, stepKey: stepKey(step) },
      step,
      minutes: STEP_MINUTES[step.kind],
    },
  };
};
