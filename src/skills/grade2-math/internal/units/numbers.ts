import { piecesOf } from "../../../kit/board/numerals";
import { inPlace, order, placesOf, text, write, type Art, type Places, type Tools, type Unit } from "../../../kit/board/question";

export const GOODS = ["mango", "banana", "bread", "egg", "book", "ball", "cake", "carrot-big", "fish", "orange"] as const;
export const FRIENDS = ["duck", "frog", "bird", "cat", "dog", "rabbit", "chick", "pig", "hen"] as const;
const blocks = (...numbers: number[]): Art => ({ is: "blocks", sets: numbers.map((n) => placesOf(n)) });

/** M01 · Across a hundred */
const COUNTING: Unit = {
  "m01-01": ({ by, pick, last }) => {
    const n = by(pick(95, 99), pick(100, 110), pick(109, 120));
    return last ? { reply: write([`${n - 3}, □, ${n - 1}, □`], [n - 2, n]) } : { reply: write(`${n - 2}, ${n - 1}, □`, n, { slip: [n === 110 ? "1010" : String(n + 10)] }) };
  },
  "m01-02": ({ by, pick, one, last }) => {
    const h = by(pick(1, 3), pick(2, 6), pick(4, 8)) * 100, n = h + 100, start = last ? n - 1 : n - one([1, 2]);
    // 199, then the hundred; or the first one after it.
    return last ? { reply: write(`${start - 1}, ${start}, □, □`, [n, n + 1]) } : { art: blocks(start), reply: write(`${start}, ${start + 1}, □`, start + 2, { slip: [`${h / 100}910`.slice(0, 4)] }) };
  },
  "m01-03": ({ by, pick, one, last }) => {
    const h = by(pick(2, 4), pick(3, 6), pick(5, 9)) * 100, want = last ? h - 2 : h - one([1, 2]);
    return { reply: last ? write(`${h + 1}, ${h}, □, □`, [h - 1, h - 2]) : write(`${want + 2}, ${want + 1}, □`, want, { slip: [String(want === h - 1 ? h - 100 : h - 11)] }) };
  },
  "m01-04": ({ by, pick, last }) => {
    const step = last ? 10 : by(100, 10, 10), from = step === 100 ? 0 : pick(1, 8) * 100, to = from + step * 10, want = from + step * pick(2, last ? 9 : 8);
    return { art: text(want), reply: { type: "mark", from, to, by: step, named: last || step === 10 ? [from, from + step * 5, to] : [from, to], want: want === from + step * 5 ? want + step : want, look: "line" } };
  },
  "m01-05": ({ by, pick, one, last }) => {
    const h = by(pick(1, 3), pick(2, 7), pick(3, 8)) * 100, o = pick(1, 9), back = last || (one([true, false]) && by(false, true, true));
    return back ? { art: blocks(h + o), reply: write(`${h + o} − 10 = □`, h + o - 10) } : { art: blocks(h - 10 + o), reply: write(`${h - 10 + o} + 10 = □`, h + o, { slip: [String(h - 100 + o)] }) };
  },
  "m01-06": ({ by, pick }) => {
    const seats = by(30, 50, 100), want = by(pick(12, 27), pick(23, 48), pick(52, 99));
    return { art: { is: "words", line: { key: "seat", vars: { n: want } } }, reply: { type: "mark", from: 1, to: seats, by: 1, named: [], want, look: "seats" } };
  },
  "m01-challenge": ({ pick, one }) => {
    const h = pick(2, 8) * 100, a = one([2, 3]), b = one([2, 3]);
    return { art: { is: "line", from: h - 5, to: h + 5, by: 1, named: [h - a, h, h + b], marks: [h - a, h + b] }, reply: write(`${h - a} → ${h + b}:  □`, a + b) };
  },
};

/** M02 · Hundreds, tens and ones */
const threeDigits = ({ by, pick }: Pick<Tools, "by" | "pick">) => pick(1, by(2, 4, 6)) * 100 + pick(1, by(5, 7, 9)) * 10 + pick(1, 9);
const PLACES: Unit = {
  "m02-01": ({ by, pick, last }) => {
    const h = pick(0, by(1, 2, 3)), t = pick(10, by(12, 14, 15)), o = by(0, 0, pick(1, 6)) + (last ? pick(1, 3) : 0), start: Places = [h, t, o];
    return { reply: { type: "blocks", goal: "trade", start, n: h * 100 + t * 10 + o } };
  },
  "m02-02": (tools) => {
    const { pick, last } = tools, n = last ? pick(2, 6) * 100 + pick(1, 9) : threeDigits(tools);
    return { art: text(n), reply: { type: "blocks", goal: "build", start: [0, 0, 0], n } };
  },
  "m02-03": (tools) => {
    const { step, pick, by, one } = tools;
    const n = step === 5 ? one([pick(2, 9) * 100 + pick(1, 9), pick(2, 9) * 100 + pick(1, 9), 1000]) : threeDigits(tools);
    if (step === 1) return { ask: { key: "ask.m02-03" }, art: { is: "numeral", n, as: "khmer" }, reply: write("□", n) };
    if (step === 2) return { ask: { key: "ask.m02-03-khmer" }, art: text(n), reply: write("□", n, { khmer: true }) };
    if (step === 4) {
      const want = piecesOf(n), extra = piecesOf(pick(1, 9) * 100 + by(20, 30, 40) + pick(1, 9)).filter((w) => !want.includes(w)).slice(0, 2);
      return { ask: { key: "ask.m02-03-words" }, art: text(n), reply: { type: "tiles", n, tiles: [...want, ...extra], want } };
    }
    return { ask: { key: "ask.m02-03-read" }, art: { is: "numeral", n, as: "words" }, reply: write("□", n, { slip: [n === 1000 ? "100" : `${Math.floor(n / 100)}${n % 100 < 10 ? n % 10 : n % 100}0`] }) };
  },
  "m02-04": (tools) => {
    const { one, last } = tools, n = threeDigits(tools), [h, t, o] = placesOf(n);
    if (last) return { reply: write(`${o} + ${h * 100} + ${t * 10} = □`, n) };
    return one([true, false]) ? { reply: write(`${n} = ${h * 100} + □ + ${o}`, t * 10, { slip: [String(t)] }) } : { reply: write(`${n} = □ + ${t * 10} + ${o}`, h * 100, { slip: [String(h)] }) };
  },
  "m02-05": (tools) => {
    const { by, pick } = tools, n = by(pick(2, 8) * 10 + pick(1, 6), pick(1, 3) * 100 + pick(1, 4) * 10 + pick(1, 6), pick(2, 4) * 100 + pick(0, 4) * 10 + pick(1, 6));
    return { art: text(n), reply: { type: "blocks", goal: "other", start: placesOf(n), n } };
  },
  "m02-06": (tools) => {
    const { one } = tools, n = threeDigits(tools), [h, t, o] = placesOf(n), hide = one([0, 1, 2]), parts = [h * 100, t * 10, o];
    return { art: { is: "blocks", sets: [[hide === 0 ? 0 : h, hide === 1 ? 0 : t, hide === 2 ? 0 : o]] }, reply: write(`${parts.map((p, i) => (i === hide ? "□" : p)).join(" + ")} = ${n}`, parts[hide], { slip: [String([h, t, o][hide] === parts[hide] ? parts[hide] + 1 : [h, t, o][hide])] }) };
  },
  "m02-challenge": ({ pick }) => {
    const h = pick(2, 5), o = pick(2, 8);
    return { art: { is: "blocks", sets: [[h, 10, o]] }, reply: write("□", (h + 1) * 100 + o) };
  },
};

/** M03 · Order and patterns */
const SIGNS = [text("<"), text("="), text(">")];
const ORDER: Unit = {
  "m03-01": ({ by, pick, one, last }) => {
    const a = pick(2, 8) * 100 + pick(1, 8) * 10 + pick(1, 8);
    // Close enough that the place that decides has to be found.
    const off = one(by([100, -100], [10, -10, 91, -91], [1, -1, 9, -9, 89, -89, 0])), b = a + off;
    const at = off > 0 ? 0 : off < 0 ? 2 : 1;
    return last ? { art: text(`${a} … ${b}`), reply: inPlace(["less", "same", "greater"].map((k): Art => ({ is: "words", line: { key: `sign.${k}` } })), at) } : { art: text(`${a} □ ${b}`), reply: inPlace(SIGNS, at) };
  },
  "m03-02": ({ by, pick, some, step }) => {
    const h = pick(2, 7) * 100, pool = by([h + 10, h + 150, h - 80, h + 205, h - 145, h + 88], [h - 9, h + 9, h + 90, h - 90, h + 19, h - 19], [h - 1, h + 1, h + 10, h - 10, h + 11, h - 11, h]);
    const five = some(pool, 5).sort((a, b) => a - b), down = step % 2 === 0;
    return { ask: { key: down ? "ask.m03-02-down" : "ask.m03-02" }, reply: order((down ? five.reverse() : five).map((n) => text(n))) };
  },
  "m03-03": ({ by, pick, one, last }) => {
    const jump = one(by([2, 5, 10], [3, 4, 5], [3, 4])), down = last || by(false, false, one([true, false])), start = jump * pick(by(1, 2, 4), by(5, 7, 12));
    const row = [0, 1, 2, 3].map((i) => (down ? start + jump * (3 - i) : start + jump * i));
    return { reply: write(`${row.slice(0, 3).join(", ")}, □`, row[3], { slip: [String(row[3] + (down ? -1 : 1))] }) };
  },
  "m03-04": ({ by, pick, one, last }) => {
    const jump = by(100, 10, one([10, 100])), down = last, start = pick(1, 5) * 100 + pick(jump === 10 ? 5 : 0, 9) * 10 + pick(1, 9), row = [0, 1, 2, 3].map((i) => start + jump * (down ? 3 - i : i));
    return { reply: write(`${row.slice(0, 3).join(", ")}, □`, row[3], { slip: [String(row[3] + (jump === 10 ? 90 : -90))] }) };
  },
  "m03-05": ({ by, pick, one }) => ({ reply: { type: "pairs", name: one(FRIENDS), n: by(pick(5, 10), pick(9, 14), pick(13, 20)) } }),
  "m03-06": ({ by, pick, one, last }) => {
    const jump = one(by([2, 5, 10], [3, 4, 6], [20, 25, 50])), start = pick(1, 9) * (jump > 10 ? jump : 1), row = [0, 1, 2, 3, 4].map((i) => start + jump * i), at = last ? 1 : by(4, 3, 2);
    return { reply: write(row.map((n, i) => (i === at ? "□" : n)).join(", "), row[at]) };
  },
  "m03-challenge": ({ pick, some }) => {
    const h = pick(2, 7) * 100;
    return { reply: order(some([h - 10, h - 1, h + 9, h - 91, h + 90, h], 5).sort((a, b) => a - b).map((n) => text(n))) };
  },
};

/** M12 · Reasonable answers */
const ROUNDING: Unit = {
  "m12-01": ({ by, pick, last }) => {
    const h = by(0, 0, pick(1, 8) * 100), t = h + pick(1, 8) * 10, n = t + pick(1, 9);
    return last ? { art: text(n), reply: write([`□ < ${n} < □`], [t, t + 10]) } : { art: { is: "line", from: t - 2, to: t + 12, by: 1, named: [n], marks: [n], ask: [t, t + 10] }, reply: write(`□   ${n}   □`, [t, t + 10], { slip: [String(t), String(t + 20)] }) };
  },
  "m12-02": ({ by, pick }) => {
    const step = by(1, 10, 10), from = by(pick(1, 9) * 10, pick(1, 8) * 100, pick(1, 7) * 100 + 50);
    return { reply: { type: "mark", from, to: from + step * 10, by: step, named: [from, from + step * 10], want: from + step * 5, look: "line" } };
  },
  "m12-03": ({ step, pick, by }) => {
    // Tens and hundreds take turns, and a halfway number is always met.
    const hundreds = step % 2 === 0 || step === 5, size = hundreds ? 100 : 10, from = hundreds ? pick(1, 8) * 100 : pick(by(2, 12, 24), by(9, 40, 88)) * 10;
    const over = step === 3 || step === 4 ? size / 2 : hundreds ? pick(1, 9) * 10 + pick(1, 9) : pick(1, 9), n = from + (over % size === 0 ? 1 : over), near = over * 2 >= size ? from + size : from;
    return { ask: { key: hundreds ? "ask.m12-03-hundred" : "ask.m12-03" }, art: { is: "line", from, to: from + size, by: size / 10, named: [from, from + size], marks: [n] }, reply: write(`${n} → □`, near, { slip: [String(near === from ? from + size : from)] }) };
  },
  "m12-04": ({ by, pick, last, one }) => {
    const near = () => { const t = pick(by(1, 2, 3), by(4, 6, 6)) * 10, off = one(by([-1, 1], [-2, -1, 1, 2], [-3, -2, 2, 3])); return [t, t + off]; };
    const [a, m] = near(), [b, n] = near(), [x, y] = [`${m} + ${n}`, `□ + □ = □`];
    return { art: last ? { is: "cards", cards: [{ name: "mango", label: String(m) }, { name: "orange", label: String(n) }], signs: ["+"] } : text(x), reply: write(y, [a, b, a + b], { slip: [String(a), String(b), String(a + b + 10)] }) };
  },
  "m12-05": ({ by, pick, one }) => {
    const a = pick(2, by(4, 6, 8)) * 10, b = pick(1, by(3, 4, 6)) * 10, m = a - pick(1, 2), n = b + pick(1, 3), good = one([true, false]), said = m + n + (good ? 0 : one([100, -30, 50]));
    return { art: text(`${m} + ${n} = ${said}`), reply: write(`${a} + ${b} = □`, a + b, { verdict: good }) };
  },
  "m12-06": ({ by, pick, last, one }) => {
    const start = pick(by(5, 12, 20), by(12, 30, 45)), more = pick(3, by(6, 9, 15)), less = pick(2, by(5, 8, 12)), end = start + more - less;
    return { art: { is: "cards", cards: [{ name: last ? one(GOODS) : undefined, label: "?" }, { label: `+ ${more}` }, { label: `− ${less}` }, { label: String(end) }], signs: [">", ">", ">"] }, reply: write([`${end} + ${less} = □`, `□ − ${more} = □`], [end + less, end + less, start]) };
  },
  "m12-challenge": ({ pick }) => {
    const a = pick(3, 5) * 10, b = pick(2, 4) * 10, m = a - pick(1, 2), n = b + pick(1, 2);
    return { art: text(`${m} + ${n} = ${m + n + 100}`), reply: write([`${a} + ${b} = □`, `${m} + ${n} = □`], [a + b, m + n], { verdict: false }) };
  },
};

export const NUMBERS: Unit = { ...COUNTING, ...PLACES, ...ORDER, ...ROUNDING };
