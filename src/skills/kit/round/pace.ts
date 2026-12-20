/**
 * In-lesson pace: the next question a little harder or a little easier.
 *
 * IXL and Khan both move difficulty with the child. Koda does it gently and
 * inside the lesson's own range — never past what the lesson teaches, so a
 * lesson keeps its meaning for every child:
 *
 *  - two clean answers in a row (right first time, no help) → +1, the harder
 *    half of the range next;
 *  - two missed in a row → -1, the easier half;
 *  - anything else → 0, the whole range.
 *
 * A group race asks every player the same questions, so a seeded round never
 * adapts (`locked`).
 */
export type Pace = -1 | 0 | 1;

export function roundPace(clean: readonly boolean[]): Pace {
  const [a, b] = clean.slice(-2);
  if (clean.length < 2) return 0;
  if (a && b) return 1;
  if (!a && !b) return -1;
  return 0;
}

/** The lesson's range, narrowed to its harder or easier half by `pace`. */
export function adaptRange(range: [number, number], pace: Pace | undefined, locked = false): [number, number] {
  const [lo, hi] = range;
  if (locked || !pace || hi - lo < 2) return range;
  const mid = Math.round((lo + hi) / 2);
  return pace > 0 ? [mid, hi] : [lo, mid];
}
