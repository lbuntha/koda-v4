import { learnerId as deviceId, localDayOf } from "./learning/learningLog";
import { SyncEngine, storageKeyFor } from "./sync";

/**
 * A learner's XP, as one grow-only counter per device.
 *
 * XP used to be one running total, sent whole by every device and merged by the
 * server with `max()`. That keeps an old tablet from rolling a child back, but
 * loses XP whenever two devices both earn before syncing: the phone goes 1,000 →
 * 1,050 offline, the tablet 1,000 → 1,030, and `max` keeps 1,050 — the tablet's
 * 30 is gone for good.
 *
 * So each device keeps its own counter for each learner, and only ever raises
 * it. A learner's XP is
 *
 *     baseline + Σ every device's counter
 *
 * Nothing can cancel anything: a counter only grows, only its own device writes
 * it, and sending it twice changes nothing. A counter is a document, so it is
 * coalesced in the outbox rather than queued as events that a long spell
 * offline could overflow.
 *
 * The baseline is what the learner had before counters existed. The server sets
 * it (`xpBaseline`); until this device has heard it, the XP it held when it
 * first used counters stands in — frozen once, and sent along as `legacyXp` so a
 * device that never synced its old total still brings it.
 */

const COUNTER = "koda_xp_device_v1";
const BASELINE = "koda_xp_baseline_v1";
const LEGACY = "koda_xp_legacy_v1";
const PROGRESS = "koda_learner_progress_v1";
/** The per-device tally the Today card used before counters (`xpToday.ts`). */
const OLD_TODAY = "koda_xp_today_v1";
/** Days of per-day XP a counter keeps: "today" and the weekly board need a week. */
const DAYS_KEPT = 35;

export interface XpCounter {
  total: number;
  days: Record<string, number>;
  legacyXp?: number;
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

const writeJson = (key: string, value: unknown): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* A full store must not take a round down; the XP is still in memory and queued. */
  }
};

const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 0);

const counterKey = (learner: string): string => `${learner}:${deviceId}`;

/** Every device's counter this device holds for `learner` — its own included. */
const counters = (learner: string): XpCounter[] => {
  const prefix = `${COUNTER}__${learner}:`;
  const out: XpCounter[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) {
        const c = readJson<XpCounter>(key);
        if (c) out.push(c);
      }
    }
  } catch {
    /* unreadable store: no counters */
  }
  return out;
};

const ownCounter = (learner: string): XpCounter => {
  const c = readJson<XpCounter>(storageKeyFor("xpDevice", counterKey(learner))!);
  return { total: num(c?.total), days: { ...(c?.days ?? {}) }, ...(c?.legacyXp !== undefined ? { legacyXp: num(c.legacyXp) } : {}) };
};

const serverBaseline = (learner: string): number | null => {
  const b = readJson<{ xp?: number }>(storageKeyFor("xpBaseline", learner)!);
  return b ? num(b.xp) : null;
};

/**
 * The XP this device held for `learner` before counters, frozen the first time
 * it is asked. Read straight from the stored record, not `loadProgress`, which
 * asks this module for its XP.
 */
const legacy = (learner: string): number => {
  const key = `${LEGACY}__${learner}`;
  const frozen = readJson<number>(key);
  if (frozen !== null) return num(frozen);
  const record = readJson<{ xp?: number }>(`${PROGRESS}__${learner}`);
  const xp = num(record?.xp);
  writeJson(key, xp);
  return xp;
};

const notify = () => listeners.forEach((fn) => fn());

export const XpLedger = {
  /** One local day even when a learner earned XP on two devices. */
  activeDays(learner: string): string[] {
    const days = new Set<string>();
    for (const counter of counters(learner)) {
      for (const [day, xp] of Object.entries(counter.days ?? {})) {
        if (num(xp) > 0) days.add(day);
      }
    }
    return [...days];
  },

  /** The learner's XP: baseline + every device's counter this device has seen. */
  total(learner: string): number {
    const base = serverBaseline(learner) ?? legacy(learner);
    return base + counters(learner).reduce((sum, c) => sum + num(c.total), 0);
  },

  /** XP earned on `day` (today by default), on every device this one has heard from. */
  today(learner: string, day: string = localDayOf(new Date())): number {
    const fromCounters = counters(learner).reduce((sum, c) => sum + num(c.days?.[day]), 0);
    // The Today card's old per-device tally, for the day the app updated.
    const old = readJson<{ day: string; xp: number }>(`${OLD_TODAY}__${learner}`);
    return fromCounters + (old && old.day === day ? num(old.xp) : 0);
  },

  /** Award XP on this device. The only way XP is earned. */
  add(learner: string, xp: number, day: string = localDayOf(new Date())): void {
    if (!(xp > 0)) return;
    const hadBaseline = serverBaseline(learner) !== null;
    const own = ownCounter(learner);
    own.total += xp;
    own.days[day] = num(own.days[day]) + xp;
    const keep = Object.keys(own.days).sort().slice(-DAYS_KEPT);
    own.days = Object.fromEntries(keep.map((d) => [d, own.days[d]]));
    // Only a device that has not heard the server's baseline speaks for its old total.
    if (!hadBaseline && own.legacyXp === undefined) own.legacyXp = legacy(learner);
    writeJson(storageKeyFor("xpDevice", counterKey(learner))!, own);
    SyncEngine.recordDoc("xpDevice", counterKey(learner), own as unknown as Record<string, unknown>, {
      // Work done before anyone signed in is the device's, and filed under no child.
      learnerId: learner === deviceId ? null : learner,
    });
    notify();
  },

  /** Told whenever XP changes here, in another tab, or arrives from another device. */
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith(COUNTER) || event.key.startsWith(BASELINE)) fn();
    };
    window.addEventListener("storage", onStorage);
    window.addEventListener("koda-xp-ledger", fn);
    return () => {
      listeners.delete(fn);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("koda-xp-ledger", fn);
    };
  },
};
