import { ANIMALS, choose, FOODS, inPlace, order, picture, text, type, words, type Unit } from "../question";

const model = (...numbers: number[]) => ({ is: "model" as const, numbers });

/** Counting to 120. */
export const COUNTING: Unit = {
  recount: ({ by, pick, one }) => {
    const n = by(pick(5, 9), pick(10, 14), pick(15, 20)), name = one(FOODS);
    return { art: { is: "scatter", things: Array(n).fill(name), seed: pick(1, 9999) }, reply: type(n) };
  },
  "hear-number": ({ by, one }) => {
    const n = one(HEARD[by(0, 1, 2)]);
    return { spoken: { key: "spoken.hear", vars: { n } }, reply: type(n) };
  },
  "next-number": ({ by, pick, one }) => {
    const n = by(pick(5, 13), one([18, 19, 23, 28, 29, 39]), one([49, 56, 59, 69, 79, 89]));
    return { reply: type(n + 1, `${n - 1}, ${n}, □`) };
  },
  "number-before": ({ by, pick, one }) => {
    const n = by(pick(8, 14), one([17, 20, 21, 30, 31]), one([40, 50, 60, 71, 80, 90]));
    return { reply: type(n - 1, `${n + 1}, ${n}, □`) };
  },
  "hundred-chart": ({ by, pick }) => {
    const n = by(pick(3, 20), pick(21, 60), pick(61, 99));
    return { art: { is: "chart", hide: n }, reply: type(n) };
  },
  "past-hundred": ({ by, one }) => {
    const [n, d] = by(one([[98, 1], [99, 1], [100, 1], [101, 1]]), one([[108, 1], [109, 1], [113, 1], [118, 1], [119, 1]]), one([[111, -1], [110, -1], [102, -1], [101, -1], [119, -1]]));
    return { reply: type(n + d, `${n - d}, ${n}, □`) };
  },
  "equal-groups": ({ by, pick, one }) => {
    const each = by(2, 5, one([2, 5])), count = by(pick(2, 6), pick(2, 5), pick(5, each === 2 ? 8 : 6)), name = one(FOODS);
    return { art: { is: "groups", groups: Array.from({ length: count }, () => ({ name, count: each })) }, reply: type(count * each) };
  },
  "hops-of-ten": ({ by, pick }) => {
    const hops = by(pick(2, 5), pick(5, 8), pick(8, 11));
    return { art: { is: "line", from: 0, to: hops > 8 ? 120 : hops > 5 ? 90 : 60, by: 10, marks: [0], hops }, reply: type(hops * 10) };
  },
};
/** The numbers Koda says to be written, by step. */
export const HEARD = [[7, 9, 10, 11, 14], [13, 15, 16, 18, 20], [21, 24, 32, 40, 53]];

/** Two numbers whose tens, or only whose ones, differ. */
const PLACES = 5;
export const COMPARING: Unit = {
  "match-groups": ({ by, pick, some }) => {
    const want = by(pick(4, 6), pick(6, 8), pick(8, 10)), begin = want - pick(1, by(2, 3, 4)), [name, other] = some(FOODS, 2);
    return { reply: { type: "build", name, begin, want, beside: [{ name: other, count: want }], sum: `${want} = ${want}` } };
  },
  "tens-decide": ({ by, pick }) => {
    const a = by(pick(1, 3), pick(2, 5), pick(4, 8)), b = a + by(2, 1, 1), x = pick(0, 8);
    // From step 2 the smaller number has more ones: only the tens decide.
    const small = a * 10 + by(x, x + 1, 9), big = b * 10 + by(pick(0, 9), Math.max(0, x - 1), pick(0, 3));
    return { ask: { key: "ask.more" }, reply: choose({ is: "model", numbers: [big], named: true }, { is: "model", numbers: [small], named: true }) };
  },
  "ones-decide": ({ by, pick, one }) => {
    const tens = by(pick(1, 2), pick(3, 6), pick(7, 9)) * 10, a = pick(0, 7), b = pick(a + 1, 9), more = one([true, false]);
    const [small, big] = [text(tens + a), text(tens + b)];
    return { ask: { key: more ? "ask.greater" : "ask.less" }, reply: more ? choose(big, small) : choose(small, big) };
  },
  signs: ({ by, pick, one }) => {
    const a = by(pick(4, 19), pick(21, 60), pick(41, 98)), kind = one([0, 1, 2]);
    const swapped = (a % 10) * 10 + Math.floor(a / 10);
    const b = kind === 2 ? a : by(a + (kind ? -1 : 1) * pick(1, 3), a + (kind ? -10 : 10), swapped === a ? a + 1 : swapped);
    return { art: text(`${a} □ ${b}`), reply: inPlace([text("<"), text("="), text(">")], a < b ? 0 : a === b ? 1 : 2) };
  },
  "order-three": ({ by, some, pick }) => {
    const tens = pick(2, 8) * 10;
    const pool = by([3, 5, 7, 9, 11, 14, 16, 18], [12, 21, 25, 34, 43, 52, 57, 60], [tens - 1, tens, tens + 1, tens + 4, tens + 9, tens + 10]);
    return { reply: order(some(pool, 3).sort((a, b) => a - b).map((n) => text(n))) };
  },
  "place-in-line": ({ by, pick, some }) => {
    const at = pick(1, by(3, PLACES, PLACES)), right = by(false, false, true);
    return { ask: { key: `place.${right ? "right" : "left"}.${at}` }, reply: inPlace(some(ANIMALS, PLACES).map(picture), right ? PLACES - at : at - 1) };
  },
};

/** Adding and taking away with two-digit numbers. */
export const TWO_DIGIT: Unit = {
  "ten-more": ({ by, pick, one }) => {
    const more = by(true, false, one([true, false])), n = more ? pick(12, by(39, 79, 89)) : pick(21, 98);
    return { art: model(n), reply: type(n + (more ? 10 : -10), `${n} ${more ? "+" : "−"} 10 = □`) };
  },
  "add-tens": ({ by, pick }) => {
    const a = pick(1, by(3, 5, 6)), b = pick(1, by(3, 4, 9 - a));
    return { art: by(model(a * 10, b * 10), model(a * 10, b * 10), undefined), reply: type((a + b) * 10, `${a * 10} + ${b * 10} = □`) };
  },
  "take-tens": ({ by, pick }) => {
    const a = pick(by(2, 4, 6), by(4, 7, 9)), b = pick(1, a - 1);
    return { art: by(model(a * 10), model(a * 10), undefined), reply: type((a - b) * 10, `${a * 10} − ${b * 10} = □`) };
  },
  "add-ones": ({ by, pick }) => {
    const t = pick(1, by(2, 5, 9)), o = pick(1, 6), b = pick(1, 9 - o), n = t * 10 + o;
    return { art: by(model(n, b), model(n, b), undefined), reply: type(n + b, `${n} + ${b} = □`) };
  },
  "add-more-tens": ({ by, pick }) => {
    const t = pick(1, by(2, 4, 5)), o = pick(1, 9), b = pick(1, by(2, 3, 9 - t)), n = t * 10 + o;
    return { art: by(model(n, b * 10), model(n, b * 10), undefined), reply: type(n + b * 10, `${n} + ${b * 10} = □`) };
  },
  "add-both": ({ by, pick }) => {
    const [t, u] = [pick(1, by(2, 3, 5)), pick(1, by(1, 3, 4))], o = pick(1, 6), p = pick(1, 9 - o), a = t * 10 + o, b = u * 10 + p;
    return { art: by(model(a, b), model(a, b), undefined), reply: type(a + b, `${a} + ${b} = □`) };
  },
  "cross-ten": ({ by, pick }) => {
    const t = pick(1, by(2, 3, 5)), o = pick(6, 9), p = pick(11 - o, 9), b = p + by(0, 0, 10), a = t * 10 + o;
    return { art: model(a, b), reply: type(a + b, `${a} + ${b} = □`) };
  },
};

export const YES_NO = [words("yes"), words("no")];
export const TRUE_FALSE = [words("true"), words("false")];
