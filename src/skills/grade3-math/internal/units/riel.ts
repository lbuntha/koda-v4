import { text, type Art, type Reply, type Tools, type Unit } from "../../../kit/board";
import { setsOf, waysToPay } from "../../../kit/board/answers";
import { c, fill, until } from "./parts";

const NOTES = [100, 200, 500, 1000, 2000, 5000, 10000];
/** What a small shop sells, and about what it costs in hundreds of riel. */
const SHOP: Readonly<Record<string, readonly [number, number]>> = {
  banana: [5, 12], egg: [5, 8], orange: [8, 15], pen: [10, 20], bread: [15, 25], mango: [15, 28], milk: [20, 32], juice: [22, 35], book: [25, 45], ball: [35, 55], cake: [30, 50], cap: [40, 60],
};
type Item = { name: string; price: number };
function buy({ some, pick }: Pick<Tools, "some" | "pick">, count: number): Item[] {
  return some(Object.keys(SHOP), count).map((name) => ({ name, price: pick(...(SHOP[name] as [number, number])) * 100 }));
}
const costOf = (items: readonly Item[]) => items.reduce((sum, { price }) => sum + price, 0);
/** The smallest note that pays for it, and is not the price itself. */
const noteFor = (cost: number) => NOTES.find((n) => n >= 2000 && n > cost)!;

/** What is swapped, by size. */
const SWAPS: readonly (readonly number[][])[] = [
  [[1000], [2000], [1000, 500], [500, 500], [1000, 1000], [500, 200, 200, 100]],
  [[5000], [2000, 1000], [2000, 2000], [5000, 1000], [1000, 1000, 1000], [2000, 500, 500]],
  [[10000], [5000, 2000], [5000, 5000], [5000, 2000, 1000], [2000, 2000, 1000], [2000, 2000, 2000, 2000]],
];
/** Every price that can be paid in just so many ways. */
const WAYS = [[500, 1000], [1000, 2000], [500, 1000, 2000], [1000, 2000, 5000], [200, 500], [200, 500, 1000], [2000, 5000], [5000, 1000], [500, 2000]].flatMap((list) => {
  const from = [...list].sort((a, b) => a - b);
  return Array.from({ length: 20 }, (_, i) => (i + 1) * 500).map((want) => ({ want, from, ways: waysToPay({ want, from }).length }));
});

/** M05 · Riel at the shop */
export const RIEL: Unit = {
  "m05-01": ({ one, by }) => {
    const notes = one(by(SWAPS[0], SWAPS[1], SWAPS[2])), want = notes.reduce((a, b) => a + b, 0);
    return { art: { is: "notes", notes }, reply: { type: "pay", want, from: NOTES.filter((n) => n <= want && n !== Math.max(...notes)).slice(-3), ways: 1 } };
  },
  "m05-02": (tools) => {
    const { step, by } = tools, count = step < 3 ? 2 : 3;
    // Some sets fit and some do not.
    const { items, most } = until(() => {
      const list = buy(tools, by(4, 5, 6)), priced = list.map(({ name, price }) => ({ name, label: `${c(price)} ៛`, value: price }));
      const sums = setsOf({ type: "pick", items: priced, count, most: 1e9 }).map((set) => set.reduce((sum, i) => sum + priced[i].value, 0)).sort((a, b) => a - b);
      return { items: priced, most: Math.ceil(sums[Math.floor(sums.length * 0.4)] / 500) * 500, top: sums[sums.length - 1] };
    }, (made) => made.most < made.top && made.most <= 10000);
    return { ask: { key: count === 2 ? "ask.m05-02" : "ask.m05-02-three" }, art: { is: "bill", have: most, items: [] }, reply: { type: "pick", items, count, most } };
  },
  "m05-03": (tools) => {
    const items = until(() => buy(tools, tools.by(1, 2, 3)), (list) => costOf(list) < 9800), have = noteFor(costOf(items)), want = have - costOf(items);
    return { art: { is: "bill", have, paid: true, items }, reply: { type: "pay", want, from: NOTES.filter((n) => n <= want && n < 10000), ways: 1 } };
  },
  "m05-04": (tools) => {
    const { one } = tools, items = until(() => buy(tools, 2), (list) => costOf(list) < 9500), cost = costOf(items), paid = noteFor(cost), fine = one([true, false]), off = one([-500, 500, 1000]);
    // A shop never asks for more than it was given.
    const wrong = cost + off > paid || cost + off <= 0 ? cost - 100 : cost + off;
    // The adding is wrong, or only the change is.
    const badSum = !fine && one([true, false]), total = badSum ? wrong : cost, change = fine ? paid - cost : badSum ? paid - wrong : paid - cost + Math.abs(off);
    const art: Art = { is: "receipt", items, total, paid, change };
    return { art, reply: fill([`${items.map(({ price }) => c(price)).join(" + ")} = □`, `${c(paid)} − □ = □`], [cost, cost, paid - cost], { verdict: fine }) };
  },
  "m05-05": ({ one, by }) => {
    const ways = by(2, 3, 4), { want, from } = one(WAYS.filter((w) => w.ways === ways));
    const reply: Reply = { type: "pay", want, from, ways };
    return { ask: { key: `ask.m05-05-${ways}` }, art: text(`${c(want)} ៛`), reply };
  },
  "m05-challenge": (tools) => {
    const items = until(() => buy(tools, 2), (list) => costOf(list) > 4000 && costOf(list) < 9800), cost = costOf(items);
    return { art: { is: "bill", have: 10000, paid: true, items }, reply: fill([`${items.map(({ price }) => c(price)).join(" + ")} = □`, `${c(10000)} − □ = □`], [cost, cost, 10000 - cost]) };
  },
};
