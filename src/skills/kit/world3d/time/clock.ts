/**
 * SC10-00 · Time of day, from the phone's own clock. A kit tool shared by
 * every 3D place (the City first; Home can use it for its own night).
 *
 * Rule-based and local: no internet, no API. The phase hours live in one table
 * so they can be tuned (or later set by an admin) without touching the scene.
 */

export type DayPhase = "morning" | "day" | "evening" | "night";

/** The hour each phase starts, in local time (17.5 = 17:30). Night runs past midnight into morning. */
export interface PhaseRules {
  morning: number;
  day: number;
  evening: number;
  night: number;
}

export const PHASE_RULES: PhaseRules = { morning: 5, day: 10, evening: 17.5, night: 19.5 };

export function dayPhase(now: Date, rules: PhaseRules = PHASE_RULES): DayPhase {
  const hour = now.getHours() + now.getMinutes() / 60;
  if (hour >= rules.night || hour < rules.morning) return "night";
  if (hour >= rules.evening) return "evening";
  if (hour >= rules.day) return "day";
  return "morning";
}
