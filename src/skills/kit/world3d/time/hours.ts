/**
 * SC10-02 · Opening hours for places in a 3D world. A kit tool, rule-based on
 * the phone's clock. A place with no hours is always open: learning places
 * never get hours, so the plan is never blocked (the City's own test checks it).
 */

/** Local hours (19.5 = 19:30). `close` before `open` runs past midnight. */
export interface OpenHours {
  open: number;
  close: number;
}

const hourOf = (now: Date) => now.getHours() + now.getMinutes() / 60;

export function openNow(hours: OpenHours | undefined, now: Date): boolean {
  if (!hours) return true;
  const h = hourOf(now);
  return hours.open <= hours.close ? h >= hours.open && h < hours.close : h >= hours.open || h < hours.close;
}

/** When a closed place opens next, as a Date on the phone's clock (today or tomorrow). */
export function opensAt(hours: OpenHours, now: Date): Date {
  const at = new Date(now);
  at.setHours(Math.floor(hours.open), Math.round((hours.open % 1) * 60), 0, 0);
  if (at <= now) at.setDate(at.getDate() + 1);
  return at;
}
