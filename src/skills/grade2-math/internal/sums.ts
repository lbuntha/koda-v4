/*
 * Which sums a lesson may ask. A sum lives in one lesson only, whichever way round it is written,
 * so a child never meets in practice a sum they already worked out in a lesson.
 */
export type Sum = readonly [number, number];

/** The authored sums of the exchange lesson, by question: two rounds that share nothing. */
export const EXCHANGE: readonly (readonly Sum[])[] = [
  [[24, 18], [32, 19]],
  [[36, 14], [43, 27]],
  [[47, 38], [29, 34]],
  [[58, 26], [56, 35]],
  [[46, 27], [28, 47]],
];
/** For the printed page only: the fourth has Koda's mistake in it. */
export const PAPER: readonly Sum[] = [[16, 25], [38, 14], [27, 26], [39, 45], [48, 23]];
/** Kept back, to ask days later. No lesson and no practice may use them. */
export const DELAYED: readonly Sum[] = [[37, 25], [49, 32]];
export const CHALLENGES: readonly Sum[] = [[36, 48], [57, 24], [29, 46]];
/** Koda's own examples, never asked. */
export const EXAMPLE = {
  jumps: [23, 30], combine: [31, 24], exchange: [26, 17], record: [35, 27], mental: [38, 25], fives: [15, 20], check: [43, 25],
} as const satisfies Record<string, Sum>;

export const keyOf = ([a, b]: Sum) => `${Math.min(a, b)}+${Math.max(a, b)}`;
export const onesIn = ([a, b]: Sum) => (a % 10) + (b % 10);
export const total = ([a, b]: Sum) => a + b;

const RESERVED = new Set([...EXCHANGE.flat(), ...PAPER, ...DELAYED, ...CHALLENGES, ...Object.values(EXAMPLE)].map(keyOf));

const twoDigits = Array.from({ length: 89 }, (_, i) => i + 11);
const pairs = (keep: (sum: Sum) => boolean): Sum[] =>
  twoDigits.flatMap((a) => twoDigits.map((b): Sum => [a, b])).filter((sum) => !RESERVED.has(keyOf(sum)) && total(sum) < 100 && keep(sum));

const fives = ([a, b]: Sum) => a % 5 === 0 && b % 5 === 0;
const full = ([a, b]: Sum) => a % 10 !== 0 && b % 10 !== 0;
/** Share sums out so that no two lessons have the same one. */
const share = (lanes: number, lane: number) => ([a, b]: Sum) => (Math.min(a, b) * 3 + Math.max(a, b)) % lanes === lane;
const both = (...tests: ((sum: Sum) => boolean)[]) => (sum: Sum) => tests.every((test) => test(sum));
const exchange = both((sum) => onesIn(sum) >= 10, full, (sum) => !fives(sum));
const plain = both((sum) => onesIn(sum) < 10, full, (sum) => !fives(sum));
/** Jumps of five that stay on a line up to 50. */
const hops: Sum[] =
  [15, 20, 25, 30, 35, 40].flatMap((a) => [10, 15, 20, 25, 30].map((b): Sum => [a, b]))
    .filter((sum) => (sum[0] % 10 !== 0 || sum[1] % 10 !== 0) && total(sum) <= 50 && !RESERVED.has(keyOf(sum)));

export const POOLS = {
  /** A number, and full tens to jump. */
  jumps: twoDigits.flatMap((a) => [20, 30, 40, 50].map((b): Sum => [a, b])).filter((sum) => sum[0] % 5 !== 0 && sum[0] < 50 && total(sum) < 100 && !RESERVED.has(keyOf(sum))),
  combine: pairs(both(plain, share(4, 0))),
  check: pairs(both(plain, share(4, 1))),
  "practice-combine": pairs(both(plain, share(4, 2))),
  exchange: pairs(both(exchange, share(5, 0))),
  record: pairs(both(exchange, share(5, 1))),
  mental: pairs(both(exchange, share(5, 2))),
  "practice-exchange": pairs(both(exchange, share(5, 3))),
  "practice-record": pairs(both(exchange, share(5, 4), (sum) => total(sum) % 2 === 0)),
  "practice-mental": pairs(both(exchange, share(5, 4), (sum) => total(sum) % 2 === 1)),
  fives: hops,
} as const satisfies Record<string, readonly Sum[]>;
export type Pool = keyof typeof POOLS;

/** Numbers for a child who is finding it hard, or easy: the smaller or the bigger half of the pool. */
export function sized(pool: readonly Sum[], pace: -1 | 0 | 1): readonly Sum[] {
  if (!pace) return pool;
  const some = pool.filter((sum) => (pace < 0 ? total(sum) <= 60 : total(sum) > 60));
  return some.length > 3 ? some : pool;
}
