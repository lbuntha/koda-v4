import { placesOf, text, wide, choose, type Art, type Reply, type Unit } from "../../../kit/board";
import { c, cards, fill, numberOf, until, type Few } from "./parts";

const column = (a: number, b: number, op: "+" | "−"): Reply => ({ type: "column", a, b, op });
/** In which columns something is traded: 1 is the tens, 2 the hundreds, 3 the thousands. */
const tradesIn = (a: number, b: number, op: "+" | "−"): number[] => {
  const digit = (n: number, p: number) => Math.floor(n / 10 ** p) % 10, found: number[] = [];
  let carry = 0;
  for (let p = 0; p < 4; p += 1) {
    carry = (op === "+" ? digit(a, p) + digit(b, p) + carry > 9 : digit(a, p) - digit(b, p) - carry < 0) ? 1 : 0;
    if (carry) found.push(p + 1);
  }
  return found;
};
const four = ({ pick }: Few, lo = 1, hi = 8) => pick(lo * 1000 + 111, hi * 1000 + 999);

/** M03 · Adding big numbers */
const ADDING: Unit = {
  "m03-01": ({ by, pick }) => {
    const to = pick(1, by(4, 7, 9)) * 1000, gap = by(pick(1, 9), pick(1, 9) * 10, pick(11, 89)), more = by(pick(1, 8), pick(1, 9) * 10, pick(11, 300)), a = to - gap;
    const art: Art = { is: "line", from: to - 10, to: to + 10, by: 1, named: [to], marks: [a] };
    return { ...(by(true, false, false) && { art }), reply: fill([`${c(a)} + □ = ${c(to)}`, `${c(a)} + ${c(gap + more)} = □`], [gap, to + more], { slip: [String(gap), String(to + gap + more)] }) };
  },
  "m03-02": (tools) => {
    const { step, by, pick } = tools, two = by(true, step === 2, false);
    const [a, b] = until(() => [four(tools, 1, by(3, 6, 8)), two ? pick(12, 98) : pick(112, 989)], ([x, y]) => tradesIn(x, y, "+").length === 1 && x + y < 10000);
    const laid = (shift: number): Art => ({ is: "sum", a, b, op: "+", shift });
    return step === 1 || step === 4 ? { ask: { key: "ask.m03-02-line" }, reply: wide(choose(laid(0), laid(1), ...(b < 100 ? [laid(2)] : [text(`${c(a)} + ${c(b * 10)}`)]))) } : { reply: column(a, b, "+") };
  },
  "m03-03": (tools) => {
    const { by, pick } = tools;
    const [a, b] = until(() => [four(tools, 1, by(4, 5, 6)), by(pick(112, 989), four(tools, 1, 3), four(tools, 1, 3))], ([x, y]) => tradesIn(x, y, "+").length === 2 && x + y < 10000);
    return { reply: column(a, b, "+") };
  },
  "m03-04": ({ by, pick, one }) => {
    const off = by(60, 200, 380), [x, y] = until(() => [pick(1, 6), pick(1, 6)], ([p, q]) => p + q <= 9), near = (n: number) => n * 1000 + one([-1, 1]) * pick(Math.floor(off / 3), off);
    const a = near(x), b = near(y), fine = one([true, false]), shown = fine ? a + b : a + b + one(x + y > 4 ? [-2000, 2000, 3000] : [2000, 3000]);
    return { art: text(`${c(a)} + ${c(b)} = ${c(shown)}`), reply: fill("□ + □ = □", [x * 1000, y * 1000, (x + y) * 1000], { verdict: fine }) };
  },
  "m03-05": ({ by, pick, some }) => {
    const exact = by(1000, pick(2, 4) * 1000, pick(5, 9) * 1000), part = by(10, 50, 50);
    const list = until(() => {
      // Two of them make a round hundred or thousand.
      const a = pick(2, Math.floor(exact / part / 2)) * part, round = Math.ceil((a + 1) / by(100, 500, 1000)) * by(100, 500, 1000), b = round - a;
      return [a, b, exact - a - b, ...Array.from({ length: by(1, 2, 3) }, () => pick(2, Math.floor(exact / part) - 2) * part)];
    }, (all) => all.every((n) => n > 0) && new Set(all).size === all.length);
    return { art: text(c(exact)), reply: { type: "pick", count: 3, exact, items: some(list, list.length).map((value) => ({ label: c(value), value })) } };
  },
  "m03-challenge": (tools) => {
    const [a, b] = until(() => [four(tools, 1, 5), four(tools, 1, 3)], ([x, y]) => tradesIn(x, y, "+").length === 2 && x + y < 10000);
    /** Every column added, and every trade forgotten. */
    const forgot = numberOf([...String(a)].map((d, i) => (Number(d) + Number(String(b)[i])) % 10));
    return { art: text(`${c(a)} + ${c(b)} = ${c(forgot)}`, true), reply: column(a, b, "+") };
  },
};

/** M04 · Taking away big numbers */
const TAKING: Unit = {
  "m04-01": ({ by, pick }) => {
    const to = pick(1, by(4, 7, 9)) * 1000, gap = by(pick(1, 9) * 10, pick(2, 29), pick(11, 99)), more = by(pick(1, 9) * 10, pick(2, 20) * 10, pick(11, 399)), a = to + more, b = to - gap;
    const art: Art = { is: "line", from: to - 100, to: to + 100, by: 10, named: [to], marks: [b, a] };
    return { ...(by(true, false, false) && { art }), reply: fill([`${c(b)} + □ = ${c(to)}`, `${c(to)} + □ = ${c(a)}`, `${c(a)} − ${c(b)} = □`], [gap, more, gap + more], { slip: [gap, more, Math.abs(gap - more) || gap].map(String) }) };
  },
  "m04-02": (tools) => {
    const { step, pick, by } = tools;
    if (step === 1) {
      const a = [pick(2, 4), pick(2, 4), pick(2, 4), pick(0, 3)], b = [pick(0, 1), pick(0, 2), pick(0, 1), pick(a[3] + 1, 7)], [n, take] = [numberOf(a), numberOf(b)];
      return { ask: { key: "ask.m04-02-mat" }, reply: { type: "blocks", goal: "take", start: a, n, take: placesOf(take, 4), total: n - take }, art: text(`${c(n)} − ${c(take)}`) };
    }
    const [a, b] = until(() => [four(tools, 2, 8), by(pick(112, 989), pick(112, 989), four(tools, 1, 5))], ([x, y]) => x - y > 100 && tradesIn(x, y, "−").length === 1);
    return { reply: column(a, b, "−") };
  },
  "m04-03": ({ by, pick }) => {
    const [a, b] = until(() => [numberOf([pick(2, 9), by(pick(1, 9), 0, 0), 0, by(pick(1, 5), pick(1, 5), 0)]), by(pick(112, 989), pick(112, 989), pick(1112, 7989))], ([x, y]) => x - y > 100 && y % 10 > x % 10 && Math.floor(y / 10) % 10 > 0);
    return { reply: column(a, b, "−") };
  },
  "m04-04": (tools) => {
    const { by, pick, one } = tools, [a, b] = until(() => [four(tools, 2, 9), by(pick(112, 989), four(tools, 1, 4), four(tools, 1, 6))], ([x, y]) => x - y > 1200), fine = one([true, false]);
    const left = a - b + (fine ? 0 : one([-100, 100, -10, 10, -1000]));
    return { art: text(`${c(a)} − ${c(b)} = ${c(left)}`), reply: fill(`${c(left)} + ${c(b)} = □`, left + b, { verdict: fine }) };
  },
  "m04-05": ({ by, pick }) => {
    const round = by(pick(1, 5) * 100, pick(4, 9) * 100, pick(1, 4) * 1000), gap = pick(1, by(3, 5, 9)), b = round - gap, a = round + pick(101, by(400, 900, 4000)), sum = `${c(a)} − ${c(b)}`;
    return { reply: fill([`${sum} = □ − ${c(round)}`, `${sum} = □`], [a + gap, a - b], { slip: [a - gap, a - gap - round].map(String) }) };
  },
  "m04-challenge": ({ pick }) => {
    const a = pick(3, 9) * 1000 + pick(1, 6), b = pick(1, Math.floor(a / 1000) - 2) * 1000 + pick(112, 989);
    return { art: cards({ name: "box", label: c(a) }, { line: { key: "arrived", vars: { n: c(b) } } }), reply: column(a, b, "−") };
  },
};
export const SUMS: Unit = { ...ADDING, ...TAKING };
