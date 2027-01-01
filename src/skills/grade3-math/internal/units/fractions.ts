import type { Paint } from "../../../kit/early/drawn/shapes";
import { choose, order, text, words, write, type Art, type Unit } from "../../../kit/board";
import { cards, THINGS, until } from "./parts";

const PAINTS: Paint[] = ["red", "blue", "green", "purple"];
/** 3⁄8 is drawn with the 3 over the 8. */
const part = (top: number | string, under: number | string) => `${top}⁄${under}`;
type Row = Extract<Art, { is: "strips" }>["rows"][number];
const strips = (...rows: Row[]): Art => ({ is: "strips", rows });
const NUMBER = ["", "", "two", "three", "four", "five", "six", "", "eight"];

/** Strips that can be cut, by how long they are and how many parts they need. */
const CUTS: [number, number][][] = [[[6, 2], [8, 2], [6, 3], [9, 3], [8, 4]], [[9, 3], [8, 4], [12, 4], [10, 5], [12, 3]], [[12, 4], [10, 5], [12, 6], [6, 6], [8, 8]]];
/** M12 · Parts of a whole */
const WHOLE: Unit = {
  "m12-01": ({ one, by }) => { const [width, parts] = one(by(CUTS[0], CUTS[1], CUTS[2])); return { ask: { key: `ask.m12-01-${NUMBER[parts]}` }, reply: { type: "cut", width, parts, look: one(PAINTS) } }; },
  "m12-02": ({ step, by, pick }) => { const n = pick(by(2, 3, 5), by(6, 8, 10)), k = step > 3 || by(false, false, true) ? pick(2, n - 1) || 1 : 1, shaded = Math.max(1, Math.min(k, n - 1)); return { art: strips({ parts: n, shaded }), reply: write(part("□", "□"), [shaded, n], { slip: [shaded, n - shaded === n ? n + 1 : n - shaded || n + 1].map(String) }) }; },
  "m12-03": ({ step, by, pick }) => {
    const n = pick(by(3, 4, 6), by(6, 8, 10)), k = pick(1, n - 1);
    return step % 2 ? { art: text(part(k, n)), reply: { type: "mark", from: 0, to: n, by: 1, named: [], want: k, look: "strip" } } : { ask: { key: "ask.m12-03-rest" }, art: strips({ parts: n, shaded: k }), reply: write(`${part(k, n)} + ${part("□", n)} = 1`, n - k, { slip: [String(k === n - k ? n : k)] }) };
  },
  "m12-04": ({ by, pick }) => { const n = pick(by(2, 4, 6), by(6, 8, 10)), k = pick(1, n - 1); return { art: text(part(k, n)), reply: { type: "mark", from: 0, to: n, by: 1, named: [0, n], want: k, look: "line", whole: n } }; },
  "m12-05": ({ one, by, pick }) => {
    const [width, parts] = one(by(CUTS[0].filter(([w, p]) => w / p > 1), CUTS[1].filter(([, p]) => p > 2), CUTS[2].filter(([w, p]) => w / p > 1))), each = width / parts, cuts = Array.from({ length: parts - 1 }, (_, i) => (i + 1) * each), at = pick(0, cuts.length - 1);
    return { ask: { key: `ask.m12-05-${NUMBER[parts]}` }, reply: { type: "cut", width, parts, look: one(PAINTS), begin: cuts.map((v, i) => (i === at ? v + one([-1, 1]) : v)) } };
  },
  "m12-challenge": ({ one }) => { const k = one([3, 4, 6, 7, 8, 9]); return { art: text(part(k, 10)), reply: { type: "mark", from: 0, to: 10, by: 1, named: [0, 10], want: k, look: "line", whole: 10 } }; },
};

/** Halves, quarters and eighths, by how many eighths they are. */
const EIGHTHS: Record<number, [number, number]> = { 1: [1, 8], 2: [1, 4], 3: [3, 8], 4: [1, 2], 5: [5, 8], 6: [3, 4], 7: [7, 8] };
/** The same amount, cut two ways. */
const EQUAL: [number, number, number][] = [[1, 2, 2], [1, 2, 3], [1, 2, 4], [1, 4, 2], [3, 4, 2], [1, 3, 2], [2, 3, 2], [1, 5, 2], [2, 5, 2], [1, 2, 5], [3, 5, 2]];
const shareOf = (k: number, d: number, n: number): Art => words("partOf", { part: part(k, d), n });
/** M13 · Using fractions */
const USING: Unit = {
  "m13-01": ({ by, some, step }) => {
    const pool = by([1, 2, 4, 6], [1, 2, 3, 4, 6], [1, 2, 3, 4, 5, 6, 7]), count = by(2, 3, 3), eighths = some(pool, count).sort((a, b) => b - a), card = (e: number) => text(part(...EIGHTHS[e]));
    const least = step === 4, list = least ? [...eighths].reverse() : eighths;
    if (by(false, false, true)) return { ask: { key: "ask.m13-01-order" }, reply: order([...eighths].reverse().map(card)) };
    const art = strips(...[...eighths].sort((a, b) => EIGHTHS[a][1] - EIGHTHS[b][1]).map((e) => ({ parts: EIGHTHS[e][1], shaded: EIGHTHS[e][0], label: part(...EIGHTHS[e]) })));
    return { ...(least && { ask: { key: "ask.m13-01-least" } }), ...(by(true, step < 3, false) && { art }), reply: choose(card(list[0]), ...list.slice(1).map(card)) };
  },
  "m13-02": ({ step, by, one }) => {
    const [k, n, m] = one(by(EQUAL.slice(0, 5), EQUAL.slice(1, 8), EQUAL.slice(3))), art = strips({ parts: n, shaded: k, label: part(k, n) });
    return step % 2 ? { art, reply: { type: "mark", from: 0, to: n * m, by: 1, named: [], want: k * m, look: "strip" } } : { ask: { key: "ask.m13-02-write" }, art: strips({ parts: n, shaded: k, label: part(k, n) }, { parts: n * m, shaded: 0 }), reply: write(`${part(k, n)} = ${part("□", n * m)}`, k * m, { slip: [String(k)] }) };
  },
  "m13-03": ({ step, by, pick, one }) => {
    const d = pick(2, by(4, 5, 6)), q = pick(by(2, 2, 3), by(4, 5, 9)), n = d * q;
    return step < 3 && n <= 20 ? { art: shareOf(1, d, n), reply: { type: "share", name: one(THINGS), things: n, each: q, plates: d } } : { ask: { key: "ask.m13-03-write" }, art: shareOf(1, d, n), reply: write(`${n} ÷ ${d} = □`, q) };
  },
  "m13-04": ({ by, pick }) => {
    const d = pick(3, by(4, 5, 8)), k = pick(2, d - 1), q = pick(by(2, 2, 3), by(5, 6, 9)), n = d * q;
    return { art: shareOf(k, d, n), reply: write([`${n} ÷ ${d} = □`, `${k} × □ = □`], [q, q, k * q], { slip: [q, q, k * q + k].map(String) }) };
  },
  "m13-05": ({ step, by, pick, one }) => {
    const [d, e] = until(() => [one([2, 4]), one(by([2, 4], [2, 3, 4], [3, 4, 8]))], ([x, y]) => x !== y || step > 1), [a, b] = until(() => [pick(2, by(6, 9, 12)), pick(2, by(6, 9, 12))], ([x, y]) => x !== y);
    const one_ = shareOf(1, d, a * d), two = shareOf(1, e, b * e), [more, less] = a > b ? [one_, two] : [two, one_];
    return step % 2 ? { reply: write(["□", "□"], [a, b], { labels: [(one_ as Extract<Art, { is: "words" }>).line, (two as Extract<Art, { is: "words" }>).line] }) } : { ask: { key: "ask.m13-05-more" }, reply: choose(more, less, words("sameAmount")) };
  },
  "m13-challenge": ({ one }) => { const [k, d, n] = one([[3, 4, 24], [2, 3, 24], [5, 6, 24], [3, 8, 24]]); return { art: cards({ name: "orange", label: String(n) }, { line: { key: "forLunch", vars: { part: part(k, d) } } }), reply: write("□", (n / d) * k) }; },
};
export const FRACTIONS: Unit = { ...WHOLE, ...USING };
