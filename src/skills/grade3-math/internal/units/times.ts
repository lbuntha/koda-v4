import { choose, text, words, type Art, type Reply, type Tools, type Unit } from "../../../kit/board";
import { c, cards, fill, line, numberOf, THINGS, until } from "./parts";

const times = (a: number, b: number): Reply => ({ type: "column", a, b, op: "×" });
/** So many boxes, and so many in each. */
const packs = (count: number, each: number, name = "box"): Art => cards({ name, label: String(count) }, { line: { key: "inEach", vars: { n: each } } });

/** A new fact from two easy ones: seven rows are five rows and two rows. */
const fromTwo = (t: number, first: number) => ({ by, pick, one }: Tools) => {
  const n = pick(by(2, 3, 4), by(6, 8, 9)), rest = t - first;
  // The rows are there to count until the numbers grow.
  const art: Art = { is: "array", name: one(THINGS), rows: n, cols: t, split: first };
  return { ...(n < 7 && { art }), reply: fill([`${first} × ${n} = □`, `${rest} × ${n} = □`, `${t} × ${n} = □`], [first * n, rest * n, t * n], { slip: [first * n, rest * n, first * n + rest].map(String) }) };
};
/** One times table: forwards, turned round, with a number missing, and in a story. */
const recall = (t: number) => ({ step, by, pick, last }: Tools) => {
  const n = pick(by(2, 3, 5), by(6, 8, 9));
  if (last) return { ask: { key: "ask.packs" }, art: packs(n, t), reply: fill("□", n * t) };
  if (step === 4) return { reply: fill(`□ × ${t} = ${n * t}`, n) };
  return { reply: fill(`${step === 2 ? `${n} × ${t}` : `${t} × ${n}`} = □`, t * n, { slip: [String(t * n - t)] }) };
};

/** M06 · Times 6 and 7, M21 · Times 8 and 9 */
const TABLES: Unit = {
  "m06-01": fromTwo(6, 5),
  "m06-02": recall(6),
  "m06-03": fromTwo(7, 5),
  "m06-04": recall(7),
  "m06-05": ({ by, pick, one }) => { const rows = one([6, 7]), cols = until(() => pick(by(2, 3, 4), by(5, 8, 9)), (n) => n !== rows); return { reply: { type: "array", name: one(THINGS), goal: "turn", begin: [rows, cols], want: [cols, rows], total: rows * cols } }; },
  "m06-challenge": ({ one }) => { const [a, b] = one([[7, 8], [7, 9], [6, 8], [6, 9]]), [x, y] = [a - 5, b - 5]; return { art: text(`${a} × ${b}`), reply: fill([`5 × ${b} + □ × ${b} = □`, `${a} × 5 + ${a} × □ = □`], [x, a * b, y, a * b]) }; },
  "m21-01": ({ by, pick, one }) => {
    const n = pick(by(2, 3, 4), by(6, 8, 9)), art: Art = { is: "array", name: one(THINGS), rows: n, cols: 8, split: 4 };
    return { ...(n < 6 && { art }), reply: fill([`2 × ${n} = □`, `4 × ${n} = □`, `8 × ${n} = □`], [2 * n, 4 * n, 8 * n], { slip: [2 * n, 4 * n, 4 * n + 2].map(String) }) };
  },
  "m21-02": recall(8),
  "m21-03": ({ by, pick, one }) => {
    const n = pick(by(2, 3, 4), by(6, 8, 9)), art: Art = { is: "array", name: one(THINGS), rows: n, cols: 10, split: 9 };
    return { ...(n < 6 && { art }), reply: fill([`10 × ${n} = □`, `9 × ${n} = □ − □`, `9 × ${n} = □`], [10 * n, 10 * n, n, 9 * n], { slip: [10 * n, 10 * n, 1, 10 * n - 1].map(String) }) };
  },
  "m21-04": recall(9),
  "m21-05": ({ step, by, pick, one }) => {
    const n = pick(2, by(8, 9, 10)), fine = 9 * n, good = step % 2 === 1 || one([true, false]), shown = good ? fine : fine + pick(1, 3) * (fine > 80 || n === 2 ? -1 : 1), tens = Math.floor(shown / 10), ones = shown % 10;
    return step % 2 ? { reply: fill([`9 × ${n} = □`, "□ + □ = 9"], [fine, tens, ones], { slip: [fine + 1, tens, ones].map(String) }) } : { ask: { key: "ask.m21-05-check" }, art: text(`9 × ${n} = ${shown}`), reply: fill("□ + □ = □", [tens, ones, tens + ones], { verdict: good }) };
  },
  "m21-challenge": () => ({ art: text("9 × 8"), reply: fill(["10 × 8 − □ = □", "2 × 9 = □", "4 × 9 = □", "8 × 9 = □"], [8, 72, 18, 36, 72]) }),
};

/** Divide by one number, with the times fact that goes with it. */
const divide = (d: number) => ({ step, by, pick, one, last }: Tools) => {
  const q = pick(by(2, 3, 5), by(6, 8, 9)), n = d * q;
  if (last) return { ask: { key: "ask.packing" }, art: cards({ name: one(["egg", "mango", "orange"]), label: String(n) }, { name: "tray", line: { key: "inEach", vars: { n: d } } }), reply: fill("□", q) };
  const art: Art = { is: "array", name: one(THINGS), rows: q, cols: d };
  return step === 4 ? { reply: fill(`${n} ÷ ${d} = □`, q) } : { ...(step === 1 && q < 6 && { art }), reply: fill([`□ × ${d} = ${n}`, `${n} ÷ ${d} = □`], [q, q]) };
};
/** M22 · Division facts */
const DIVIDING: Unit = {
  "m22-01": divide(6), "m22-02": divide(7), "m22-03": divide(8), "m22-04": divide(9),
  "m22-05": ({ step, by, pick, some }) => {
    const d = pick(6, 9), q = until(() => pick(by(2, 3, 4), by(5, 8, 9)), (x) => x !== d), n = d * q;
    if (step % 2 === 0) return { ask: { key: "ask.m22-05-both" }, art: text(`${q} × ${d} = ${n}`), reply: fill([`${n} ÷ ${d} = □`, `${n} ÷ ${q} = □`], [q, d]) };
    return { art: text(`${n} ÷ ${d}`), reply: choose(text(`${q} × ${d}`), ...some([q - 2, q - 1, q + 1, q + 2].filter((x) => x > 1), 2).map((x) => text(`${x} × ${d}`))) };
  },
  "m22-challenge": ({ one }) => { const [d, q] = one([[8, 7], [7, 8], [9, 7], [8, 9]]); return { art: cards({ name: "egg", label: String(d * q) }, { name: "tray", line: { key: "inEach", vars: { n: d } } }), reply: fill([`${d * q} ÷ ${d} = □`, `□ × ${d} = ${d * q}`], [q, q]) }; },
};

/** What is carried out of each column, from the ones. */
const carries = (a: number, b: number): number[] => { const out: number[] = []; let carry = 0; for (const d of [...String(a)].reverse()) { carry = Math.floor((Number(d) * b + carry) / 10); out.push(carry); } return out; };
const splitOf = (n: number) => [Math.floor(n / 10) * 10, n % 10];
/** M07 · Multiply bigger numbers */
const BIGGER: Unit = {
  "m07-01": ({ step, by, pick, last }) => {
    const a = pick(by(3, 4, 6), by(6, 8, 9)), b = pick(by(3, 4, 6), by(7, 9, 9));
    if (last) return { ask: { key: "ask.packs" }, art: packs(a, b), reply: fill("□", a * b) };
    return { reply: step % 2 ? fill(`${a} × ${b} = □`, a * b, { slip: [String(a * b - b)] }) : fill(`□ × ${b} = ${a * b}`, a) };
  },
  "m07-02": ({ by, pick, step }) => {
    const a = pick(2, by(4, 7, 9)), t = pick(2, by(5, 8, 9));
    return { ...(step === 1 && { art: { is: "blocks", sets: Array.from({ length: a }, () => [0, t, 0]) } as Art }), reply: fill([`${a} × ${t} = □`, step === 4 ? `${t * 10} × ${a} = □` : `${a} × ${t * 10} = □`], [a * t, a * t * 10], { slip: [a * t, a * t].map(String) }) };
  },
  "m07-03": ({ by, pick }) => {
    const a = pick(3, by(4, 7, 9)), n = pick(by(1, 2, 3), by(2, 4, 8)) * 10 + pick(2, by(5, 8, 9)), [tens, ones] = splitOf(n);
    return { art: { is: "model", total: `${a} × ${n}`, parts: [{ size: 3, label: `${a} × ${tens}` }, { size: 2, label: `${a} × ${ones}` }] }, reply: fill([`${a} × ${tens} = □`, `${a} × ${ones} = □`, `${a} × ${n} = □`], [a * tens, a * ones, a * n], { slip: [a * tens, a * ones, a * tens + ones].map(String) }) };
  },
  "m07-04": ({ by, pick }) => { const [a, b] = until(() => [pick(13, by(39, 69, 98)), pick(by(2, 3, 4), by(5, 7, 9))], ([x, y]) => carries(x, y)[0] > 0 && (by(x * y < 100, x * y > 99, x * y > 99))); return { reply: times(a, b) }; },
  "m07-05": ({ by, pick }) => { const a = pick(3, by(4, 6, 9)), n = pick(by(6, 11, 16), by(10, 18, 29)) * 2, [tens, ones] = splitOf(n), half = n / 2; return ones ? { art: text(`${a} × ${n}`), reply: fill([`${a} × ${tens} + ${a} × □ = □`, `${a} × ${half} + ${a} × □ = □`], [ones, a * n, half, a * n], { slip: [ones, a * n, half, a * n + 10].map(String) }) } : { art: text(`${a} × ${n}`), reply: fill([`${a} × ${tens - 10} + ${a} × □ = □`, `${a} × ${half} + ${a} × □ = □`], [10, a * n, half, a * n], { slip: [10, a * n, half, a * n + 10].map(String) }) }; },
  "m07-challenge": ({ one }) => { const [count, each] = one([[6, 24], [4, 36], [7, 23], [8, 16]]); return { art: packs(count, each), reply: times(each, count) }; },
};

/** M08 · Multiply hundreds */
const HUNDREDS: Unit = {
  "m08-01": ({ by, pick, step }) => {
    const a = pick(2, by(3, 4, 4)), d = [pick(1, by(3, 6, 9)), pick(1, by(3, 4, 9)), pick(2, by(3, 5, 9))], n = numberOf(d), part = d.map((v, i) => v * 10 ** (2 - i));
    return { ...(step === 1 && { art: { is: "blocks", sets: Array.from({ length: a }, () => d) } as Art }), reply: fill([...part.map((p) => `${a} × ${p} = □`), `${a} × ${n} = □`], [...part.map((p) => a * p), a * n], { slip: [...part.map((p) => a * p), a * (n - part[1])].map(String) }) };
  },
  "m08-02": ({ by, pick }) => { const [n, a] = until(() => [pick(1, by(4, 7, 9)) * 100 + pick(2, 9), pick(2, by(5, 7, 9))], ([x, y]) => (x % 10) * y > 9); return { reply: times(n, a) }; },
  "m08-03": ({ by, pick }) => { const [n, a] = until(() => [pick(112, by(299, 599, 989)), pick(by(2, 3, 4), by(5, 7, 9))], ([x, y]) => { const out = carries(x, y); return out[0] > 0 && out[1] > 0 && String(x)[1] !== "0" && by(x * y < 1000, true, x * y > 999); }); return { reply: times(n, a) }; },
  "m08-04": ({ by, pick, one }) => {
    const h = pick(1, by(3, 6, 8)), n = h * 100 + pick(11, 89), a = pick(by(2, 3, 4), by(5, 7, 9)), fine = one([true, false]), exact = n * a;
    // Koda put a zero too many, or lost a whole hundred.
    const shown = fine ? exact : one([exact * 10, exact - 100 * a, exact + 100 * a]);
    return { art: text(`${n} × ${a} = ${c(shown)}`), reply: fill([`${h * 100} × ${a} = □`, `${(h + 1) * 100} × ${a} = □`], [h * 100 * a, (h + 1) * 100 * a], { verdict: fine }) };
  },
  "m08-05": ({ by, pick, step }) => {
    const d = [pick(1, by(1, 3, 6)), pick(1, 9), pick(1, 9)], a = pick(3, by(4, 7, 9)), n = numberOf(d), at = by(2, step % 2 ? 1 : 2, pick(1, 2)), shown = [...String(n)].map((v, i) => (i === at ? "□" : v)).join("");
    return { reply: fill(`${shown} × ${a} = ${c(n * a)}`, d[at], { single: true, comma: false }) };
  },
  "m08-challenge": ({ one }) => {
    const [seats, times_, goal] = one([[125, 6, 700], [145, 5, 700], [135, 6, 800], [128, 7, 800]]), all = seats * times_;
    return { art: cards({ name: "chair", label: String(seats) }, { line: { key: "timesUsed", vars: { n: times_ } } }, { line: { key: "target", vars: { n: goal } } }), reply: fill([`${seats} × ${times_} = □`, `□ − ${goal} = □`], [all, all, all - goal]) };
  },
};

/** Blocks for a number of three places, and how it is shared out. */
const deal = (n: number, by: number, rest = false): Reply => ({ type: "deal", start: [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10], by, rest });
/** How often a block is opened while sharing. More than two would bury the tray. */
const opened = (n: number, d: number): [hundreds: number, tens: number] => { const h = Math.floor(n / 100) % d, t = (h * 10 + (Math.floor(n / 10) % 10)) % d; return [h, t]; };
/** M10 · Share big numbers */
const SHARING: Unit = {
  "m10-01": ({ by, pick }) => { const d = by(2, pick(2, 3), pick(2, 4)), most = Math.floor(9 / d), n = until(() => numberOf([pick(1, most), pick(1, most), pick(1, most)]), (x) => d > 2 || x !== 111) * d; return { reply: deal(n, d) }; },
  "m10-02": ({ by, pick }) => { const d = by(pick(2, 3), pick(2, 4), pick(2, 4)), rest = by(false, false, true), n = until(() => pick(d * 100 + 11, by(499, 799, 989)), (x) => { const [h, t] = opened(x, d); return h === 0 && t > 0 && t < 3 && (rest ? x % d > 0 : x % d === 0) && Math.floor(x / d / 10) % 10 > 0; }); return { reply: deal(n, d, rest) }; },
  "m10-03": ({ by, pick }) => { const d = by(pick(2, 3), pick(2, 4), pick(3, 4)), q = pick(1, by(3, 2, 2)) * 100 + pick(Math.ceil(10 / d), 9), n = q * d; return n % 100 < 30 && n < 1000 ? { reply: deal(n, d) } : { reply: deal(d * 105 < 1000 ? d * 105 : 612, d) }; },
  "m10-04": ({ by, pick, one }) => {
    const d = pick(by(2, 3, 6), by(5, 8, 9)), q = pick(by(21, 41, 101), by(60, 120, 160)), r = pick(1, d - 1), n = q * d + r, fine = one([true, false]), shown = fine ? q : q + one([-1, 1, 10]);
    return { art: words("divided", { n, d, q: shown, r }), reply: fill([`${shown} × ${d} = □`, `□ + ${r} = □`], [shown * d, shown * d, shown * d + r], { verdict: fine }) };
  },
  "m10-05": ({ step, by, pick, some }) => {
    const empty = (n: number, d: number) => (d - (n % d)) % d, sizes = [4, 5, 6, 7, 8, 9].slice(0, by(3, 5, 6));
    const { n, of } = until(() => ({ n: pick(by(17, 26, 40), by(29, 44, 70)), of: some(sizes, 3) }), (m) => new Set(m.of.map((d) => empty(m.n, d))).size === 3);
    if (step % 2 === 0) { const best = [...of].sort((a, b) => empty(n, a) - empty(n, b)); return { ask: { key: "ask.m10-05-best" }, art: cards({ name: "egg", label: String(n) }), reply: choose(...(best.map((d) => words("boxesOf", { n: d })) as [Art, ...Art[]])) }; }
    const two = of.slice(0, 2);
    return { art: cards({ name: "egg", label: String(n) }), reply: fill(["□", "□", "□", "□"], two.flatMap((d) => [Math.ceil(n / d), empty(n, d)]), { slip: two.flatMap((d, i) => (i ? [Math.ceil(n / d), empty(n, d)] : [Math.ceil(n / d) + 1, empty(n, d) + d])).map(String), labels: two.flatMap((d) => [line("boxesNeeded", { n: d }), line("emptySpaces")]) }) };
  },
  "m10-challenge": ({ one }) => { const [n, d] = one([[326, 3], [425, 4], [517, 3], [623, 3]]), q = Math.floor(n / d); return { art: cards({ name: "letter", label: String(n) }, { line: { key: "setsOf", vars: { n: d } } }), reply: fill([`□ × ${d} = □`, `□ + □ = ${n}`], [q, q * d, q * d, n % d]) }; },
};
export const TIMES: Unit = { ...TABLES, ...DIVIDING, ...BIGGER, ...HUNDREDS, ...SHARING };
