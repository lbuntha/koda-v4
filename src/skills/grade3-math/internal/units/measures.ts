import type { Paint } from "../../../kit/early/drawn/shapes";
import { choose, inPlace, order, text, timeText, words, write, type Art, type Line, type Unit } from "../../../kit/board";
import { c, cards, fill, line, until } from "./parts";

const PAINTS: Paint[] = ["red", "blue", "green", "purple"];
const model = (total: string, ...parts: [size: number, label: string][]): Art => ({ is: "model", total, parts: parts.map(([size, label]) => ({ size, label })) });
const metres = (cm: number) => [Math.floor(cm / 100), cm % 100].map((v, i) => (v ? `${v} ${i ? "cm" : "m"}` : "")).filter(Boolean).join(" ");

/** Places and how far they are: what fits, and what does not. */
const WALKS: [key: string, right: string, ...wrong: string[]][] = [
  ["room", "8 m", "8 km", "8 cm"], ["street", "12 m", "12 km", "12 cm"], ["school", "600 m", "6 m", "60 km"], ["market", "1 km", "1 m", "100 km"], ["village", "4 km", "4 m", "400 km"], ["door", "2 m", "2 km", "20 m"], ["field", "90 m", "9 km", "90 cm"], ["bridge", "200 m", "2 m", "20 km"],
];
/** M14 · Measuring length */
const LENGTH: Unit = {
  "m14-01": ({ step, by, pick, one }) => {
    if (step === 4 || by(false, false, true)) { const from = pick(3, 28), to = from + pick(6, 40); return { ask: { key: "ask.m14-01-read" }, art: words("fromTo", { a: from, b: to }), reply: write("□ cm", to - from, { slip: [String(to)] }) }; }
    const from = pick(1, by(3, 5, 5)), length = pick(by(2, 4, 4), by(6, 7, 7)); return { art: { is: "tape", ribbons: [{ from, length, paint: one(PAINTS) }], ruler: true }, reply: write("□ cm", length, { slip: [String(from + length)] }) };
  },
  "m14-02": ({ step, by, pick }) => {
    const m = pick(1, by(6, 5, 8)), cm = by(0, pick(2, 19) * 5, pick(1, 99)), all = m * 100 + cm;
    if (step === 2) { const dm = pick(2, 9); return { reply: write(`${dm} dm = □ cm`, dm * 10) }; }
    return step === 4 || step === 5 ? { reply: cm ? write(`${all} cm = □ m □ cm`, [m, cm]) : write(`${all} cm = □ m`, m) } : { reply: write(cm ? `${m} m ${cm} cm = □ cm` : `${m} m = □ cm`, all, { slip: [String(cm ? m * 10 + cm : m * 10)] }) };
  },
  "m14-03": ({ step, by, pick }) => {
    const base = pick(1, by(2, 4, 6)) * 100, list = until(() => [0, 1, 2].map(() => base + by(pick(0, 9) * 10, pick(1, 19) * 5, pick(1, 120))), (l) => new Set(l).size === 3 && l.some((n) => n % 100 > 0)).sort((a, b) => a - b);
    // Some are written in metres, and some only in centimetres.
    const mixed = pick(0, 2), cards_ = list.map((n, i) => text(i === mixed ? `${n} cm` : metres(n)));
    return step % 2 ? { reply: choose(cards_[2], cards_[1], cards_[0]) } : { ask: { key: "ask.m14-03-order" }, reply: order(cards_) };
  },
  "m14-04": ({ step, by, pick }) => {
    const m = pick(1, by(2, 3, 5)), part = by(pick(1, 9) * 10, pick(3, 19) * 5, pick(21, 99));
    if (step % 2) return { art: model(`${m} m`, [2, `${part} cm`], [3, "?"]), reply: write([`${m} m = □ cm`, `□ − ${part} = □ cm`], [m * 100, m * 100, m * 100 - part], { slip: [m * 100, m * 100, m * 100 - part + 10].map(String) }) };
    const a = m * 100 + by(pick(1, 4) * 10, pick(2, 9) * 5, pick(11, 49)), b = by(pick(1, 5) * 10, pick(2, 10) * 5, pick(11, 50)); return { ask: { key: "ask.m14-04-join" }, art: model("?", [3, metres(a)], [2, `${b} cm`]), reply: write([`${metres(a)} = □ cm`, `□ + ${b} = □ cm`], [a, a, a + b]) };
  },
  "m14-05": ({ step, by, pick, one }) => {
    if (step % 2) { const [place, right, ...wrong] = one(by(WALKS.slice(0, 5), WALKS, WALKS)); return { art: words(`walk.${place}`), reply: choose(text(right), ...wrong.map((w) => text(w))) }; }
    const a = pick(2, by(5, 9, 18)) * 50, b = pick(2, by(5, 9, 18)) * 50; return { ask: { key: "ask.m14-05-walk" }, art: { is: "cards", cards: [{ name: "house" }, { name: "stall", label: `${a} m` }, { name: "school", label: `${b} m` }], signs: [">", ">"] }, reply: write(`${a} + ${b} = □ m`, a + b) };
  },
  "m14-challenge": ({ one }) => { const [m, cut] = one([[2, 65], [3, 85], [2, 45], [3, 135]]); return { art: model(`${m} m`, [2, `${cut} cm`], [3, "?"]), reply: write("□ cm", m * 100 - cut) }; },
};

const gauge = (look: "scale" | "jug", at: number, max: number, by: number, every: number): Art => ({ is: "gauge", look, at, max, by, named: Array.from({ length: max / every + 1 }, (_, i) => i * every) });
/** 1,300 as 1 kg 300 g. */
const both = (n: number, big: string, small: string) => [Math.floor(n / 1000), n % 1000].map((v, i) => (v ? `${v} ${i ? small : big}` : "")).filter(Boolean).join(" ");
const KINDS = [["flour", "kg", "g"], ["bottle", "L", "mL"]] as const;
/** Read a scale or a jug, then change it to the smaller unit. */
const read = (look: "scale" | "jug", big: string, small: string): Unit[string] => ({ step, by, pick }) => {
  if (step === 2 || step === 4) { const n = pick(1, by(6, 4, 8)) * 1000 + by(0, pick(1, 9) * 100, pick(1, 19) * 50); return { ask: { key: `ask.in-${look}` }, reply: fill(`${both(n, big, small)} = □ ${small}`, n, { slip: [String(Math.floor(n / 1000) * 100 + (n % 1000))] }) }; }
  const [max, tick, every] = by([1000, 100, look === "jug" ? 500 : 200], [1000, 50, 200], [500, look === "jug" ? 25 : 20, 100]), at = until(() => pick(1, max / tick - 1) * tick, (n) => n % every > 0);
  return { art: gauge(look, at, max, tick, every), reply: write(`□ ${small}`, at, { slip: [String(Math.floor(at / every) * every + (at % every) / tick)] }) };
};
/** M15 · Weight and water */
const WEIGHT: Unit = {
  "m15-01": read("scale", "kg", "g"),
  "m15-02": read("jug", "L", "mL"),
  "m15-03": ({ by, pick, one }) => {
    const [name, big, small] = one(KINDS), a = by(pick(2, 5) * 100, pick(3, 9) * 50, 1000 + pick(1, 9) * 50), b = by(pick(1, 4) * 100, pick(3, 9) * 50, pick(3, 15) * 50);
    const art: Art = { is: "cards", cards: [{ name, label: both(a, big, small) }, { name, label: both(b, big, small) }], signs: ["+"] };
    return { art, reply: a >= 1000 ? fill([`${both(a, big, small)} = □ ${small}`, `□ + ${b} = □ ${small}`], [a, a, a + b]) : fill(`${a} + ${b} = □ ${small}`, a + b) };
  },
  "m15-04": ({ by, pick, one }) => {
    const [name, big, small] = one(KINDS), full = by(1, pick(1, 2), pick(2, 5)), used = by(pick(1, 9) * 100, pick(3, 19) * 50, pick(5, 38) * 50);
    return { art: cards({ name, label: `${full} ${big}` }, { line: { key: "usedUp", vars: { n: `${c(used)} ${small}` } } }), reply: fill([`${full} ${big} = □ ${small}`, `□ − ${c(used)} = □ ${small}`], [full * 1000, full * 1000, full * 1000 - used], { slip: [full * 1000, full * 1000, full * 1000 - used + 100].map(String) }) };
  },
  "m15-05": ({ step, by, pick }) => {
    const art = words("khamCard");
    if (step % 2 === 0) { const n = pick(2, by(9, 12, 25)); return { ask: { key: "ask.m15-05-kham" }, art, reply: fill("□", n, { labels: [{ key: "gramsAre", vars: { n: c(n * 100) } }], slip: [String(n * 10)] }) }; }
    const n = pick(2, by(8, 15, 25)); return { art, reply: fill("□ g", n * 100, { labels: [{ key: "khamIs", vars: { n } }], slip: [String(n * 10)] }) };
  },
  "m15-challenge": ({ one }) => { const [a, b] = one([[350, 400], [275, 450], [150, 625], [480, 320]]); return { art: model("1 L", [3, `${a} mL`], [3, `${b} mL`], [2, "?"]), reply: fill([`${a} + ${b} = □`, `□ + □ = ${c(1000)}`], [a + b, a + b, 1000 - a - b]) }; },
};

const clock = (minutes: number, hourAt?: number): Art => ({ is: "clock", minutes, ...(hourAt === undefined ? {} : { hourAt }) });
const wrap = (m: number) => ((m - 60 + 1440) % 720) + 60;
const PLACES = ["market", "bridge", "school"] as const;
const STOPS: Line[] = PLACES.map((p) => ({ key: `stop.${p}` }));
/** Three buses, one after another, through three places. */
function buses(pick: (lo: number, hi: number) => number, step: number): number[][] {
  const first = pick(6, 8) * 60 + pick(0, 5) * step, gaps = [pick(2, 5) * step, pick(2, 6) * step], rest = pick(3, 6) * step + 5;
  return [0, 1, 2].map((b) => [0, gaps[0], gaps[0] + gaps[1]].map((g) => first + b * rest + g));
}
const BUS: Art[] = [1, 2, 3].map((n) => words("busName", { n }));
/** M16 · Time and timetables */
const TIME: Unit = {
  "m16-01": ({ step, by, pick }) => {
    const hour = pick(1, 12), past = until(() => pick(by(1, 6, 21), by(24, 44, 59)), (m) => m % 5 > 0), at = hour * 60 + past;
    return step % 2 ? { art: text(timeText(at)), reply: { type: "clock", begin: hour * 60, want: at, steps: [5, 1] } } : { ask: { key: "ask.m16-01-read" }, art: clock(at), reply: write("□ : □", [hour, past], { slip: [hour, past - (past % 5)].map(String) }) };
  },
  "m16-02": ({ step, by, pick }) => {
    const hour = pick(1, 11), past = until(() => by(pick(1, 11) * 5, pick(2, 57), pick(31, 58)), (m) => Math.abs(m - hour * 5) > 9), at = hour * 60 + past, swapped = Math.floor(past / 5) || 12;
    if (step % 2) return { art: text(timeText(at)), reply: choose(clock(at), clock(at, wrap(at + 60)), clock(wrap(swapped * 60 + ((hour * 5) % 60)))) };
    return { ask: { key: "ask.m16-02-digital" }, art: clock(at), reply: choose(text(timeText(at)), text(timeText(wrap(at + 60))), text(timeText(wrap(at + (past > 49 ? -10 : 10))))) };
  },
  "m16-03": ({ by, pick }) => {
    const next = pick(2, 11) * 60, before = pick(1, by(6, 6, 9)) * 5, after = pick(1, by(6, 9, 11)) * 5, from = next - before, to = next + after;
    return { art: { is: "clocks", from, to }, reply: write(["□", "□", "□"], [before, after, before + after], { labels: [{ key: "minutesTo", vars: { a: timeText(from), b: timeText(next) } }, { key: "minutesTo", vars: { a: timeText(next), b: timeText(to) } }, { key: "minutesAll" }], slip: [before, after, Math.abs(before - after) || before].map(String) }) };
  },
  "m16-04": ({ step, by, pick }) => {
    const times = buses(pick, by(10, 5, 5)), bus = pick(0, 2), place = pick(0, 2);
    if (step % 2) { const at = times[bus][place]; return { art: { is: "timetable", stops: STOPS, times, find: line(`find.${PLACES[place]}`, { n: bus + 1 }) }, reply: write("□ : □", [Number(timeText(at).split(":")[0]), at % 60]) }; }
    return { ask: { key: "ask.m16-04-bus" }, art: { is: "timetable", stops: STOPS, times, find: line(`which.${PLACES[place]}`, { t: timeText(times[bus][place]) }) }, reply: inPlace(BUS, bus) };
  },
  "m16-05": ({ by, pick }) => {
    const lasts = by(pick(1, 5) * 5, pick(6, 29), pick(11, 49)), due = pick(7, 11) * 60 + by(30, pick(6, 11) * 5, pick(1, 5) * 5), at = due - lasts;
    return { art: { is: "clues", lines: [line("classAt", { t: timeText(due) }), line("walkTakes", { n: lasts })] }, reply: write("□ : □", [Math.floor(at / 60), at % 60]) };
  },
  "m16-challenge": ({ pick, one }) => {
    const last = one([0, 1]), due = 9 * 60 + 20, arrive = [0, 1, 2].map((b) => due - 12 - pick(0, 2) + (b - last) * 10);
    return { art: { is: "timetable", stops: STOPS, times: arrive.map((a) => [a - 25, a - 10, a]), find: { key: "intime", vars: { t: timeText(due), n: 12 } } }, reply: inPlace(BUS, last) };
  },
};
export const MEASURES: Unit = { ...LENGTH, ...WEIGHT, ...TIME };
