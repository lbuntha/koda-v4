/**
 * Mixed-up questions that still feel fresh.
 *
 * Plain random repeats itself: a child can meet the same dog three times in
 * three questions. A mixer remembers the last few picks for each `key` and
 * leaves them out while there is anything else to choose. Keep one per
 * activity, outside the component, so the next round is different too.
 */
export interface Mixer {
  random(): number;
  /** One item, not among the last `remember` picks made under `key`. */
  pick<T>(key: string, items: readonly T[], remember?: number): T;
  /** The items in a random order, as a new list. */
  shuffle<T>(items: readonly T[]): T[];
}

export function createMixer(random: () => number = Math.random): Mixer {
  const recent = new Map<string, unknown[]>();
  return {
    random,
    pick<T>(key: string, items: readonly T[], remember = Math.floor(items.length / 2)): T {
      const last = remember > 0 ? (recent.get(key) ?? []).slice(-remember) : [];
      const fresh = items.filter((item) => !last.includes(item));
      const from = fresh.length ? fresh : items;
      const chosen = from[Math.floor(random() * from.length)];
      recent.set(key, [...last, chosen]);
      return chosen;
    },
    shuffle<T>(items: readonly T[]): T[] {
      const out = [...items];
      for (let i = out.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

/**
 * How many things to show on question `index` (1-based): the lesson's smallest
 * number first, one more each question, never past its largest. A child on a
 * roll gets the largest, one who is finding it hard stays with the smallest.
 */
export function growing([least, most]: readonly [number, number], index: number, pace: -1 | 0 | 1 = 0): number {
  if (pace < 0) return least;
  if (pace > 0) return most;
  return Math.min(most, least + Math.max(0, index - 1));
}
