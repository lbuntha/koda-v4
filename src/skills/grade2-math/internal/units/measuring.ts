import type { Paint } from "../../../kit/early/drawn/shapes";
import { choose, order, picture, text, timeText, words, write, type Art, type Unit } from "../../../kit/board/question";
import { cards } from "./facts";

const PAINTS: Paint[] = ["red", "blue", "green", "purple"];
type Ribbon = Extract<Art, { is: "tape" }>["ribbons"][number];
const tape = (ribbons: Ribbon[], ruler = true): Art => ({ is: "tape", ribbons, ruler });

const SHORT = ["pencil-big", "spoon", "leaf", "shoe", "key", "cup", "egg", "book", "toothbrush", "carrot-big"], LONG = ["bus", "house", "tree-big", "river", "ship", "train", "school", "pond", "whale", "tower-big"];
/** M14 · Lengths */
const LENGTHS: Unit = {
  "m14-01": ({ some, by }) => { const n = by(2, 2, 3), card = (bin: number) => (name: string) => ({ art: picture(name), bin }); return { reply: { type: "sort", bins: [{ key: "useCm" }, { key: "useM" }], cards: [...some(SHORT, n).map(card(0)), ...some(LONG, n).map(card(1))] } }; },
  "m14-02": ({ by, pick, some, last }) => {
    const length = pick(3, by(5, 6, 7)), [paint] = some(PAINTS, 1), at = (from: number): Art => tape([{ from, length, paint }]);
    return last ? { ask: { key: "ask.m14-02-read" }, art: at(0), reply: write("□ cm", length) } : { reply: choose(at(0), at(1), at(by(2, 2, -0.5) === -0.5 ? 0.5 : 2)) };
  },
  "m14-03": ({ by, pick, one }) => { const from = pick(1, by(2, 3, 5)), length = pick(by(2, 3, 4), by(4, 6, 7)); return { art: tape([{ from, length, paint: one(PAINTS) }]), reply: write("□ cm", length, { slip: [String(from + length)] }) }; },
  "m14-04": ({ by, pick }) => { const want = pick(by(3, 4, 6), by(6, 8, 11)); return { art: text(`${want} cm`), reply: { type: "mark", from: 0, to: 12, by: 1, named: [], want, look: "ruler" } }; },
  "m14-05": ({ by, pick, some, last }) => {
    const [p, q] = some(PAINTS, 2), short = pick(3, by(5, 6, 7)), gap = pick(1, by(3, 4, 4));
    return last ? { art: { is: "gap", rows: [{ name: "pencil-big", n: short + gap, label: `${short + gap} cm` }, { name: "leaf", n: short, label: `${short} cm` }] }, reply: write("□ cm", gap) } : { art: tape([{ from: 0, length: short + gap, paint: p }, { from: 0, length: short, paint: q }]), reply: write("□ cm", gap, { slip: [String(short + gap)] }) };
  },
  "m14-06": ({ by, pick, last }) => { const a = pick(by(3, 6, 12), by(6, 9, 30)), b = pick(2, by(5, 8, 20)), unit = last ? "m" : "cm"; return { art: cards([{ name: last ? "rope" : "paper", label: `${a} ${unit}` }, { name: last ? "rope" : "paper", label: `${b} ${unit}` }], "+"), reply: write(`${a} + □ = □ ${unit}`, [b, a + b]) }; },
  "m14-challenge": ({ pick, some }) => { const [p, q] = some(PAINTS, 2), short = pick(4, 7), gap = pick(2, 4); return { art: tape([{ from: 0, length: short + gap, paint: p }, { from: 0, length: short, paint: q }]), reply: write(`${short + gap} − □ = □ cm`, [short, gap]) }; },
};

/** Things a child knows, and about how many kilograms they are. */
const WEIGHTS: [string, number][] = [["dog", 9], ["chair", 5], ["hen", 2], ["goat", 20], ["pumpkin", 4], ["bucket", 8], ["cat", 4], ["mango", 1], ["bag", 3], ["flour", 2]];
const known = WEIGHTS.filter(([name]) => name !== "pumpkin");
const litres = (halves: number): Art => (halves % 2 ? (halves === 1 ? words("halfLitre") : words("litresHalf", { n: (halves - 1) / 2 })) : words("litres", { n: halves / 2 }));
/** M23 · Kilograms and litres */
const WEIGHING: Unit = {
  "m23-01": ({ by, pick }) => { const max = by(5, 10, 12), kg = pick(1, max - 1); return { art: { is: "dial", kg, max }, reply: write("□ kg", kg) }; },
  "m23-02": ({ by, pick }) => { const max = by(5, 10, 10), kg = pick(1, max - 1), options = by([1, 3, 5], [2, 5, 9], [1, 4, 8]); return { reply: { type: "guess", options, kg, max } }; },
  "m23-03": ({ some, by }) => {
    const seen = new Set<number>(), few = some(known, known.length).filter(([, kg]) => !seen.has(kg) && seen.add(kg)).slice(0, by(3, 4, 4)).sort((a, b) => a[1] - b[1]);
    return { reply: order(few.map(([name, kg]) => cards([{ name, label: `${kg} kg` }]))) };
  },
  "m23-04": ({ by, one, pick }) => { const litres = by(1, one([1, 2]), one([1, 2])); return { reply: { type: "fill", cups: litres === 1 ? pick(3, 8) : pick(6, 10), litres } }; },
  "m23-05": ({ by, pick, some }) => { const max = by(2, 3, 4), halves = pick(1, max * 2 - 1), others = some([halves - 1, halves + 1, halves + 2, halves - 2].filter((h) => h > 0 && h <= max * 2 && h !== halves), 2); return { art: { is: "jug", halves, max }, reply: choose(litres(halves), ...others.map(litres)) }; },
  "m23-06": ({ step, by, pick }) => {
    const kilos = step % 2 === 1, unit = kilos ? "kg" : "L", name = kilos ? "flour" : "bucket", a = pick(by(4, 8, 15), by(9, 15, 40)), b = pick(2, by(3, 7, 14)), join = step > 3 || step === 2;
    return { ask: { key: join ? "ask.m23-06" : "ask.m23-06-more" }, art: cards([{ name, label: `${a} ${unit}` }, { name, label: `${b} ${unit}` }], join ? "+" : ""), reply: write(`□ ${unit}`, join ? a + b : a - b, { slip: [String(join ? a - b : a + b)] }) };
  },
  "m23-challenge": ({ pick }) => { const kg = pick(2, 5), halves = pick(1, 2) * 2 + 1, n = (halves - 1) / 2, both = (a: number, u: string, b: number, v: string) => words("bothRead", { a, u: `@unit.${u}`, b, v: `@unit.${v}` }); return { art: { is: "both", kg, halves }, reply: choose(both(kg, "kg", n, "l"), both(kg, "l", n, "kg"), both(kg + 1, "kg", n + 1, "l")) }; },
};

const clock = (minutes: number, hourAt?: number): Art => ({ is: "clock", minutes, ...(hourAt === undefined ? {} : { hourAt }) });
const wrap = (m: number) => ((m - 60 + 1440) % 720) + 60;
/** How long, in half hours. */
const lasts = (halves: number): Art => (halves === 1 ? words("halfHour") : halves % 2 ? words("hoursHalf", { n: (halves - 1) / 2 }) : words("hours", { count: halves / 2 }));
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
/** M15 · Time and calendars */
const TIME: Unit = {
  "m15-01": ({ by, pick }) => { const hour = pick(1, 12) * 60, want = hour + 5 * by(pick(1, 4), pick(3, 8), pick(5, 11)); return { art: text(timeText(want)), reply: { type: "clock", begin: hour, want, steps: [5] } }; },
  "m15-02": ({ by, pick }) => { const hour = pick(2, 11) * 60, past = by(30, 45, 15); return { art: text(timeText(hour + past)), reply: choose(clock(hour + past), clock(hour + past, hour + 60 + (past > 30 ? 0 : past)), clock(hour + past, hour - 60 + past)) }; },
  "m15-03": ({ by, pick }) => { const hour = pick(1, 12), past = 5 * by(pick(1, 5), pick(3, 8), pick(7, 11)); return { art: clock(hour * 60 + past), reply: write("□ : □", [hour, past], { slip: [String(hour), String(past / 5)] }) }; },
  "m15-04": ({ by, pick, step, last, some }) => {
    const month = (n: number) => words(`month.${((n - 1) % 12) + 1}`), at = pick(1, by(6, 9, 9));
    if (last) { const others = some([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((m) => Math.abs(m - at - 1) > 1), 2); return { ask: { key: "ask.m15-04-between" }, art: cards([{ line: { key: `month.${at}` } }, { label: "?" }, { line: { key: `month.${at + 2}` } }], ">", ">"), reply: choose(month(at + 1), ...others.map(month)) }; }
    const gap = step > 2 ? 1 : by(1, 1, 1); return { reply: order([0, 1, 2, 3].map((i) => month(at + i * gap))) };
  },
  "m15-05": ({ pick, some, last }) => {
    const first = pick(0, 6), month = pick(1, 12), days = DAYS[month - 1];
    if (last) { const mark = pick(1, days - 7); return { ask: { key: "ask.m15-05-week" }, art: { is: "calendar", first, days, mark }, reply: write("□", mark + 7) }; }
    const next = (first + days) % 7, day = (d: number) => words(`dayName.${d}`);
    return { art: { is: "calendar", first, days, tail: true }, reply: choose(day(next), ...some([0, 1, 2, 3, 4, 5, 6].filter((d) => d !== next), 2).map(day)) };
  },
  "m15-06": ({ by, pick, one, some }) => { const from = pick(1, 11) * 60 + one([0, 30]), halves = by(pick(1, 3), pick(2, 5), pick(3, 8)); return { art: { is: "clocks", from, to: wrap(from + halves * 30) }, reply: choose(lasts(halves), ...some([halves - 1, halves + 1, halves + 2].filter((h) => h > 0), 2).map(lasts)) }; },
  "m15-challenge": ({ pick }) => { const begin = pick(7, 10) * 60; return { art: cards([{ label: timeText(begin) }, { line: { key: "hoursHalf", vars: { n: 1 } } }], "+"), reply: { type: "clock", begin, want: begin + 90, steps: [60, 30] } }; },
};

export const MEASURING: Unit = { ...LENGTHS, ...WEIGHING, ...TIME };
