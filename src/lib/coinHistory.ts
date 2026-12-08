/**
 * A child's coin history as the coins screen shows it: newest first, grouped
 * by the child's own day (Today, Yesterday, then dates), each day with its
 * total, and cut to a number of rows so a long history stays short. Pure.
 */
import type { CoinEntry } from "./coinLedger";
import { localDayOf } from "./learning/learningLog";

export type CoinFilter = "all" | "earned" | "spent";

export interface CoinDay {
  /** `YYYY-MM-DD` on the child's clock. */
  day: string;
  entries: CoinEntry[];
  /** What the day's shown rows add up to (spending is negative). */
  net: number;
}

const keeps = (filter: CoinFilter) => (e: CoinEntry) => (filter === "all" ? e.coins !== 0 : filter === "earned" ? e.coins > 0 : e.coins < 0);

/** Groups entries by day, newest day and newest entry first. */
export function coinDays(entries: readonly CoinEntry[], filter: CoinFilter = "all"): CoinDay[] {
  const sorted = entries.filter(keeps(filter)).sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  const days: CoinDay[] = [];
  for (const e of sorted) {
    const day = localDayOf(new Date(e.at));
    let group = days[days.length - 1];
    if (!group || group.day !== day) {
      group = { day, entries: [], net: 0 };
      days.push(group);
    }
    group.entries.push(e);
    group.net += e.coins;
  }
  return days;
}

/** The first `rows` entries, still grouped (a day may be cut short; its total stays the whole day's). */
export function firstRows(days: readonly CoinDay[], rows: number): CoinDay[] {
  const out: CoinDay[] = [];
  let left = rows;
  for (const d of days) {
    if (left <= 0) break;
    out.push(d.entries.length <= left ? d : { ...d, entries: d.entries.slice(0, left) });
    left -= d.entries.length;
  }
  return out;
}

export const rowCount = (days: readonly CoinDay[]): number => days.reduce((n, d) => n + d.entries.length, 0);

/** "today", "yesterday", or null for an older day (shown as a date). */
export function relativeDay(day: string, now: Date = new Date()): "today" | "yesterday" | null {
  if (day === localDayOf(now)) return "today";
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  return day === localDayOf(y) ? "yesterday" : null;
}

/** A round's or group round's reference (`skill/lesson`), split. */
export function lessonRef(ref: string | undefined): { skillId: string; lessonId: string } | null {
  if (!ref) return null;
  const at = ref.indexOf("/");
  return at > 0 ? { skillId: ref.slice(0, at), lessonId: ref.slice(at + 1) } : null;
}
