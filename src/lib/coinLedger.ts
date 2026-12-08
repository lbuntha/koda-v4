import { useCallback, useSyncExternalStore } from "react";
import { learnerId as deviceId, localDayOf } from "./learning/learningLog";
import { SyncEngine, storageKeyFor } from "./sync";
import { COIN_HISTORY_KEPT, FOREVER, mergeCoinCounters, cleanCounter, newestWorn, trimCounter, type CoinCounter, type CoinEntry, type Worn } from "./coinCounter";

export { COIN_HISTORY_KEPT, FOREVER, mergeCoinCounters, type CoinCounter, type CoinEntry, type Worn } from "./coinCounter";

/** Why a purchase was refused; `null` when it went through. */
export type BuyRefusal = "short" | "owned" | "full" | "free" | "offline" | "failed";

/**
 * A child's coin wallet: one grow-only record per device, like `xpLedger.ts`.
 *
 * Every device keeps its own record for each child and only ever raises its
 * figures, so two phones playing offline add up instead of cancelling. A
 * child's balance is
 *
 *     Σ every device's `earned` − Σ every device's `spent`
 *
 * There is nothing to set up: a child with no record has a wallet at 0, and the
 * first coin earned writes this device's record (design: docs/superpowers/specs/
 * 2026-12-07-gamification-design.md, "Coin wallet").
 *
 * `days` holds the coins that count against the daily cap (rounds and books),
 * `paid` the once-only bonuses already given, and `history` the last entries,
 * so a child and a parent can see why the balance is what it is.
 */

const COUNTER = "koda_coin_device_v1";
export interface CoinEarning {
  coins: number;
  why: string;
  ref?: string;
  stars?: number;
  /** Counted against the day's cap; the rest of `coins` is not paid. */
  cap?: number;
  /** Paid once only, across every device this one has heard from. */
  once?: string;
  /** `once` never expires (otherwise it is forgotten after `COIN_DAYS_KEPT`). */
  forever?: boolean;
  day?: string;
  at?: Date;
}

const listeners = new Set<() => void>();

const readJson = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

const counterKey = (learner: string): string => `${learner}:${deviceId}`;

const counters = (learner: string): CoinCounter[] => {
  const prefix = `${COUNTER}__${learner}:`;
  const out: CoinCounter[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) out.push(cleanCounter(readJson<CoinCounter>(key)));
    }
  } catch {
    /* unreadable store: no coins */
  }
  return out;
};

const own = (learner: string): CoinCounter => cleanCounter(readJson<CoinCounter>(storageKeyFor("coinDevice", counterKey(learner))!));

const save = (learner: string, c: CoinCounter): void => {
  const body = trimCounter(c);
  try {
    localStorage.setItem(storageKeyFor("coinDevice", counterKey(learner))!, JSON.stringify(body));
  } catch {
    /* a full store must not take a round down */
  }
  SyncEngine.recordDoc("coinDevice", counterKey(learner), body as unknown as Record<string, unknown>, {
    learnerId: learner === deviceId ? null : learner,
  });
  listeners.forEach((fn) => fn());
};

export const CoinLedger = {
  /** What the child can spend: never shown below 0. */
  balance(learner: string): number {
    const all = counters(learner);
    const earned = all.reduce((s, c) => s + c.earned, 0);
    const spent = all.reduce((s, c) => s + c.spent, 0);
    return Math.max(0, earned - spent);
  },

  /** Coins earned on `day` that count against the cap, on every device. */
  cappedOn(learner: string, day: string = localDayOf(new Date())): number {
    return counters(learner).reduce((s, c) => s + num(c.days[day]), 0);
  },

  hasPaid(learner: string, once: string): boolean {
    return counters(learner).some((c) => once in c.paid);
  },

  /** Newest first, across every device this one has heard from. */
  history(learner: string, limit = COIN_HISTORY_KEPT): CoinEntry[] {
    return counters(learner)
      .flatMap((c) => c.history)
      .sort((a, b) => (a.at < b.at ? 1 : -1))
      .slice(0, limit);
  },

  /** Pay coins on this device. Returns what was actually paid (0 if nothing). */
  earn(learner: string, e: CoinEarning): number {
    const day = e.day ?? localDayOf(e.at ?? new Date());
    if (e.once && this.hasPaid(learner, e.once)) return 0;
    let coins = Math.round(num(e.coins));
    if (e.cap !== undefined) coins = Math.min(coins, Math.max(0, e.cap - this.cappedOn(learner, day)));
    if (coins <= 0) return 0;
    const c = own(learner);
    c.earned += coins;
    if (e.cap !== undefined) c.days[day] = num(c.days[day]) + coins;
    if (e.once) c.paid[e.once] = e.forever ? FOREVER : day;
    c.history.push({
      at: (e.at ?? new Date()).toISOString(),
      coins,
      why: e.why,
      ...(e.ref ? { ref: e.ref } : {}),
      ...(e.stars ? { stars: e.stars } : {}),
    });
    save(learner, c);
    return coins;
  },

  /** Note once-only keys as given without paying (badges a child had before coins). */
  markPaid(learner: string, keys: readonly string[], forever = true): void {
    const fresh = keys.filter((k) => !this.hasPaid(learner, k));
    if (!fresh.length) return;
    const c = own(learner);
    const day = localDayOf(new Date());
    for (const k of fresh) c.paid[k] = forever ? FOREVER : day;
    save(learner, c);
  },

  /** Take coins on this device. False, and nothing taken, when the balance is short. */
  spend(learner: string, coins: number, why: string, ref?: string): boolean {
    const n = Math.round(num(coins));
    if (n <= 0 || this.balance(learner) < n) return false;
    const c = own(learner);
    c.spent += n;
    c.history.push({ at: new Date().toISOString(), coins: -n, why, ...(ref ? { ref } : {}) });
    save(learner, c);
    return true;
  },

  /** How many of a shop item the child has bought, on every device. */
  bought(learner: string, item: string): number {
    return counters(learner).reduce((s, c) => s + (c.items[item] ?? 0), 0);
  },

  /** Use keys (e.g. `freeze:2026-12-04`) starting with `prefix`, on every device. */
  usedKeys(learner: string, prefix = ""): string[] {
    const keys = new Set<string>();
    for (const c of counters(learner)) for (const k of Object.keys(c.used)) if (k.startsWith(prefix)) keys.add(k);
    return [...keys];
  },

  /**
   * Buy one of a shop item on this device. `keep`: owned for good, so a second
   * is refused. `hold`/`holding`: a used-up item (a streak freeze) may only be
   * held up to `hold` at once; the caller says how many are held now.
   */
  buy(learner: string, item: { id: string; price: number; keep?: boolean; hold?: number; holding?: number }): BuyRefusal | null {
    const price = Math.round(num(item.price));
    if (price <= 0) return "free";
    if (item.keep && this.bought(learner, item.id) > 0) return "owned";
    if (item.hold !== undefined && (item.holding ?? 0) >= item.hold) return "full";
    if (this.balance(learner) < price) return "short";
    const c = own(learner);
    c.spent += price;
    c.items[item.id] = (c.items[item.id] ?? 0) + 1;
    c.history.push({ at: new Date().toISOString(), coins: -price, why: "shop", ref: item.id });
    save(learner, c);
    return null;
  },

  /**
   * Keep a record the server wrote (a purchase, key `<learner>:shop`) at once,
   * instead of waiting for the next pull. Joined, so a newer copy is never lost.
   */
  keepServerRecord(key: string, body: Partial<CoinCounter>): void {
    const storage = storageKeyFor("coinDevice", key)!;
    try {
      const merged = mergeCoinCounters(readJson<CoinCounter>(storage) ?? {}, body);
      localStorage.setItem(storage, JSON.stringify(merged));
    } catch {
      /* the next pull brings it */
    }
    listeners.forEach((fn) => fn());
  },

  /** Note things used up (each key once, across devices). */
  use(learner: string, keys: readonly string[], day: string = localDayOf(new Date())): void {
    const seen = new Set(this.usedKeys(learner));
    const fresh = keys.filter((k) => !seen.has(k));
    if (!fresh.length) return;
    const c = own(learner);
    for (const k of fresh) c.used[k] = day;
    save(learner, c);
  },

  /** What the child wears for each kind: the newest choice on any device. */
  equipped(learner: string): Record<string, Worn> {
    return counters(learner).reduce<Record<string, Worn>>((all, c) => newestWorn(all, c.equipped), {});
  },

  /** Wear an item (or `""` to take that kind off). */
  equip(learner: string, kind: string, id: string, at: Date = new Date()): void {
    const c = own(learner);
    c.equipped[kind] = { id, at: at.toISOString() };
    save(learner, c);
  },

  /** Told whenever coins change here, in another tab, or arrive from another device. */
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith(COUNTER)) fn();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("koda-coin-ledger", fn);
    return () => {
      listeners.delete(fn);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("koda-coin-ledger", fn);
    };
  },
};

/** A child's balance, live: repaints when coins are paid here or arrive from another device. */
export function useCoinBalance(learner: string): number {
  const subscribe = useCallback((fn: () => void) => CoinLedger.subscribe(fn), []);
  const read = useCallback(() => CoinLedger.balance(learner), [learner]);
  return useSyncExternalStore(subscribe, read, () => 0);
}
