/**
 * How long a child has really been reading: runs while they are here, stops
 * while the app is hidden. Pure (the caller says what time it is), so it is
 * exact to test. Like the focus timer, it pays nothing: reading does.
 */
export interface Stopwatch {
  /** Time counted before it last started running (ms). */
  banked: number;
  /** When it started running, or null while stopped. */
  since: number | null;
}

export const startWatch = (now: number): Stopwatch => ({ banked: 0, since: now });
export const readFor = (w: Stopwatch, now: number): number => w.banked + (w.since === null ? 0 : Math.max(0, now - w.since));
export const stopWatch = (w: Stopwatch, now: number): Stopwatch => ({ banked: readFor(w, now), since: null });
export const runWatch = (w: Stopwatch, now: number): Stopwatch => (w.since === null ? { ...w, since: now } : w);

/** Whole minutes to tell a child: never "0 minutes". */
export const minutesOf = (ms: number): number => Math.max(1, Math.round(ms / 60_000));

/** "4:59", with each language's own digits. */
export const clockText = (seconds: number, digits: (value: number) => string): string =>
  `${digits(Math.floor(seconds / 60))}:${digits(seconds % 60).padStart(2, digits(0))}`;
