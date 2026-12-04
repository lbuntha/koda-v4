/**
 * Stars, best scores, the daily board and how boards grow or shrink.
 *
 * Everything here is local to the device, like the rest of a round's state:
 * a best score is a personal target, not a ranking, so it needs no server.
 */

/** Stars for one board: 3 clean, one off for a full tray, one off for the worked hint. */
export function starsFor(fulls: number, helped: boolean): 1 | 2 | 3 {
  const lost = (fulls > 0 ? 1 : 0) + (helped ? 1 : 0);
  return Math.max(1, 3 - lost) as 1 | 2 | 3;
}

/** 83 seconds as "1:23". */
export const clockText = (seconds: number): string => {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

export interface Best {
  /** Stars across the round's boards. */
  stars: number;
  /** Of how many. */
  of: number;
  /** Seconds across the round. */
  seconds: number;
}

const KEY = "koda.tile-match.best.v1";

function readAll(): Record<string, Best> {
  try {
    const raw = window.localStorage.getItem(KEY);
    const all = raw ? JSON.parse(raw) : {};
    return all && typeof all === "object" ? all : {};
  } catch {
    return {};
  }
}

export function readBest(id: string): Best | null {
  const b = readAll()[id];
  return b && typeof b.stars === "number" && typeof b.seconds === "number" && typeof b.of === "number" ? b : null;
}

/** More stars wins; equal stars, the faster time wins. */
export const better = (a: Best, b: Best | null): boolean =>
  !b || a.stars > b.stars || (a.stars === b.stars && a.seconds < b.seconds);

/** Keep `score` if it beats what is stored. Says whether it did. */
export function saveBest(id: string, score: Best): boolean {
  const all = readAll();
  if (!better(score, all[id] ?? null)) return false;
  all[id] = score;
  // Daily boards leave a key a day; keep only this week's.
  const days = Object.keys(all).filter((k) => k.startsWith("daily:")).sort();
  for (const old of days.slice(0, Math.max(0, days.length - 7))) delete all[old];
  try {
    window.localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    /* Blocked storage: the score still shows this time. */
  }
  return true;
}

/* ---------- the daily board ---------- */

/** Today on this device, as 2026-12-05. Everyone on one day gets one board. */
export function today(now = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

/** A day number, so the daily board steps through a grade's topics in turn. */
export const dayNumber = (date: string): number => Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);

/* ---------- boards that fit the child ---------- */

/**
 * How many groups to add to the next board's size, from how the last one went.
 * A clean board (3 stars) grows the next by one group, up to two more than the
 * lesson's; a hard one (1 star) takes one away. Never below the lesson's size
 * less one.
 */
export function nextStep(step: number, stars: number): number {
  if (stars >= 3) return Math.min(2, step + 1);
  if (stars <= 1) return Math.max(-1, step - 1);
  return step;
}
