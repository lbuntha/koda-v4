import { choose, grouped, inPlace, order, words, write, type Art, type Reply, type Scene, type Unit } from "../../../kit/board";
import { bestLength, shortest, type Plan } from "../../../kit/board/maps/streets";
import { keys, line, report, riel, row, sortInto, span, until } from "./parts";

const MADE = ["bread", "scarf", "chair", "pot"], CHAINS = ["rice", "krama", "fish", "sugar", "pots"], WEBS = ["a", "b", "c"];
interface Flow { farm: number; mill: number; van: number }
/** What each step can pass on, in sacks: the smallest of them is all that gets through. */
const SACKS = { farm: 4, mill: 12, van: 6 } as const;
export const through = (have: Flow): number => Math.min(...(["farm", "mill", "van"] as const).map((k) => have[k] * SACKS[k]));
const FULL: Flow = { farm: 3, mill: 1, van: 3 };
/** One van can be spared; a farm or the only mill cannot. */
const LINES: [keyof Flow | null, keyof Flow][] = [[null, "mill"], [null, "farm"], ["farm", "mill"], ["van", "mill"], ["farm", "van"], [null, "van"]];
const scene = (off: keyof Flow | null): Scene => ({ is: "supply", steps: [["farm", "farm"], ["mill", "flour"], ["van", "van"]].map(([k, name]) => ({ name, have: FULL[k as keyof Flow], ...(off === k ? { off: 1 } : {}) })) });
const TRADE: Unit = {
  "c07-01": (tools) => { const it = tools.one(MADE), k = (x: string) => keys(`make.${it}.${x}`, 2); return { art: words(`make.${it}.q`), reply: sortInto(tools, ["material", "tool", "work"], [k("m"), k("t"), k("w")]) }; },
  "c07-02": ({ one, by, pick }) => { const c = one(CHAINS), long = by(3, 4, 5), from = pick(1, 6 - long); return { art: words(`chain.${c}.q`), reply: order(span(long).map((i) => words(`chain.${c}.${from + i}`))) }; },
  "c07-03": ({ one, pick, some }) => {
    const w = `web.${one(WEBS)}`, ill = pick(1, 3), p = (i: number) => words(`${w}.p${i}`), others = [1, 2, 3, 4].filter((i) => i !== ill && i !== ill + 1);
    return { art: report(some([1, 2, 3, 4], 4).map((i) => [line(`${w}.p${i}`), line(`${w}.m${i}`), i > 1 ? line(`${w}.m${i - 1}`) : "—"]), { title: line("stops", { x: `@${w}.p${ill}` }), head: ["", line("makes"), line("needs")] }), reply: choose(p(ill + 1), ...some(others, 2).map(p)) };
  },
  "c07-04": ({ some, one, pick, step }) => {
    const side = (off: keyof Flow | null) => ({ label: line(off ? `line.${off}` : "line.all"), scene: scene(off), level: through(off ? { ...FULL, [off]: FULL[off] - 1 } : FULL) });
    const pair = some(one(step === 1 ? LINES.slice(0, 1) : LINES), 2).map(side), days = span(3).map(() => pick(0, 2));
    const results = pair.map((s) => days.map((d) => (s.level ? s.level * 2 + d : 0))), [a, b] = pair.map((s) => s.level);
    return { reply: { type: "trial", sides: pair.map(({ label, scene: drawn }, i) => ({ label, scene: drawn, results: results[i] })), unit: line("unit.sacks"), same: line("same.sacks"), want: a === b ? 2 : a > b ? 0 : 1 } };
  },
  "c07-05": ({ some, pick }) => {
    const need = pick(7, 9), cost = pick(12, 20) * 500, good = { cost, on: need + pick(0, 10 - need) }, late = { cost: cost - pick(1, 4) * 500, on: need - pick(2, 4) }, dear = { cost: cost + pick(1, 4) * 500, on: 10 }, list = some([good, late, dear], 3);
    return { art: report(list.map((s, i) => ["ABC"[i], riel(s.cost), String(s.on)]), { title: line("seller.need", { n: need }), head: [line("sellerWord"), line("price"), line("onTime")] }), reply: row(3, list.indexOf(good)) };
  },
  "c07-challenge": ({ some, one }) => {
    const t = until(() => {
      const [start, via, end] = some(span(16), 3), plan: Plan = { cols: 4, rows: 4, places: [{ at: start, name: "farm" }, { at: via, name: "flour" }, { at: end, name: "stall" }] }, way = shortest(plan, start, via)!, at = one(span(way.length)), now: Plan = { ...plan, closed: [[at ? way[at - 1] : start, way[at]]] };
      return { start, via, end, plan: now, most: bestLength({ plan: now, start, end, via }) };
    }, (x) => x.most >= 4 && x.most <= 8);
    return { reply: { type: "route", ...t } };
  },
};

const GOODS: [name: string, price: number][] = [["pencil-big", 500], ["pen", 1000], ["soap", 1500], ["apple", 1000], ["book", 3000], ["ball", 4000], ["cup", 2500], ["hat", 5000], ["kite", 3500], ["bread", 1500], ["umbrella", 6000], ["sock", 2000]];
/** Things to pick from, of which some sets fit the money and some do not. */
function basket(some: <T>(list: readonly T[], n: number) => T[], count: number, room: (prices: number[]) => number): { reply: Reply; spend: number } {
  const all = (p: number[], n: number): number[] => (n === 0 ? [0] : p.flatMap((v, i) => all(p.slice(i + 1), n - 1).map((s) => s + v)));
  const { list, most } = until(() => { const items = some(GOODS, count === 3 ? 6 : 5); return { list: items, most: room(items.map(([, p]) => p)) }; }, ({ list: l, most: m }) => { const sums = all(l.map(([, p]) => p), count), fit = sums.filter((s) => s <= m).length / sums.length; return fit > 0.15 && fit < 0.55; });
  return { spend: most, reply: { type: "pick", items: list.map(([name, value]) => ({ name, label: riel(value), value })), count, most } };
}
const MONEY: Unit = {
  "c08-01": (tools) => ({ reply: sortInto(tools, ["moneyIn", "moneyOut"], [keys("in.", 5), keys("out.", 5)]) }),
  "c08-02": ({ some, pick, by }) => {
    const save = pick(by(2, 3, 3), by(4, 6, 8)) * 500, { reply, spend } = basket(some, 2, () => pick(6, 12) * 500);
    return { art: report([[line("have"), riel(save + spend)], [line("saveFirst"), riel(save)]]), reply };
  },
  "c08-03": ({ some, pick, by }) => {
    const money = pick(6, 9) * 500, cheap = GOODS.filter(([, p]) => p <= money), dear = GOODS.filter(([, p]) => p > money), skip = by(0, 1, 1) && pick(0, 2) ? 1 : 0;
    const fit = some(cheap, 4 - skip), list = skip ? [fit[0], some(dear, 1)[0], ...fit.slice(1)] : fit, right = 1 + skip, pic = (i: number): Art => ({ is: "picture", name: list[i][0] });
    return { art: report(list.map(([name, price], i) => [String(i + 1), { pic: name }, riel(price)]), { title: line("list.title", { n: grouped(money) }) }), reply: choose(pic(right), ...[1, 2, 3].filter((i) => i !== right).map(pic)) };
  },
  "c08-04": ({ one, pick, by }) => {
    const [name, price] = one(GOODS.filter(([, p]) => p >= 1500)), change = pick(1, by(1, 2, 2)) * 500, up = one([true, true, false]), now = up ? price + change : price - change, have = one(price > 3500 ? [10000, 15000] : by([5000, 10000], [10000], [10000, 20000]));
    return { art: report([[line("have"), riel(have)], [line("oldPrice"), riel(price)]], { title: line(up ? "up" : "down", { n: grouped(change) }), head: [{ pic: name }, ""] }), reply: write(["□ ៛", "□ ៛"], [now, have - now], { labels: [line("newPrice"), line("left")], slip: [String(now), String(have - price)], comma: true }) };
  },
  "c08-05": ({ pick, some, step, one }) => {
    const [a, b] = some([2, 3, 4, 5, 6], 2), each = pick(2, 7) * 100, other = until(() => pick(2, 8) * 100, (v) => v !== each), name = one(["pencil-big", "apple", "egg", "orange"]), same = step === 4 && one([true, false]), [pa, pb] = [each * a, (same ? each : other) * b], [x, y] = [each, same ? each : other];
    const art = report([[line("inBag"), String(a), String(b)], [line("price"), riel(pa), riel(pb)]], { head: [{ pic: name }, line("bagA"), line("bagB")] });
    return step % 2 ? { art, reply: write(["□ ៛", "□ ៛"], [x, y], { labels: [line("oneA"), line("oneB")] }) } : { ask: line("ask.c08-05-pick"), art, reply: inPlace([words("bagA"), words("bagB"), words("bagSame")], x === y ? 2 : x < y ? 0 : 1) };
  },
  "c08-challenge": ({ some, pick }) => {
    const save = pick(4, 8) * 500, { reply, spend } = basket(some, 3, () => pick(10, 16) * 500);
    return { art: report([[line("newLimit"), riel(save + spend)], [line("saveFirst"), riel(save)]]), reply };
  },
};
/** C07 and C08: who makes things and how they travel, and planning with riel. */
export const MARKET: Unit = { ...TRADE, ...MONEY };
