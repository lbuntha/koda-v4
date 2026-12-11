/**
 * How many things a counting question shows: the lesson's `countRange`, or the
 * activity's own default when the lesson gives none. Shared so every skill that
 * counts (Counting, Counting Adventure) draws from one rule.
 */
export function countInRange(
  range: readonly [number, number] | undefined,
  fallback: readonly [number, number],
  random: () => number = Math.random,
): number {
  const [lo, hi] = range ?? fallback;
  if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 1 || lo > hi) {
    throw new RangeError(`countInRange: bad range [${lo}, ${hi}]`);
  }
  return lo + Math.floor(random() * (hi - lo + 1));
}
