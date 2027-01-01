import { choose, order, placesOf, text, type Art, type Line, type Reply, type Tools, type Unit } from "../../../kit/board";
import { big, c, fill, numberOf, type Few } from "./parts";

const blocks = (n: number): Art => ({ is: "blocks", sets: [placesOf(n, 4)] });
const build = (n: number): Reply => ({ type: "blocks", goal: "build", start: [0, 0, 0, 0], n });
/** Few enough of each block to tap out. */
const small = ({ by, pick }: Few) => [pick(1, by(2, 3, 4)), pick(1, 4), pick(1, by(3, 4, 5)), pick(1, by(3, 4, 5))];
const any = ({ pick }: Few) => numberOf([pick(1, 9), pick(1, 9), pick(1, 9), pick(1, 9)]);

/** M01 · Thousands and zeros */
const THOUSANDS: Unit = {
  "m01-01": (tools) => {
    const n = numberOf(small(tools));
    return { art: tools.last ? { is: "numeral", n, as: "words" } : big(n), reply: build(n) };
  },
  "m01-02": (tools) => {
    const { step } = tools, n = any(tools), [a, b, x, d] = String(n);
    if (step === 2 || step === 4) return { ask: { key: "ask.m01-02-khmer" }, art: big(n), reply: fill("□", n, { khmer: true }) };
    if (step === 5) return { ask: { key: "ask.m01-02-read" }, art: { is: "numeral", n, as: "words" }, reply: fill("□", n) };
    return { art: { is: "numeral", n, as: "khmer" }, reply: fill("□", n, { slip: [b === x ? `${a}${b}${x}${(Number(d) % 9) + 1}` : `${a}${x}${b}${d}`] }) };
  },
  "m01-03": (tools) => {
    const { step, last, pick, by } = tools, digits = small(tools).slice(0, 3);
    /** The zero in the hundreds, the tens or the ones. */
    const put = (at: number) => numberOf([...digits.slice(0, at), 0, ...digits.slice(at)]), at = by(1, pick(1, 2), pick(1, 3)), n = put(at);
    if (last) return { ask: { key: "ask.m01-03-read" }, art: { is: "numeral", n, as: "words" }, reply: choose(big(n), ...[1, 2, 3].filter((i) => i !== at).map((i) => big(put(i))), big(numberOf(digits))) };
    if (step === 4) return { ask: { key: "ask.m01-01" }, art: big(n), reply: build(n) };
    return { art: blocks(n), reply: fill("□", n, { slip: [String(numberOf(digits))] }) };
  },
  "m01-04": ({ step, pick, one }) => {
    const mat = (start: number[], n: number): Reply => ({ type: "blocks", goal: "trade", start, n, total: n });
    if (step === 1) { const t = pick(1, 8); return { ask: { key: "ask.m01-04-trade" }, reply: mat([t, 9, 9, 10], (t + 1) * 1000) }; }
    if (step === 2) { const n = pick(2, 9) * 1000, by = one([1, 10, 100]); return { reply: fill(`${c(n - 2 * by)}, ${c(n - by)}, □`, n) }; }
    if (step === 4) return { ask: { key: "ask.m01-04-trade" }, reply: mat(one([[9, 9, 9, 10], [9, 9, 10, 0], [9, 10, 0, 0]]), 10000) };
    if (step === 5) { const by = one([1, 2, 5, 10, 20, 50, 100]); return { reply: fill(`${c(10000)}, ${c(10000 - by)}, □, □`, [10000 - 2 * by, 10000 - 3 * by]) }; }
    const by = one([1, 2, 5, 10, 20, 50, 100]);
    return { reply: fill(`${c(10000 - 3 * by)}, ${c(10000 - 2 * by)}, ${c(10000 - by)}, □`, 10000, { slip: ["1000"] }) };
  },
  "m01-05": ({ by, pick, some, one }) => {
    const names = ["thousands", "hundreds", "tens", "ones"], digits = [0, pick(1, 9), pick(0, 9), pick(0, 9)];
    // Some digits are told through the one before.
    const told = by([3], [2], [2, 3]);
    const lines = digits.map((n, i): Line => {
      const place = `@place.${names[i]}`, before = digits[i - 1], other = `@place.${names[i - 1]}`;
      if (!told.includes(i)) return { key: "clue.is", vars: { place, n } };
      return n === before ? { key: "clue.same", vars: { place, other } } : { key: n > before ? "clue.more" : "clue.less", vars: { place, other, n: Math.abs(n - before) } };
    });
    return { art: { is: "clues", lines: one([true, false]) ? lines : some(lines, 4) }, reply: fill("□ □ □ □", digits, { single: true, comma: false }) };
  },
  "m01-challenge": ({ pick }) => {
    const a = pick(1, 9) * 1000, b = pick(1, 9) * 10;
    return { art: { is: "numeral", n: a + b, as: "khmer" }, reply: fill("□ = □ + □", [a + b, a, b]) };
  },
};

/** The two round numbers on each side, and the nearer one. Never exactly halfway. */
function near(unit: number, { pick }: Pick<Tools, "pick">, most: number) {
  const lo = pick(1, Math.floor(most / unit) - 1) * unit, off = pick(1, 9 * (unit / 10) + (unit / 10 - 1)), step = off * 2 === unit ? off + 1 : off, hi = lo + unit;
  return { lo, hi, n: lo + step, to: step * 2 > unit ? hi : lo };
}
const rounding = (unit: number, tools: Tools, most: number, line: boolean) => {
  const { lo, hi, n, to } = near(unit, tools, most);
  return {
    ...(line ? { art: { is: "line", from: lo, to: hi, by: unit / 10, named: [], marks: [n], ask: [lo, hi] } satisfies Art } : {}),
    reply: fill([`□ < ${c(n)} < □`, `${c(n)} → □`], [lo, hi, to], { slip: [lo, hi, to === lo ? hi : lo].map(String) }),
  };
};

/** M02 · Compare and round */
const COMPARE: Unit = {
  "m02-01": ({ step, by, pick, last, some }) => {
    // The place where they first differ moves to the right as it gets harder.
    const unit = by(100, 10, 1), base = pick(1, 8) * 1000 + (unit < 100 ? pick(1, 8) * 100 : 0) + (unit < 10 ? pick(1, 8) * 10 : 0), tail = () => (unit > 1 ? pick(1, unit - 1) : 0);
    if (step === 2 || step === 4) {
      const [low, mid, top] = some([1, 2, 3, 4, 5, 6, 7, 8, 9], 3).sort((a, b) => a - b).map((d) => base + d * unit + tail());
      return { ask: { key: "ask.m02-01-most" }, reply: choose(big(top), big(mid), big(low)) };
    }
    const middle = pick(3, 6), pivot = base + middle * unit, gone = last ? pick(900, 999) : base + (middle - 2) * unit + tail();
    const list = [[gone, 0], [base + (middle - 1) * unit + tail(), 0], [pivot + unit + tail(), 1], [pivot + 2 * unit + tail(), 1]] as const;
    return { reply: { type: "sort", bins: [{ key: "lessThan", vars: { n: c(pivot) } }, { key: "moreThan", vars: { n: c(pivot) } }], cards: list.map(([n, bin]) => ({ art: big(n), bin })) } };
  },
  "m02-02": ({ by, pick, last, some }) => {
    const unit = by(1000, 100, 10), base = unit === 1000 ? 0 : pick(1, 9) * 1000 + (unit === 10 ? pick(1, 9) * 100 : 0);
    const list = some([1, 2, 3, 4, 5, 6, 7, 8, 9], 4).sort((a, b) => a - b).map((d) => base + d * unit + pick(1, unit - 1));
    return last ? { ask: { key: "ask.m02-02-down" }, reply: order(list.reverse().map(big)) } : { reply: order(list.map(big)) };
  },
  "m02-03": (tools) => (tools.step < 3 ? { ask: { key: "ask.m02-03-ten" }, ...rounding(10, tools, tools.by(200, 990, 990), true) } : rounding(100, tools, tools.by(900, 4000, 9900), !tools.last)),
  "m02-04": (tools) => rounding(1000, tools, tools.by(5000, 9000, 10000), tools.step < 4),
  "m02-05": ({ step, pick, some }) => {
    const digits = step === 1 ? some([1, 2, 3, 4, 5, 6, 7, 8, 9], 4) : [0, ...some([1, 2, 3, 4, 5, 6, 7, 8, 9], 3)], up = [...digits].sort((a, b) => a - b);
    const least = step === 2 || step === 5 || (step === 4 && pick(0, 1) === 1);
    // A number cannot start with zero.
    const first = up.find((d) => d > 0)!, small = [first, ...up.filter((d) => d !== first)];
    return least ? { ask: { key: "ask.m02-05-least" }, reply: order(small.map((d) => text(d))) } : { reply: order([...up].reverse().map((d) => text(d))) };
  },
  "m02-challenge": ({ pick }) => {
    const n = pick(2, 9) * 1000, list = [[n - pick(100, 490), 0], [n + pick(100, 490), 0], [n - pick(510, 900), 1], [n + pick(510, 900), 1]] as const;
    return { reply: { type: "sort", bins: [{ key: "roundsTo", vars: { n: c(n) } }, { key: "roundsNot" }], cards: list.map(([v, bin]) => ({ art: big(v), bin })) } };
  },
};
export const NUMBERS: Unit = { ...THOUSANDS, ...COMPARE };
