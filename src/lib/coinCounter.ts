/**
 * The shape of one device's coin record, and how two copies of it join.
 * Pure, so the sync table (`sync/kinds.ts`) can use it without importing the
 * ledger. See `coinLedger.ts`.
 */

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

/** Days of per-day coins kept: today's cap only needs today, a week is plenty. */
export const COIN_DAYS_KEPT = 35;
export const COIN_HISTORY_KEPT = 30;
/** A `paid` value that never expires (welcome gift, a badge's prize). */
export const FOREVER = "*";

export interface CoinEntry {
  /** ISO time. */
  at: string;
  /** Plus when earned, minus when spent. */
  coins: number;
  /** What paid it: "round", "book", "welcome", "firstRound", "planDone", … */
  why: string;
  /** What it was for, e.g. "addition/l3" or a book id; the UI names it. */
  ref?: string;
  stars?: number;
}

export interface CoinCounter {
  earned: number;
  spent: number;
  days: Record<string, number>;
  /** Bonus key → the day it was paid, or `FOREVER`. */
  paid: Record<string, string>;
  history: CoinEntry[];
}

/** Any stored shape, made safe to add up. */
export const cleanCounter = (raw: Partial<CoinCounter> | null | undefined): CoinCounter => {
  const days: Record<string, number> = {};
  for (const [d, v] of Object.entries(raw?.days ?? {})) if (num(v) > 0) days[d] = num(v);
  const paid: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw?.paid ?? {})) if (typeof v === "string") paid[k] = v;
  const history = Array.isArray(raw?.history)
    ? raw.history.filter((e): e is CoinEntry => !!e && typeof e.at === "string" && typeof e.coins === "number")
    : [];
  return { earned: num(raw?.earned), spent: num(raw?.spent), days, paid, history };
};

/** Drop old days and expired once-only keys, keep the newest history. */
export const trimCounter = (c: CoinCounter): CoinCounter => {
  const keepDays = Object.keys(c.days).sort().slice(-COIN_DAYS_KEPT);
  const oldest = keepDays[0] ?? "";
  return {
    ...c,
    days: Object.fromEntries(keepDays.map((d) => [d, c.days[d]])),
    paid: Object.fromEntries(Object.entries(c.paid).filter(([, d]) => d === FOREVER || d >= oldest)),
    history: [...c.history].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, COIN_HISTORY_KEPT),
  };
};

/**
 * Two copies of one device's record. Only that device writes it, so every
 * figure only grows: take the larger, join the bonuses, and keep the history of
 * the copy that has seen more.
 */
export const mergeCoinCounters = (a: Partial<CoinCounter>, b: Partial<CoinCounter>): CoinCounter => {
  const x = cleanCounter(a);
  const y = cleanCounter(b);
  const days = { ...x.days };
  for (const [d, v] of Object.entries(y.days)) days[d] = Math.max(days[d] ?? 0, v);
  const newer = y.earned + y.spent > x.earned + x.spent ? y : x;
  return trimCounter({
    earned: Math.max(x.earned, y.earned),
    spent: Math.max(x.spent, y.spent),
    days,
    paid: { ...x.paid, ...y.paid },
    history: newer.history,
  });
};

