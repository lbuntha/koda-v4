/**
 * Things a child swapped out of Today's plan: a book, a tracing set or a
 * colouring set they did not want. Each stays out of the picks for a week, then
 * may be offered again (a book a child did not like on Monday may suit them in a
 * fortnight). Per learner, on this device only — a convenience, not a record:
 * losing it only means the item can be offered again.
 */

/** How long a swapped item stays out of the picks. */
export const SKIP_DAYS = 7;
const SKIP_MS = SKIP_DAYS * 24 * 60 * 60 * 1000;
const PREFIX = "koda.todaySkips.";

type Skips = Record<string, number>;

const listeners = new Set<() => void>();
let version = 0;

const read = (learnerId: string): Skips => {
  try {
    const raw = localStorage.getItem(PREFIX + learnerId);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    return parsed && typeof parsed === "object" ? (parsed as Skips) : {};
  } catch {
    return {};
  }
};

export const TodaySkips = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  version: () => version,

  /** Whether this item was swapped out within the last week. */
  has(learnerId: string, id: string, now = Date.now()): boolean {
    const at = read(learnerId)[id];
    return typeof at === "number" && now - at < SKIP_MS;
  },

  /** Swap this item out: it is left out of the picks for a week. Old entries are forgotten. */
  skip(learnerId: string, id: string, now = Date.now()): void {
    const kept = Object.fromEntries(Object.entries(read(learnerId)).filter(([, at]) => now - at < SKIP_MS));
    try {
      localStorage.setItem(PREFIX + learnerId, JSON.stringify({ ...kept, [id]: now }));
    } catch {
      /* storage unavailable: the swap still holds for this render */
    }
    version += 1;
    listeners.forEach((cb) => cb());
  },
};
