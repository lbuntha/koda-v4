import { reminderOn, studyDay, type ChildSettings } from "./childSettings";

/**
 * "Study time!" on the child's own device: the parent's reminder, kept in the
 * child's settings, so it works without internet.
 */
export const CALL_AGAIN_MINUTES = 10;

const keyFor = (learner: string): string => `koda.studyCall.${learner}`;

/** Whether it is study time now: a chosen day, at or after the hour, nothing studied yet, and not put off. */
export function studyCallDue(input: { settings: ChildSettings; now: Date; studied: boolean; quietUntil: number }): boolean {
  const { settings, now, studied, quietUntil } = input;
  const hour = studyDay(settings, now).reminderHour;
  return !studied && typeof hour === "number" && reminderOn(settings, now) && now.getHours() >= hour && now.getTime() >= quietUntil;
}

export function quietUntil(learner: string): number {
  try {
    return Number(localStorage.getItem(keyFor(learner))) || 0;
  } catch {
    return 0;
  }
}

export function putOff(learner: string, until: number): void {
  try {
    localStorage.setItem(keyFor(learner), String(until));
  } catch {
    // Without storage it is asked again on the next visit.
  }
}
