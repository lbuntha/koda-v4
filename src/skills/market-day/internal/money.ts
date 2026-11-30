/**
 * Money, in two currencies, on one piece of arithmetic.
 *
 * Cambodia shops in riel and in dollars. Riel notes from 100 to 10,000 and
 * dollar notes from $1 to $100 follow the same pattern — 1, 5, 10, 20, 50, 100
 * of a unit — once a riel amount is counted in hundreds. So every amount here is
 * an integer number of **steps**: a riel step is 100 ៛, a dollar step is $1.
 * The generator, the payment rules and the tests work on steps and never know
 * which currency is on screen; only `money()` and `spoken()` do.
 *
 * Pure. No React, no locale catalogs.
 */

export type Currency = "KHR" | "USD";
export const CURRENCIES: readonly Currency[] = ["KHR", "USD"];

/** The six notes of both currencies, in steps. */
export const NOTES = [1, 5, 10, 20, 50, 100] as const;
export type Note = (typeof NOTES)[number];

/** Riel per step, dollars per step. */
export const STEP: Record<Currency, number> = { KHR: 100, USD: 1 };

/** The market rate everyone in Cambodia uses: $1 = 4,000 ៛ — 40 riel steps. */
export const RIEL_STEPS_PER_DOLLAR = 40;

/** An amount in its own currency's units: 1,500 (riel) or 15 (dollars). */
export const units = (steps: number, c: Currency): number => steps * STEP[c];

const grouped = (n: number): string => n.toLocaleString("en-US");

/** "1,500 ៛" or "$15". Digits stay Latin, as on real price tags in Phnom Penh. */
export function money(steps: number, c: Currency): string {
  return c === "KHR" ? `${grouped(units(steps, c))} ៛` : `$${grouped(units(steps, c))}`;
}

/** Just the number a child types: "1500" or "15". */
export const typed = (steps: number, c: Currency): string => String(units(steps, c));

/** The amount a typed answer means, in steps, or null when it is not one. */
export function parseTyped(text: string, c: Currency): number | null {
  if (!/^\d{1,6}$/.test(text)) return null;
  const n = Number(text);
  if (n % STEP[c] !== 0) return null;
  return n / STEP[c];
}

/* ---------- payments ---------- */

/** How many of each note a multiset holds, smallest first. */
const countsOf = (notes: readonly number[]): Map<number, number> => {
  const m = new Map<number, number>();
  for (const n of notes) m.set(n, (m.get(n) ?? 0) + 1);
  return m;
};

/**
 * The fewest notes from `wallet` that make exactly `amount`, or null.
 *
 * Bounded knapsack over at most six note sizes and a hundred steps: small
 * enough to solve exactly every time, so the "fewest notes" lesson is judged
 * against the wallet the child actually has rather than an ideal one.
 */
export function fewestFrom(amount: number, wallet: readonly number[]): number[] | null {
  const INF = Number.POSITIVE_INFINITY;
  const best: number[] = Array(amount + 1).fill(INF);
  const choice: number[][] = Array.from({ length: amount + 1 }, () => []);
  best[0] = 0;
  for (const [note, count] of countsOf(wallet)) {
    for (let k = 0; k < count; k += 1) {
      for (let a = amount; a >= note; a -= 1) {
        if (best[a - note] + 1 < best[a]) {
          best[a] = best[a - note] + 1;
          choice[a] = [...choice[a - note], note];
        }
      }
    }
  }
  return best[amount] === INF ? null : choice[amount].sort((x, y) => y - x);
}

/** Whether some notes in the wallet make exactly `amount`. */
export const canPay = (amount: number, wallet: readonly number[]): boolean =>
  amount === 0 || fewestFrom(amount, wallet) !== null;

/** Fewest notes from an unlimited supply — the standard "biggest first" answer. */
export function fewestNotes(amount: number, notes: readonly number[] = NOTES): number[] {
  const out: number[] = [];
  let left = amount;
  for (const n of [...notes].sort((a, b) => b - a)) {
    while (left >= n) {
      out.push(n);
      left -= n;
    }
  }
  return out;
}

/** A multiset as a key, so two payments of the same notes compare equal. */
export const notesKey = (notes: readonly number[]): string => [...notes].sort((a, b) => b - a).join("+");

export const sum = (notes: readonly number[]): number => notes.reduce((a, b) => a + b, 0);

/** Every distinct way the wallet can make `amount` (capped — a test only needs to know "two or more"). */
export function waysToPay(amount: number, wallet: readonly number[], cap = 8): string[] {
  const entries = [...countsOf(wallet)].sort((a, b) => b[0] - a[0]);
  const found: string[] = [];
  const walk = (i: number, left: number, picked: number[]) => {
    if (found.length >= cap) return;
    if (left === 0) {
      found.push(notesKey(picked));
      return;
    }
    if (i >= entries.length) return;
    const [note, count] = entries[i];
    for (let k = Math.min(count, Math.floor(left / note)); k >= 0; k -= 1) {
      walk(i + 1, left - k * note, [...picked, ...Array(k).fill(note)]);
    }
  };
  walk(0, amount, []);
  return found;
}

/** The note value nearest-and-below in the set, for breaking a note into smaller ones. */
export function breakDown(note: number, notes: readonly number[] = NOTES): number[] {
  const smaller = notes.filter((n) => n < note);
  if (!smaller.length) return [note];
  return fewestNotes(note, smaller);
}

/* ---------- rounding ---------- */

/** Nearest multiple of `to` steps (half rounds up, as shopkeepers do). */
export const roundTo = (steps: number, to: number): number => Math.round(steps / to) * to;

/* ---------- random ---------- */

/** Mulberry32 from a string hash: small, fast, and the same everywhere. */
export function seededRandom(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randInt = (rand: () => number, lo: number, hi: number): number => lo + Math.floor(rand() * (hi - lo + 1));

export const pick = <T>(rand: () => number, items: readonly T[]): T => items[Math.floor(rand() * items.length)];

export function shuffle<T>(rand: () => number, items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** A multiple of `step` in [lo, hi]. Ranges are in steps. */
export function amountIn(rand: () => number, [lo, hi]: readonly [number, number], step = 1): number {
  const a = Math.ceil(lo / step);
  const b = Math.floor(hi / step);
  return randInt(rand, a, Math.max(a, b)) * step;
}
