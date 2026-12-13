/**
 * The focus corner's timer: pure, so it can be saved and tested. Time counts
 * only while the child is here; leaving the app pauses it. Focus pays no coins.
 */
export type FocusMinutes = 5 | 10 | 15;

export interface FocusState {
  minutes: FocusMinutes;
  /** Time left when it last stopped running (ms). */
  left: number;
  /** When it started running again, or null while paused. */
  since: number | null;
}

export const FOCUS_CHOICES: readonly FocusMinutes[] = [5, 10, 15];

export const startFocus = (minutes: FocusMinutes, now: number): FocusState => ({ minutes, left: minutes * 60_000, since: now });

export const focusLeft = (s: FocusState, now: number): number => Math.max(0, s.left - (s.since === null ? 0 : now - s.since));

export const pauseFocus = (s: FocusState, now: number): FocusState => (s.since === null ? s : { ...s, left: focusLeft(s, now), since: null });

export const resumeFocus = (s: FocusState, now: number): FocusState => (s.since === null ? { ...s, since: now } : s);

export const focusDone = (s: FocusState, now: number): boolean => focusLeft(s, now) === 0;
