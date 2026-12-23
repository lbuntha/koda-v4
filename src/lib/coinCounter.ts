/**
 * The shape of one device's coin record, and how two copies of it join.
 * Pure, so the sync table (`sync/kinds.ts`) can use it without importing the
 * ledger. See `coinLedger.ts`.
 */

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

/** Days of per-day coins kept: today's cap only needs today, a week is plenty. */
export const COIN_DAYS_KEPT = 35;
export const COIN_HISTORY_KEPT = 30;
/** Most use keys kept (freezes used up): years of them, and still small. */
export const COIN_USES_KEPT = 400;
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

/** What a child is wearing for one kind of shop item, and since when. */
export interface Worn {
  id: string;
  /** ISO time; the newest choice wins across devices. */
  at: string;
}

export interface CoinCounter {
  /** Immutable server grant. Only read from the learner's :shop record. */
  starter?: { version: number; legacy?: boolean; items: import("./shop").ShopItem[] };
  earned: number;
  spent: number;
  days: Record<string, number>;
  /** Bonus key → the day it was paid, or `FOREVER`. */
  paid: Record<string, string>;
  history: CoinEntry[];
  /** Shop item → how many this device bought. Only grows. */
  items: Record<string, number>;
  /** Use key (e.g. `freeze:2026-12-04`) → the day it was used. Only grows. */
  used: Record<string, string>;
  /** Item kind → the item worn. Not a count: the newest choice wins. */
  equipped: Record<string, Worn>;
  /** Server record only: shop item → buys paid in coins (a buddy's gift is not). */
  bought?: Record<string, number>;
  /** Server record only: collection → when its finishing gift was paid. */
  gifts?: Record<string, string>;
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
  const items: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw?.items ?? {})) if (Math.round(num(v)) > 0) items[k] = Math.round(num(v));
  const used: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw?.used ?? {})) if (typeof v === "string") used[k] = v;
  const equipped: Record<string, Worn> = {};
  for (const [k, v] of Object.entries(raw?.equipped ?? {})) {
    if (v && typeof v === "object" && typeof (v as Worn).id === "string" && typeof (v as Worn).at === "string") {
      equipped[k] = { id: (v as Worn).id, at: (v as Worn).at };
    }
  }
  const bought: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw?.bought ?? {})) if (Math.round(num(v)) > 0) bought[k] = Math.round(num(v));
  const gifts: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw?.gifts ?? {})) if (typeof v === "string") gifts[k] = v;
  return {
    ...(Array.isArray(raw?.starter?.items) ? { starter: raw.starter } : {}),
    earned: num(raw?.earned),
    spent: num(raw?.spent),
    days,
    paid,
    history,
    items,
    used,
    equipped,
    ...(Object.keys(bought).length ? { bought } : {}),
    ...(Object.keys(gifts).length ? { gifts } : {}),
  };
};

/** The newer of two worn choices for each kind. */
export const newestWorn = (a: Record<string, Worn>, b: Record<string, Worn>): Record<string, Worn> => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) if (!out[k] || v.at > out[k].at) out[k] = v;
  return out;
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
    used: Object.fromEntries(Object.entries(c.used).sort(([, x], [, y]) => (x < y ? 1 : -1)).slice(0, COIN_USES_KEPT)),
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
  const items = { ...x.items };
  for (const [k, v] of Object.entries(y.items)) items[k] = Math.max(items[k] ?? 0, v);
  const bought = { ...x.bought };
  for (const [k, v] of Object.entries(y.bought ?? {})) bought[k] = Math.max(bought[k] ?? 0, v);
  const gifts = { ...x.gifts, ...y.gifts };
  return trimCounter({
    ...(y.starter || x.starter ? { starter: y.starter ?? x.starter } : {}),
    ...(Object.keys(bought).length ? { bought } : {}),
    ...(Object.keys(gifts).length ? { gifts } : {}),
    items,
    used: { ...x.used, ...y.used },
    equipped: newestWorn(x.equipped, y.equipped),
    earned: Math.max(x.earned, y.earned),
    spent: Math.max(x.spent, y.spent),
    days,
    paid: { ...x.paid, ...y.paid },
    history: newer.history,
  });
};

