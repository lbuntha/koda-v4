import { cellsOf } from "../../../kit/board/answers";
import { choose, grouped, placesOf, text, words, write, type Art, type Places, type Reply, type Tools, type Unit } from "../../../kit/board/question";
import { cards } from "./facts";
import { FRIENDS, GOODS } from "./numbers";

type Few = Pick<Tools, "by" | "pick">;
const blocks = (...numbers: number[]): Art => ({ is: "blocks", sets: numbers.map((n) => placesOf(n)) });
/** Take `b` from `a` on the mat, opening whatever has to be opened. */
const takeOnMat = (a: number, b: number): Reply => ({ type: "blocks", goal: "take", start: placesOf(a), n: a, take: placesOf(b), total: a - b });
/** Both numbers together on the mat, not traded yet. */
const addOnMat = (a: number, b: number): Reply => ({ type: "blocks", goal: "trade", start: placesOf(a).map((v, i) => v + placesOf(b)[i]) as Places, n: a + b, total: a + b });
const sum = (a: number, b: number, op: "+" | "−"): Art => ({ is: "sum", a, b, op });

/** 52 − 28: the ones are short. */
const short = ({ by, pick }: Few): [number, number] => { const o = pick(0, by(3, 5, 7)), t = pick(by(3, 4, 6), by(5, 7, 9)); return [t * 10 + o, pick(1, t - 1) * 10 + pick(o + 1, 9)]; };

/** M08 · Two-digit subtraction */
const TWO_DIGITS: Unit = {
  "m08-01": ({ by, pick }) => {
    const n = pick(by(4, 6, 8), by(6, 8, 9)) * 10 + pick(1, 9), tens = pick(2, by(3, 4, 5));
    return { reply: { type: "hop", start: n, from: n - 70 < 0 ? n % 10 : n - 70, to: n, hop: -10, hops: tens, line: `${n} − ${tens * 10} = □`, want: n - tens * 10 } };
  },
  "m08-02": ({ by, pick, last, one }) => {
    const [t, o] = [pick(by(3, 5, 7), by(5, 8, 9)), pick(3, 9)], b = pick(1, t - 1) * 10 + pick(1, o), a = t * 10 + o;
    return last ? { art: cards([{ name: one(GOODS), label: String(a) }, { line: { key: "sold", vars: { n: b } } }], ">"), reply: write("□", a - b) } : { ...(by(true, false, false) && { art: blocks(a) }), reply: write(`${a} − ${b} = □`, a - b) };
  },
  "m08-03": (tools) => { const [a, b] = short(tools); return { art: sum(a, b, "−"), reply: takeOnMat(a, b) }; },
  "m08-04": (tools) => { const [a, b] = short(tools); return { reply: { type: "column", a, b, op: "−" } }; },
  "m08-05": ({ step, by, pick, last, one }) => {
    if (step < 3) { const a = pick(6, 10) * 5, hops = pick(2, by(3, 4, 5)); return { reply: { type: "hop", start: a, from: Math.max(0, a - 40), to: a, hop: -5, hops, line: `${a} − ${hops * 5} = □`, want: a - hops * 5 } }; }
    const t = pick(by(3, 5, 7), by(5, 8, 9)) * 10, b = pick(1, t / 10 - 2) * 10 + pick(1, 9);
    return last ? { art: cards([{ name: one(FRIENDS), label: String(t) }, { line: { key: "goAway", vars: { n: b } } }], ">"), reply: write("□", t - b) } : { reply: write(`${t} − ${b} = □`, t - b, { slip: [String(t - b + 10)] }) };
  },
  "m08-06": (tools) => {
    const [a, b] = short(tools), { step, one } = tools, good = step === 1 ? true : step === 2 ? false : one([true, false]), said = a - b + (good ? 0 : one([-1, 10, 1]));
    return { art: text(`${a} − ${b} = ${said}`), reply: write(`${said} + ${b} = □`, said + b, { verdict: good }) };
  },
  "m08-challenge": ({ pick }) => { const a = pick(5, 9) * 10, b = pick(2, a / 10 - 2) * 10 + pick(3, 8); return { art: sum(a, b, "−"), reply: takeOnMat(a, b) }; },
};

/** Two numbers whose columns do, or do not, go over ten. */
const adding = ({ pick, by }: Few, onesOver: boolean, tensOver: boolean, most = 999): [number, number] => {
  for (;;) {
    const a = pick(1, by(3, 5, 7)) * 100 + pick(0, 9) * 10 + pick(1, 9), b = pick(1, by(3, 4, 6)) * 100 + pick(0, 9) * 10 + pick(1, 9);
    const ones = (a % 10) + (b % 10), tens = (Math.floor(a / 10) % 10) + (Math.floor(b / 10) % 10);
    if (a + b <= most && (ones > 9) === onesOver && ones !== 10 && (tensOver ? tens > 9 : tens + (onesOver ? 1 : 0) < 10)) return [a, b];
  }
};
/** M10 · Three-digit addition */
const ADDING: Unit = {
  "m10-01": ({ by, pick, last, one }) => {
    const a = pick(1, by(3, 5, 6)) * 100, b = pick(1, by(3, 4, 3)) * 100, extra = by(0, 0, pick(1, 9) * 10 + pick(1, 9));
    return last ? { art: cards([{ name: "book", label: String(a) }, { name: one(GOODS), label: String(b) }], "+"), reply: write("□", a + b) } : { ...(by(true, false, false) && { art: blocks(a, b) }), reply: write(`${a + extra} + ${b} = □`, a + extra + b, { slip: [String((a + b) / 100 + extra)] }) };
  },
  "m10-02": ({ by, pick }) => {
    const a = pick(1, 8) * 100 + pick(1, 9) * 10 + pick(1, 9), b = by(pick(11, 89), pick(11, 99), pick(2, 9)), far = b < 10 ? 2 : 1;
    return { art: text(`${a} + ${b}`), reply: choose({ is: "sum", a, b, op: "+" }, { is: "sum", a, b, op: "+", shift: far }, { is: "sum", a: a + (b < 10 ? 10 : 1), b, op: "+", shift: b < 10 ? 1 : 0 }) };
  },
  "m10-03": (tools) => { const [a, b] = adding(tools, false, false); return tools.last ? { art: cards([{ name: "mango", label: String(a) }, { name: "orange", label: String(b) }], "+"), reply: write("□", a + b) } : { reply: { type: "column", a, b, op: "+" } }; },
  "m10-04": (tools) => { const [a, b] = adding(tools, true, false, 699); return { art: sum(a, b, "+"), reply: addOnMat(a, b) }; },
  "m10-05": (tools) => { const [a, b] = adding(tools, false, true, 799); return { art: sum(a, b, "+"), reply: addOnMat(a, b) }; },
  "m10-06": (tools) => {
    const { last, pick } = tools;
    // The last one fills the thousand.
    if (last) { const a = pick(2, 7) * 100 + pick(1, 8) * 10 + pick(1, 9); return { reply: { type: "column", a, b: 1000 - a, op: "+" } }; }
    const [a, b] = adding(tools, true, true); return { reply: { type: "column", a, b, op: "+" } };
  },
  "m10-challenge": (tools) => { const [a, b] = adding({ ...tools, by: (...s) => s[0] }, true, true, 599); return { art: cards([{ name: "seedling", label: String(a) }, { name: "seedling", label: String(b) }], "+"), reply: { type: "column", a, b, op: "+" } }; },
};

const digits = (n: number) => placesOf(n);
/** A number to take from, and one to take, where the columns that are short are the ones named. */
const taking = ({ pick, by }: Few, ones: boolean, tens: boolean): [number, number] => {
  for (;;) {
    const a = pick(2, by(4, 6, 9)) * 100 + pick(1, 9) * 10 + pick(1, 8), b = pick(by(0, 1, 1), Math.floor(a / 100) - 1) * 100 + pick(1, 9) * 10 + pick(1, 9);
    const [, at, ao] = digits(a), [, bt, bo] = digits(b);
    if (b < a && ao < bo === ones && (at - (ones ? 1 : 0) < bt) === tens && a - b > 9) return [a, b];
  }
};
/** 304 − 126: no tens to open. */
const zero = ({ pick, by }: Few): [number, number] => { const h = pick(2, by(4, 6, 8)), o = pick(1, 6); return [h * 100 + o, pick(0, h - 2) * 100 + pick(1, 8) * 10 + pick(o + 1, 9)]; };
/** M11 · Three-digit subtraction */
const TAKING: Unit = {
  "m11-01": ({ by, pick, last, one }) => {
    const h = pick(by(4, 6, 7), 9), less = pick(1, h - 2), extra = by(0, pick(1, 9), pick(1, 9) * 10 + pick(1, 9)), a = h * 100 + extra;
    return last ? { art: cards([{ name: one(GOODS), label: String(a) }, { line: { key: "sold", vars: { n: less * 100 } } }], ">"), reply: write("□", a - less * 100) } : { ...(by(true, false, false) && { art: blocks(a) }), reply: write(`${a} − ${less * 100} = □`, a - less * 100, { slip: [String(a - less * 10)] }) };
  },
  "m11-02": (tools) => { const [a, b] = taking(tools, false, false); return tools.last ? { reply: write(`${a} − ${b} = □`, a - b) } : { reply: { type: "column", a, b, op: "−" } }; },
  "m11-03": (tools) => { const { step } = tools, [a, b] = taking({ ...tools, by: (...s) => s[Math.min(1, tools.size)] }, step % 2 === 1, step % 2 === 0); return { art: sum(a, b, "−"), reply: takeOnMat(a, b) }; },
  "m11-04": (tools) => { const [a, b] = zero(tools); return { art: sum(a, b, "−"), reply: takeOnMat(a, b) }; },
  "m11-05": (tools) => { const [a, b] = tools.last ? zero(tools) : taking(tools, true, true); return { reply: { type: "column", a, b, op: "−" } }; },
  "m11-06": (tools) => {
    const [a, b] = taking(tools, true, false), { step, one } = tools, good = step === 1 ? true : step === 2 ? false : one([true, false]), said = a - b + (good ? 0 : one([-10, a < 990 ? 10 : -10, a < 900 ? 100 : -1]));
    return { art: text(`${a} − ${b} = ${said}`), reply: write(`${said} + ${b} = □`, said + b, { verdict: good }) };
  },
  "m11-challenge": ({ pick }) => { const a = pick(2, 5) * 100 + pick(3, 8) * 10 + pick(1, 4), b = pick(1, 2) * 10 + pick(5, 9); return { art: sum(a, b, "−"), reply: takeOnMat(a, b) }; },
};

/** Which boxes a column sum opens is worked out in one place. */
export const changes = (a: number, b: number, op: "+" | "−") => cellsOf({ a, b, op }).filter((c) => c.top && c.want).length;

const PRICES = { mango: 300, banana: 200, bread: 400, egg: 500, "carrot-big": 100, cake: 600, orange: 300 } as const;
/** M16 · Riel at the market */
const things = ({ some }: Pick<Tools, "some">, count: number) => some(Object.keys(PRICES), count);
const riel = " ៛";
const MONEY: Unit = {
  "m16-01": ({ by, pick, one, last }) => {
    const n = pick(by(1, 3, 1), by(5, 9, 9)) * 100 + by(0, 0, 50), name = one(GOODS), price: Art = { is: "bill", items: [{ name, price: n }] };
    const said = (v: number): Art => ({ is: "numeral", n: v, as: "words", riel: true });
    return last ? { ask: { key: "ask.m16-01-write" }, art: said(n), reply: write(`□${riel}`, n) } : { art: price, reply: choose(said(n), said(n > 500 ? n - 200 : n + 200), said(n % 100 ? n - 50 : Math.floor(n / 10))) };
  },
  "m16-02": ({ by, pick, one }) => { const n = pick(by(2, 6, 8), by(5, 8, 10)) * 100; return { art: { is: "bill", items: [{ name: one(GOODS), price: n }] }, reply: { type: "pay", want: n, from: [100, 500], ways: 1 } }; },
  "m16-03": ({ by, one }) => { const n = one(by([500, 600], [700, 800], [900, 1000])); return { art: { is: "bill", items: [{ name: one(GOODS), price: n }] }, reply: { type: "pay", want: n, from: [100, 500], ways: 2 } }; },
  "m16-04": (tools) => {
    const { by, pick } = tools, [x, y] = things(tools, 2), a = pick(1, by(3, 5, 6)) * 100, b = pick(1, by(3, 4, 4)) * 100;
    return { art: { is: "bill", items: [{ name: x, price: a }, { name: y, price: b }] }, reply: write(`□${riel}`, a + b, { slip: [String(Math.abs(a - b) || 100)] }) };
  },
  "m16-05": (tools) => {
    const { by, pick, last } = tools, [x] = things(tools, 1), have = by(500, 1000, 1000), price = pick(by(1, 5, 2), by(4, 9, 9)) * 100, art: Art = { is: "bill", have, items: [{ name: x, price }] };
    return last ? { ask: { key: "ask.m16-05-give" }, art, reply: { type: "pay", want: have - price, from: [100, 500], ways: 1 } } : { art, reply: write(`${grouped(have)} − ${price} = □${riel}`, have - price, { slip: [String(have + price)] }) };
  },
  "m16-06": (tools) => {
    const { by, pick } = tools, [x, y] = things(tools, 2), a = pick(1, by(3, 4, 6)) * 100, b = pick(2, by(3, 4, 5)) * 100, have = 100 * pick(Math.max(3, (a + b) / 100 - 2), (a + b) / 100 + 3), left = have - a - b;
    const enough = (n: number) => words("enough", { n: grouped(n) }), less = (n: number) => words("notEnough", { n: grouped(n) }), exact = words("exactly");
    const right = left > 0 ? enough(left) : left < 0 ? less(-left) : exact, off = Math.abs(left) || 100;
    return { art: { is: "bill", have, items: [{ name: x, price: a }, { name: y, price: b }] }, reply: choose(right, left > 0 ? less(off) : enough(off), left === 0 ? less(off) : exact) };
  },
  "m16-challenge": (tools) => { const { pick } = tools, [x, y] = things(tools, 2), a = pick(2, 4) * 100, b = pick(2, 5) * 100; return { art: { is: "bill", have: 1000, items: [{ name: x, price: a }, { name: y, price: b }] }, reply: { type: "pay", want: 1000 - a - b, from: [100, 500], ways: 1 } }; },
};

export const COLUMNS: Unit = { ...TWO_DIGITS, ...ADDING, ...TAKING, ...MONEY };
