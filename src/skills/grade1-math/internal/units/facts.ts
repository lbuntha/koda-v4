import { choose, FOODS, inPlace, text, type, type Art, type Unit } from "../question";
import { TRUE_FALSE } from "./numbers";

const plus = (a: number, b: number) => text(`${a} + ${b}`);
const minus = (a: number, b: number) => text(`${a} − ${b}`);
const line = (to: number, ...marks: number[]): Art => ({ is: "line", from: 0, to, marks });

/** Add within ten. */
export const ADDING: Unit = {
  "join-groups": ({ by, pick, one }) => {
    const begin = pick(1, by(3, 4, 6)), b = pick(by(1, 2, 2), by(2, 4, 10 - begin));
    return { ask: { key: "ask.join-groups", vars: { n: b } }, reply: { type: "build", name: one(FOODS), begin, want: begin + b, sum: `${begin} + ${b} = ${begin + b}` } };
  },
  "read-plus": ({ by, pick, one }) => {
    const a = pick(1, by(3, 5, 6)), b = pick(1, by(3, 4, 10 - a)), name = one(FOODS);
    return { art: { is: "groups", groups: [{ name, count: a }, { name, count: b }] }, reply: choose(plus(a, b), plus(a, b + 1), plus(a + 1, b + 1)) };
  },
  "zero-one": ({ by, pick, one }) => {
    const n = pick(1, 9), extra = by(1, 0, one([0, 1])), first = one([true, false]);
    return { reply: type(n + extra, first ? `${n} + ${extra} = □` : `${extra} + ${n} = □`) };
  },
  "count-on": ({ by, pick }) => {
    const small = pick(1, by(2, 3, 3)), big = pick(small + 2, by(6, 10 - small, 10 - small));
    return { art: line(10, big), reply: type(small + big, by(`${big} + ${small} = □`, `${small} + ${big} = □`, `${small} + ${big} = □`)) };
  },
  "turn-around": ({ by, pick }) => {
    const a = pick(1, by(3, 4, 4)), b = pick(a + 1, by(5, 10 - a, 10 - a));
    return { art: text(`${a} + ${b} = ${a + b}`), reply: type(a + b, `${b} + ${a} = □`) };
  },
  "partners-of-ten": ({ by, pick }) => {
    const a = by(pick(6, 9), pick(3, 7), pick(0, 5));
    return { art: { is: "frames", first: a, then: 0 }, reply: type(10 - a, `${a} + □ = 10`) };
  },
};

/** Subtract within ten. */
export const TAKING: Unit = {
  "take-away": ({ by, pick, one }) => {
    const begin = pick(by(3, 5, 7), by(5, 8, 10)), b = pick(1, by(2, 4, 6));
    return { ask: { key: "ask.take-away", vars: { n: b } }, reply: { type: "build", take: true, name: one(FOODS), begin, want: begin - b, sum: `${begin} − ${b} = ${begin - b}` } };
  },
  "hidden-part": ({ by, pick, one }) => {
    const all = by(pick(4, 6), pick(6, 8), pick(8, 10)), shown = pick(1, all - 1);
    return { art: { is: "cover", name: one(FOODS), shown, all }, reply: type(all - shown, `${shown} + □ = ${all}`) };
  },
  "read-minus": ({ by, pick, one }) => {
    const n = pick(by(4, 6, 8), by(5, 8, 10)), out = pick(1, Math.ceil(n / 2) - 1);
    return { art: { is: "groups", groups: [{ name: one(FOODS), count: n }], out }, reply: choose(minus(n, out), minus(n, n - out), plus(n, out)) };
  },
  "take-none-all": ({ by, pick, one }) => {
    const n = pick(2, 10), all = by(false, true, one([true, false]));
    return { reply: type(all ? 0 : n, `${n} − ${all ? n : 0} = □`) };
  },
  "count-back": ({ by, pick }) => {
    const n = pick(by(4, 6, 7), by(6, 9, 10)), b = pick(1, by(2, 3, 3));
    return { art: line(10, n), reply: type(n - b, `${n} − ${b} = □`) };
  },
  "count-up": ({ by, pick }) => {
    const n = pick(by(5, 7, 8), by(7, 9, 10)), b = n - pick(1, by(2, 3, 3));
    return { art: line(10, b, n), reply: type(n - b, `${n} − ${b} = □`) };
  },
  "fact-family": ({ by, pick }) => {
    const a = pick(1, by(3, 4, 6)), b = pick(1, by(3, 4, 10 - a));
    return { art: text(`${a} + ${b} = ${a + b}`), reply: type(b, `${a + b} − ${a} = □`) };
  },
};

/** 9 + 4: how many go over to fill the ten. */
const acrossTen = (by: <T>(...s: [T, T, T]) => T, pick: (a: number, b: number) => number) => {
  const a = pick(by(9, 8, 7), by(9, 9, 8)), b = pick(11 - a, by(5, 7, 9));
  return { a, b, fill: 10 - a };
};
/** 13 − 5: from a teen down past ten. */
const downTen = (by: <T>(...s: [T, T, T]) => T, pick: (a: number, b: number) => number) => {
  const ones = pick(1, by(3, 5, 7)), b = pick(ones + 1, by(ones + 2, 9, 9));
  return { n: 10 + ones, ones, b };
};

/** Add within twenty. */
export const TEENS_ADD: Unit = {
  "past-ten": ({ by, pick }) => {
    const { a, b } = acrossTen(by, pick);
    return { art: line(20, a), reply: type(a + b, `${a} + ${b} = □`) };
  },
  doubles: ({ by, pick, one }) => {
    const n = by(pick(2, 5), pick(5, 8), pick(7, 10)), name = one(FOODS);
    return { art: { is: "rows", rows: [{ name, count: n }, { name, count: n }] }, reply: type(n * 2, `${n} + ${n} = □`) };
  },
  "near-doubles": ({ by, pick }) => {
    const n = by(pick(2, 5), pick(4, 7), pick(6, 9));
    return { art: text(`${n} + ${n} = ${n * 2}`), reply: type(n * 2 + 1, `${n} + ${n + 1} = □`) };
  },
  "split-to-fill": ({ by, pick }) => {
    const { a, b, fill } = acrossTen(by, pick);
    return { art: { is: "frames", first: a, then: b }, reply: type(b - fill, `${a} + ${b} = ${a} + ${fill} + □`) };
  },
  "ten-first": ({ by, pick }) => {
    const { a, b, fill } = acrossTen(by, pick);
    return { art: { is: "frames", first: a, then: b }, reply: type(b - fill, `${a} + ${b} = 10 + □`) };
  },
  "three-numbers": ({ by, pick, one, some }) => {
    const a = pick(1, 9), c = pick(1, by(4, 8, 6)), b = by(10 - a, 10 - a, pick(1, 9)), name = one(FOODS);
    // From step 2 the pair that makes ten is not side by side.
    const [x, y, z] = by([a, b, c], [a, c, b], some([Math.min(a, 6), Math.min(b, 6), c], 3));
    return { art: { is: "groups", groups: [x, y, z].map((count) => ({ name, count })) }, reply: type(x + y + z, `${x} + ${y} + ${z} = □`) };
  },
  "same-sum": ({ by, pick }) => {
    const { a, b, fill } = acrossTen(by, pick);
    return { art: plus(a, b), reply: choose(plus(10, b - fill), plus(10, b), plus(10, b - fill > 1 ? b - fill - 1 : b + 1)) };
  },
};

/** Subtract within twenty. */
export const TEENS_TAKE: Unit = {
  "back-past-ten": ({ by, pick }) => {
    const { n, b } = downTen(by, pick);
    return { art: line(20, n), reply: type(n - b, `${n} − ${b} = □`) };
  },
  "take-ten": ({ by, pick }) => {
    const n = by(pick(11, 14), pick(13, 17), pick(15, 20));
    return { art: { is: "model", numbers: [n] }, reply: type(n - 10, `${n} − 10 = □`) };
  },
  "split-the-take": ({ by, pick }) => {
    const { n, ones, b } = downTen(by, pick);
    return { art: { is: "frames", first: 10, then: ones }, reply: type(b - ones, `${n} − ${b} = ${n} − ${ones} − □`) };
  },
  "down-to-ten": ({ by, pick }) => {
    const { n, ones, b } = downTen(by, pick);
    return { art: { is: "frames", first: 10, then: ones }, reply: type(b - ones, `${n} − ${b} = 10 − □`) };
  },
  "close-numbers": ({ by, pick }) => {
    const n = pick(by(12, 13, 15), by(15, 18, 20)), b = n - pick(1, by(2, 3, 4));
    return { art: line(20, b, n), reply: type(n - b, `${n} − ${b} = □`) };
  },
  "use-doubles": ({ by, pick }) => {
    const n = by(pick(3, 6), pick(5, 9), pick(5, 9)), extra = by(0, 0, 1);
    return { art: text(`${n} + ${n} = ${n * 2}`), reply: type(n + extra, `${n * 2 + extra} − ${n} = □`) };
  },
  "think-plus": ({ by, pick }) => {
    const { n, b } = downTen(by, pick);
    return { art: text(`${b} + ? = ${n}`), reply: type(n - b, `${n} − ${b} = □`) };
  },
  "check-it": ({ by, pick }) => {
    const { n, b } = downTen(by, pick), left = n - b, off = left === b ? b + 1 : b;
    return { art: text(`${n} − ${b} = ${left}`), reply: choose(text(`${left} + ${b} = ${n}`), text(`${n} + ${b} = ${n + b}`), text(`${off} + ${off} = ${off * 2}`)) };
  },
};

/** Missing numbers, and what the equals sign means. */
export const EQUALITY: Unit = {
  "both-sides": ({ by, pick, some }) => {
    const a = pick(1, by(3, 4, 5)), b = pick(2, by(3, 4, 5)), want = a + b, begin = pick(1, want - 1), [x, y] = some(FOODS, 2);
    return { reply: { type: "build", name: x, begin, want, beside: [{ name: x, count: a }, { name: y, count: b }], sum: `${a} + ${b} = ${begin} + ${want - begin}` } };
  },
  "true-false": ({ by, pick, one }) => {
    const a = pick(2, by(5, 8, 9)), b = pick(1, by(4, 7, 9)), c = pick(1, a + b - 1), good = one([true, false]), n = a + b + (good ? 0 : one([-1, 1]));
    // From step 2 the answer is not always on the right.
    return { art: text(by(`${a} + ${b} = ${n}`, `${n} = ${a} + ${b}`, `${a} + ${b} = ${c} + ${n - c}`)), reply: inPlace(TRUE_FALSE, good ? 0 : 1) };
  },
  "missing-part": ({ by, pick }) => {
    const n = pick(by(4, 7, 11), by(7, 10, 18)), a = pick(Math.max(1, n - 9), Math.min(9, n - 1));
    return { reply: type(n - a, by(`${a} + □ = ${n}`, `${n} = ${a} + □`, `${a} + □ = ${n}`)) };
  },
  "what-went": ({ by, pick }) => {
    const n = pick(by(4, 7, 11), by(6, 10, 18)), left = pick(Math.max(1, n - 9), Math.min(9, n - 1));
    return { reply: type(n - left, `${n} − □ = ${left}`) };
  },
  "what-first": ({ by, pick }) => {
    const first = pick(by(2, 3, 5), by(5, 8, 9)), b = pick(1, by(3, 5, 9)), out = pick(1, first - 1);
    return { reply: by(type(first, `□ + ${b} = ${first + b}`), type(first, `□ − ${out} = ${first - out}`), type(first, `□ + ${b} = ${first + b}`)) };
  },
  "repair-it": ({ by, pick, one }) => {
    const a = pick(2, by(5, 7, 9)), b = pick(2, by(4, 6, 9)), wrong = b + one([-1, 1]);
    return { art: text(`${a} + ${wrong} = ${a + b}`, true), reply: type(b, `${a} + □ = ${a + b}`) };
  },
};
