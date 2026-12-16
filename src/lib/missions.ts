import type { Interest } from "./interests";
import { STEP_MINUTES, type TodayPlan } from "./todayPlan";

/** Keep the adaptive plan and its completion keys intact across all three views.
 * Prefer the first unfinished task that fits. Estimates guide the child, while
 * the parent's study gate decides whether a round can start. */
export function dailyMission(plan: TodayPlan, done: readonly boolean[], interests: readonly Interest[] | null,
  gate: { closed: boolean; left: number | null }) {
  const first = plan.steps.findIndex((_, i) => !done[i]);
  const { left } = gate;
  const paused = gate.closed || left === 0;
  const fits = left === null ? first : plan.steps.findIndex((step, i) => !done[i] && STEP_MINUTES[step.kind] <= left);
  const next = fits < 0 ? first : fits;
  const dayNumber = Math.floor(Date.parse(plan.day) / 86400000);
  const theme = interests?.length ? interests[dayNumber % interests.length] : "default";
  return { next, paused, theme };
}

export type DailyMission = ReturnType<typeof dailyMission>;
