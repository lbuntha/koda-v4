import { inPlace, text, words, write, type Art, type Card, type Maker, type Tools, type Unit } from "../../../kit/board/question";
import { FRIENDS, GOODS } from "./numbers";

type Few = Pick<Tools, "by" | "pick">;
export const cards = (list: Card[], ...signs: string[]): Art => ({ is: "cards", cards: list, signs });
/** Two things with their numbers, put together. */
export const joined = (name: string, a: number | string, b: number | string, other = name): Art => cards([{ name, label: String(a) }, { name: other, label: String(b) }], "+");
export const TRUE_FALSE: Art[] = [words("true"), words("false")];

/** 8 + 5: over ten, with some to spare. */
const overTen = ({ by, pick }: Few): [number, number] => { const a = pick(by(8, 7, 6), 9); return [a, pick(12 - a, by(6, 8, 9))]; };
/** 14 − 6: down past ten. */
const pastTen = ({ by, pick }: Few): [number, number] => { const ones = pick(1, by(3, 5, 7)); return [10 + ones, pick(ones + 1, by(ones + 3, 9, 9))]; };

/** M04 · Fluent sums to 20 */
const SUMS: Unit = {
  "m04-01": (tools) => { const [a, b] = overTen(tools); return { reply: { type: "frames", a, b, op: "+" } }; },
  "m04-02": ({ by, pick, last, one }) => { const n = pick(by(3, 5, 7), by(6, 9, 10)); return { ...(last ? { art: joined(one(GOODS), n, n) } : by(true, false, false) && { art: { is: "array", name: one(GOODS), rows: 2, cols: n } as Art }), reply: write(`${n} + ${n} = □`, n * 2) }; },
  "m04-03": ({ by, pick, one, last }) => {
    const n = last ? pick(4, 9) : pick(by(3, 5, 6), by(7, 8, 9)), more = last ? -1 : by(1, one([1, -1]), one([1, -1]));
    return { art: text(`${n} + ${n} = ${n * 2}`), reply: write(`${n} + ${n + more} = □`, n * 2 + more, { slip: [String(n * 2)] }) };
  },
  "m04-04": (tools) => { let [a, b] = overTen(tools); while (a === b) [a, b] = overTen(tools); return tools.last ? { reply: write(`${a} + ${b} = □ + ${a}`, b) } : { reply: write(`${a} + ${b} = ${b} + □`, a, { slip: [String(a + b)] }) }; },
  "m04-05": ({ by, pick, some, last, one }) => {
    const a = pick(by(6, 3, 2), 9), rest = pick(2, by(5, 7, 9)), three = by([a, 10 - a, rest], some([a, 10 - a, rest], 3), some([a, 10 - a, rest], 3));
    return { ...(last ? { art: cards(three.map((n, i) => ({ name: GOODS[i], label: String(n) })), "+", "+") } : {}), reply: write([...(last ? [] : [three.join(" + ")]), "10 + □ = □"], [rest, 10 + rest], { slip: [String(one([10 - a, rest + 1])), String(10 + rest)] }) };
  },
  "m04-06": (tools) => { const { one, pick, step } = tools, [a, b] = overTen(tools), n = pick(6, 9), [x, y] = one(step % 2 ? [[n, n], [n, n + 1]] : [[a, b], [b, a]]); return { reply: write(`${x} + ${y} = □`, x + y) }; },
  "m04-challenge": ({ pick, some }) => { const a = pick(6, 8), rest = pick(3, 7); return { reply: write([some([a, 10 - a, rest], 3).join(" + "), "10 + □ = □"], [rest, 10 + rest]) }; },
};

/** M05 · Differences to 20 */
const DIFFERENCES: Unit = {
  "m05-01": (tools) => { const [a, b] = pastTen(tools); return { reply: { type: "frames", a, b, op: "−" } }; },
  "m05-02": ({ by, pick }) => {
    const gap = pick(2, by(3, 4, 5)), b = pick(by(5, 8, 11), by(8, 12, 15));
    return { reply: { type: "hop", start: b, from: b - 1, to: b + 8, hop: 1, hops: gap, line: `${b + gap} − ${b} = □`, want: gap } };
  },
  "m05-03": (tools) => { const [a, b] = pastTen(tools); return { reply: write([`${b} + □ = ${a}`, `${a} − ${b} = □`], [a - b, a - b]) }; },
  "m05-04": (tools) => { const [a, b] = pastTen(tools), { last, one } = tools; return last ? { art: cards([{ name: one(FRIENDS), label: String(a) }, { line: { key: "someHide" } }, { label: String(b) }], ">", ">"), reply: write(`${b} + □ = ${a}`, a - b) } : { art: { is: "whole", whole: a, part: b }, reply: write("□", a - b, { slip: [String(a - b - 1 || 2)] }) }; },
  "m05-05": (tools) => { const [a, b] = pastTen(tools), c = a - b; return { art: text(tools.last ? `${b} + ${a} = ${c}` : `${b} − ${a} = ${c}`, true), reply: tools.last ? write(`□ + □ = ${a}`, [b, c]) : write(`□ − □ = ${c}`, [a, b]) }; },
  "m05-06": (tools) => {
    const { step, last, one } = tools, [a, b] = pastTen(tools), name = one(FRIENDS), join = step % 2 === 0;
    if (last) return { art: cards([{ name, label: String(a) }, { line: { key: "goAway", vars: { n: b } } }], ">"), reply: write("□", a - b) };
    return { reply: join ? write(`${a - b} + ${b} = □`, a, { slip: [String(a - 1)] }) : write(`${a} − ${b} = □`, a - b, { slip: [String(a - b + 1)] }) };
  },
  "m05-challenge": ({ pick }) => { const seats = pick(14, 18), full = pick(8, 9); return { art: cards([{ name: "bus", label: String(seats) }, { line: { key: "seatsFull", vars: { n: full } } }], ">"), reply: write(`${full} + □ = ${seats}`, seats - full) }; },
};

/** M06 · Equality and unknowns */
const story = (name: string, start: string, change: string, end: string): Art => cards([{ name, label: start }, { label: change }, { name, label: end }], ">", ">");
/** Not one of the two numbers already there: the sides must have to be worked out. */
const other = ({ pick }: Few, a: number, b: number, most: number): number => { for (;;) { const n = pick(2, Math.min(most, a + b - 2)); if (n !== a && n !== b) return n; } };
const EQUALITY: Unit = {
  "m06-01": (tools) => { const [a, b] = overTen(tools), first = other(tools, a, b, 10); return tools.last ? { reply: write(`□ + ${first} = ${a} + ${b}`, a + b - first) } : { reply: write(`${a} + ${b} = ${first} + □`, a + b - first, { slip: [String(a + b)] }) }; },
  "m06-02": ({ by, pick, last }) => { const whole = pick(by(11, 14, 20), by(15, 20, 30)), part = pick(by(4, 6, 8), 9); return last ? { reply: write(`${whole} = □ + ${part}`, whole - part) } : { reply: write(`${part} + □ = ${whole}`, whole - part, { slip: [String(whole + part)] }) }; },
  "m06-03": ({ by, pick, one }) => { const start = pick(by(4, 7, 12), by(9, 14, 25)), more = pick(2, by(6, 8, 9)); return { art: story(one(GOODS), "?", `+ ${more}`, String(start + more)), reply: write(`□ + ${more} = ${start + more}`, start, { slip: [String(start + more * 2)] }) }; },
  "m06-04": ({ by, pick, one }) => { const start = pick(by(9, 12, 16), by(12, 18, 30)), less = pick(2, by(6, 8, 9)); return { art: story(one(GOODS), "?", `− ${less}`, String(start - less)), reply: write(`□ − ${less} = ${start - less}`, start, { slip: [String(Math.max(1, start - less * 2))] }) }; },
  "m06-05": (tools) => {
    const { one, step } = tools, [a, b] = overTen(tools), good = step === 1 ? true : step === 2 ? false : one([true, false]), c = other(tools, a, b, 9), d = a + b - c + (good ? 0 : one([-1, 1, c]));
    return { art: text(`${a} + ${b} = ${c} + ${d}`), reply: inPlace(TRUE_FALSE, good ? 0 : 1) };
  },
  "m06-06": ({ by, pick, one, last }) => {
    const start = pick(by(8, 11, 15), by(11, 18, 28)), n = pick(2, by(5, 8, 9)), plus = last ? false : one([true, false]), end = plus ? start + n : start - n;
    return { art: story(one(GOODS), "?", `${plus ? "+" : "−"} ${n}`, String(end)), reply: write([`${end} ${plus ? "−" : "+"} ${n} = □`, `□ ${plus ? "+" : "−"} ${n} = ${end}`], [start, start]) };
  },
  "m06-challenge": ({ pick }) => { const a = pick(7, 9), b = pick(4, 8), c = pick(3, 6); return { reply: write(`${c} + □ = ${a} + ${b}`, a + b - c) }; },
};

export const FACTS: Unit = { ...SUMS, ...DIFFERENCES, ...EQUALITY };

/*
 * M09 · Stories. Each has three tellings in `../../locales` (`tale.<lesson>.<telling>`), and a short
 * fixed list of numbers for each, so that every sentence Koda reads can be recorded.
 */
type Trio = readonly [a: number, b: number, c: number];
export const TALES: Record<string, readonly [readonly Trio[], readonly Trio[], readonly Trio[]]> = {
  "m09-01": [[[23, 5, 0], [31, 6, 0], [42, 7, 0]], [[35, 12, 0], [47, 21, 0], [26, 13, 0]], [[60, 18, 0], [52, 25, 0], [71, 36, 0]]],
  "m09-02": [[[20, 26, 0], [32, 37, 0], [41, 49, 0]], [[34, 52, 0], [27, 43, 0], [46, 61, 0]], [[38, 65, 0], [49, 83, 0], [57, 92, 0]]],
  "m09-03": [[[6, 24, 0], [5, 32, 0], [7, 41, 0]], [[12, 25, 0], [14, 33, 0], [21, 46, 0]], [[18, 35, 0], [27, 44, 0], [36, 58, 0]]],
  "m09-04": [[[25, 20, 0], [38, 34, 0], [47, 42, 0]], [[42, 28, 0], [53, 37, 0], [61, 45, 0]], [[70, 46, 0], [82, 57, 0], [94, 68, 0]]],
  "m09-05": [[[12, 5, 7], [20, 6, 9], [15, 4, 8]], [[24, 13, 8], [35, 14, 6], [41, 22, 9]], [[46, 27, 12], [53, 28, 10], [64, 35, 18]]],
  "m09-06": [[[20, 6, 9], [30, 8, 5], [25, 5, 10]], [[42, 16, 9], [51, 14, 8], [36, 18, 7]], [[63, 27, 16], [70, 34, 25], [82, 46, 19]]],
  "m09-challenge": [[[42, 16, 9], [45, 17, 8], [54, 26, 7]], [[42, 16, 9], [45, 17, 8], [54, 26, 7]], [[42, 16, 9], [45, 17, 8], [54, 26, 7]]],
};
const THINGS: Record<string, readonly string[]> = {
  "m09-01": ["mango", "book", "egg"], "m09-02": ["shell", "bird", "flower"], "m09-03": ["balloon", "fish", "coin"], "m09-04": ["ball", "banana", "star"],
  "m09-05": ["orange", "duck", "book"], "m09-06": ["book", "seedling", "bread"], "m09-challenge": ["book", "book", "book"],
};
const answers: Record<string, (a: number, b: number, c: number, name: string, tools: Tools) => ReturnType<Maker>> = {
  "m09-01": (a, _b, _c, name) => ({ art: { is: "picture", name }, reply: { type: "blocks", goal: "build", start: [0, 0, 0], n: a } }),
  "m09-02": (a, b, _c, name) => ({ art: { is: "picture", name }, reply: write(`${a} + □ = ${b}`, b - a) }),
  "m09-03": (a, b, _c, name) => ({ art: { is: "picture", name }, reply: write(`□ − ${a} = ${b}`, a + b) }),
  "m09-04": (a, b, _c, name) => ({ art: { is: "gap", rows: [{ name, n: a }, { name, n: b }] }, reply: write("□", a - b) }),
  "m09-05": (a, b, c, name, { some }) => ({ art: { is: "picture", name }, reply: { type: "choose", ...(() => { const options = some([a, b, c], 3).map((n) => text(n)); return { options, right: options.findIndex((o) => o.is === "text" && o.text === String(c)), keep: true }; })() } }),
  "m09-06": (a, b, c, name) => ({ art: { is: "picture", name }, reply: write([`${a} − ${b} = □`, `□ + ${c} = □`], [a - b, a - b, a - b + c]) }),
};
answers["m09-challenge"] = answers["m09-06"];
/** Three stories of a size are too few for a round: those of the size beside it are used too. */
const NEAR = [[0, 1], [0, 1], [1, 2]] as const;
const tale = (mode: string): Maker => (tools) => {
  const [low, high] = NEAR[tools.size], telling = tools.pick(0, 2), [a, b, c] = TALES[mode][tools.step > 1 ? tools.pick(low, high) : tools.size][telling];
  return { ...answers[mode](a, b, c, THINGS[mode][telling], tools), ask: { key: `tale.${mode}.${telling}`, vars: { a, b, c } } };
};
export const STORIES: Unit = Object.fromEntries(Object.keys(TALES).map((mode) => [mode, tale(mode)]));
