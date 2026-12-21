/**
 * A garden's quick practice (SC4-03): three flower questions, each a step
 * harder, about a minute in all. Count one bed, add two beds, then rows of
 * flowers (count them, or multiply).
 *
 * Practice only: OBJECT_RULES.garden pays nothing, so getting one wrong costs
 * nothing and the child just tries again.
 */
export type GardenQuestion =
  | { kind: "count"; beds: [number]; answer: number; choices: number[] }
  | { kind: "add"; beds: [number, number]; answer: number; choices: number[] }
  | { kind: "rows"; rows: number; perRow: number; answer: number; choices: number[] };

/** A small seeded random, so a test (or a replay) gets the same questions. */
export function seededRandom(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const between = (random: () => number, low: number, high: number) => low + Math.floor(random() * (high - low + 1));

/** The answer and two near misses, in a shuffled order. Never below 1. */
function choicesFor(answer: number, random: () => number, near: number[]): number[] {
  const set = new Set([answer]);
  for (const n of near) if (set.size < 3 && n > 0 && n !== answer) set.add(n);
  for (let d = 1; set.size < 3; d++) set.add(answer + d);
  const list = [...set];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function gardenQuestions(random: () => number = Math.random): GardenQuestion[] {
  const count = between(random, 4, 9);
  const a = between(random, 2, 6), b = between(random, 2, 6);
  const rows = between(random, 2, 4), perRow = between(random, 3, 5);
  return [
    { kind: "count", beds: [count], answer: count, choices: choicesFor(count, random, [count - 1, count + 1]) },
    { kind: "add", beds: [a, b], answer: a + b, choices: choicesFor(a + b, random, [a + b - 1, a + b + 1, Math.max(a, b)]) },
    { kind: "rows", rows, perRow, answer: rows * perRow, choices: choicesFor(rows * perRow, random, [rows * perRow - perRow, rows * perRow + perRow, rows + perRow]) },
  ];
}
