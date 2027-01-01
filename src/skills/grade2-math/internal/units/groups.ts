import { text, write, type Art, type Tools, type Unit } from "../../../kit/board/question";
import { cards } from "./facts";
import { FRIENDS, GOODS } from "./numbers";

type Few = Pick<Tools, "by" | "pick" | "one">;
const groups = (name: string, count: number, each: number): Art => ({ is: "groups", name, counts: Array<number>(count).fill(each) });
const times = (n: number) => Array<number>(n);

/** M13 · Equal groups and arrays */
const EQUAL: Unit = {
  "m13-01": ({ by, pick, some }) => {
    const each = () => pick(2, by(3, 4, 5)), even = () => { const n = each(); return Array<number>(pick(2, 3)).fill(n); }, odd = () => { const n = each(), out = even().map(() => n); out[pick(0, out.length - 1)] += pick(0, 1) ? 1 : -1; return out; };
    const names = some(GOODS, 4), kinds = by([0, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0]);
    return { reply: { type: "sort", bins: [{ key: "equalGroups" }, { key: "unequalGroups" }], cards: kinds.map((bin, i) => ({ art: { is: "groups", name: names[i], counts: bin ? odd() : even() }, bin })) } };
  },
  "m13-02": ({ by, pick, one }) => { const rows = pick(2, by(3, 4, 5)), cols = pick(by(2, 3, 4), by(4, 5, 7)); return { art: { is: "words", line: { key: "rowsOf", vars: { rows, cols } } }, reply: { type: "array", name: one(GOODS), goal: "make", begin: [1, 1], want: [rows, cols] } }; },
  "m13-03": ({ by, pick, one, last }) => {
    const count = pick(2, by(3, 4, 5)), each = pick(2, by(4, 5, 5)), name = one(FRIENDS), total = count * each;
    return { art: groups(name, count, each), reply: last ? write("□ × □ = □", [count, each, total]) : write([`${[...times(count)].map(() => each).join(" + ")} = □`, `${count} × ${each} = □`], [total, total], { slip: [String(total), String(count + each)] }) };
  },
  "m13-04": ({ by, pick, one }) => { const rows = pick(2, by(3, 4, 5)), cols = rows + pick(1, by(2, 3, 3)); return { reply: { type: "array", name: one(GOODS), goal: "turn", begin: [rows, cols], want: [cols, rows], total: rows * cols } }; },
  "m13-05": ({ by, pick, one }) => { const rows = pick(2, by(3, 4, 5)), split = by(2, 5, 5), rest = pick(1, by(3, 3, 4)); return { art: { is: "array", name: one(GOODS), rows, cols: split + rest, split }, reply: write([`${rows} × ${split} = □`, `${rows} × ${rest} = □`, `${rows} × ${split + rest} = □`], [rows * split, rows * rest, rows * (split + rest)]) }; },
  "m13-06": ({ by, pick, one, last }) => { const each = one([3, 4]), count = pick(by(2, 3, 5), by(4, 5, 8)); const thing = one(["car", "table", "chair"]); return { ...(last ? { art: cards([{ name: thing, label: String(count) }, { line: { key: thing === "car" ? "wheels" : "legs" } }], ">"), reply: write("□", count * 4) } : { art: groups(one(FRIENDS), count, each), reply: write("□", count * each, { slip: [String(count * each - each)] }) }) }; },
  "m13-challenge": ({ pick, one }) => { const rows = pick(3, 5); return { reply: { type: "array", name: one(GOODS), goal: "turn", begin: [rows, rows - 1], want: [rows - 1, rows], total: rows * (rows - 1) } }; },
};

const fact = (a: number, b: number) => `${a} × ${b}`;
/** M21 · Times tables */
const TABLES: Unit = {
  "m21-01": ({ by, pick, one, last }) => { const n = pick(by(2, 4, 6), by(5, 8, 10)); return { ...(last ? { art: groups("chick", 2, n) } : by(true, false, false) && { art: groups(one(GOODS), 2, n) }), reply: write(`2 × ${n} = □`, n * 2, { slip: [String(n + 2 === n * 2 ? 6 : n + 2)] }) }; },
  "m21-02": ({ by, pick, one, last }) => { const t = one([5, 10]), n = pick(by(2, 4, 6), by(5, 8, 10)); return { ...(last && { art: cards([{ name: t === 5 ? "hand" : "box", label: String(n) }, { line: { key: "inEach", vars: { n: t } } }], ">") }), reply: write(last ? "□" : `${t} × ${n} = □`, t * n, { slip: [String(t * n - t)] }) }; },
  "m21-03": ({ by, pick, last, one }) => { const n = pick(by(2, 4, 6), by(5, 8, 10)); return last ? { art: groups(one(GOODS), 3, Math.min(n, 8)), reply: write(`3 × ${Math.min(n, 8)} = □`, 3 * Math.min(n, 8)) } : { art: text(`2 × ${n} = ${n * 2}`), reply: write([`3 × ${n} = ${n * 2} + □`, `3 × ${n} = □`], [n, n * 3]) }; },
  "m21-04": ({ by, pick, last }) => { const n = pick(by(2, 4, 6), by(5, 8, 10)); return last ? { art: cards([{ name: "car", label: String(n) }, { line: { key: "wheels" } }], ">"), reply: write("□", n * 4) } : { reply: write([`2 × ${n} = □`, `4 × ${n} = □ + □ = □`], [n * 2, n * 2, n * 2, n * 4]) }; },
  "m21-05": ({ by, pick, one, last }) => { const n = pick(2, by(5, 9, 10)), t = last ? 0 : by(1, one([0, 1]), one([0, 1])), flip = last || by(false, one([true, false]), one([true, false])); return { ...(last && { art: cards([{ name: "basket", label: String(n) }, { line: { key: "inEach", vars: { n: 0 } } }], ">") }), reply: write(`${flip ? fact(n, t) : fact(t, n)} = □`, t * n, { slip: [String(t ? n + 1 : n)] }) }; },
  "m21-06": ({ step, by, pick, one }) => {
    if (step === 4) { const n = pick(11, 19); return { reply: write(`10 × ${n} = □`, n * 10, { slip: [String(n + 10)] }) }; }
    const t = by(one([2, 3]), one([4, 5]), one([3, 4, 5])), n = by(10 + pick(1, 3), 10 + pick(3, 5), 10 + pick(4, 6));
    return { art: text(`${t} × ${n}`), reply: { type: "blocks", goal: "trade", start: [0, t, t * (n - 10)], n: t * n, total: t * n } };
  },
  "m21-challenge": ({ pick }) => { const each = pick(3, 4), n = 5; return { art: cards([{ name: "bench", label: String(n + 1) }, { line: { key: "inEach", vars: { n: each } } }], ">"), reply: write([`${n} × ${each} = □`, `${n + 1} × ${each} = □`], [n * each, (n + 1) * each]) }; },
};

/** Groups, and how many in each: a times fact read backwards. */
const fair = ({ by, pick }: Few, most = 10): [groups: number, each: number] => [pick(2, by(3, 4, 5)), pick(2, Math.min(most, by(4, 5, 6)))];
/** M22 · Sharing and division */
const SHARING: Unit = {
  "m22-01": (tools) => { const [plates, each] = fair(tools, 5); return { art: cards([{ name: "plate", label: String(plates) }, { line: { key: "sameEach" } }], ">"), reply: { type: "share", name: tools.one(GOODS), things: plates * each, each, plates } }; },
  "m22-02": (tools) => { const [count, each] = fair(tools, 5); return { art: { is: "words", line: { key: "inEach", vars: { n: each } } }, reply: { type: "share", name: tools.one(GOODS), things: count * each, each, total: count } }; },
  "m22-03": (tools) => { const { by, pick } = tools, each = pick(2, by(3, 5, 5)), count = pick(by(3, 3, 4), by(4, 5, 6)), n = count * each; return { reply: { type: "hop", start: n, from: 0, to: n, hop: -each, hops: count, line: `${n} ÷ ${each} = □`, want: count } }; },
  "m22-04": (tools) => { const [count, each] = fair(tools, 5); return { art: groups(tools.one(FRIENDS), count, each), reply: write("□ ÷ □ = □", [count * each, count, each], { slip: [String(count), String(count * each), String(each)] }) }; },
  "m22-05": ({ by, pick, one, last }) => {
    const d = one(by([2, 5], [3, 4, 5], [3, 4, 10])), q = pick(Math.ceil(10 / d), by(5, 7, 9)), n = d * q;
    return last ? { art: cards([{ name: one(GOODS), label: String(n) }, { line: { key: "bagsOf", vars: { n: d } } }], ">"), reply: write("□", q) } : { reply: write([`□ × ${d} = ${n}`, `${n} ÷ ${d} = □`], [q, q]) };
  },
  "m22-06": ({ step, by, pick, one }) => {
    const d = pick(2, 5), q = pick(by(2, 3, 5), by(4, 6, 9)), name = one(GOODS), multiply = step % 2 === 1, n = d * q;
    const right = text(multiply ? fact(d, q) : `${n} ÷ ${d}`), other = text(multiply ? `${Math.max(d, q) * 2} ÷ 2` : fact(n, d));
    return { ask: { key: multiply ? "ask.m22-06" : "ask.m22-06-share" }, art: multiply ? cards([{ name: "basket", label: String(d) }, { line: { key: "inEach", vars: { n: q } } }], ">") : cards([{ name, label: String(n) }, { name: "basket", label: String(d) }], ">"), reply: { type: "choose", options: [right, other, text(multiply ? `${d} + ${q}` : `${n} − ${d}`)], right: 0 } };
  },
  "m22-challenge": ({ pick }) => { const each = pick(3, 5), q = pick(5, 8); return { art: cards([{ name: "seedling", label: String(each * q) }, { name: "tray", line: { key: "inEach", vars: { n: each } } }], ">"), reply: write([`${each * q} ÷ ${each} = □`, `□ × ${each} = ${each * q}`], [q, q]) }; },
};

export const GROUPS: Unit = { ...EQUAL, ...TABLES, ...SHARING };
