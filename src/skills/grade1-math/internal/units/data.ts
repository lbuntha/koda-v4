import { choose, inPlace, text, type, wide, words, type Art, type Tools, type Unit } from "../question";
import { TRUE_FALSE } from "./numbers";

/** What a class might vote for, three at a time. */
const VOTES = [["mango", "banana", "orange"], ["cat", "dog", "rabbit"], ["ball", "kite", "book"], ["fish", "egg", "bread"], ["bus", "car", "boat"]];
const three = ({ one, pick }: Pick<Tools, "one" | "pick">, most: number) => {
  const names = one(VOTES);
  let counts = names.map(() => pick(1, most));
  // One is always the most and one the fewest, so comparing has an answer.
  while (new Set(counts).size < 3) counts = names.map(() => pick(1, most));
  return { names, counts };
};
const mixed = (names: string[], counts: number[], { some, pick }: Pick<Tools, "some" | "pick">): Art => {
  const things = names.flatMap((name, i) => Array<string>(counts[i]).fill(name));
  return { is: "scatter", things: some(things, things.length), seed: pick(1, 9999) };
};
const graph = (names: string[], counts: number[]): Art => ({ is: "graph", rows: names.map((name, i) => ({ name, count: counts[i] })) });

/** Sentences written for these lessons: `<set>.<n>.ask` with `yes`, `a` and `b`. */
export const SAID = 6;
const sentences = (set: string): ((tools: Tools) => ReturnType<Unit[string]>) => ({ pick, step }) => {
  const n = (step - 1) * 2 + pick(0, 1);
  const reply = choose(words(`${set}.${n}.yes`), words(`${set}.${n}.a`), words(`${set}.${n}.b`));
  return { ask: { key: `${set}.${n}.ask` }, reply: wide(reply) };
};

/** Votes, tallies and graphs. */
export const DATA: Unit = {
  "good-question": sentences("survey"),
  "count-votes": (tools) => {
    const { names, counts } = three(tools, tools.by(3, 4, 5));
    return { art: mixed(names, counts, tools), reply: { type: "graph", names, begin: [0, 0, 0], want: counts } };
  },
  "tally-fives": ({ by, pick }) => {
    const count = by(pick(4, 9), pick(9, 14), pick(14, 20));
    return { art: { is: "tally", count }, reply: type(count) };
  },
  "finish-graph": (tools) => {
    const { names, counts } = three(tools, tools.by(4, 5, 6)), at = tools.pick(0, 2);
    // One row is empty; from step 2, another is wrong as well, and the question says so.
    const begin = counts.map((c, i) => (i === at ? 0 : tools.step > 1 && i === (at + 1) % 3 ? (c > 1 ? c - 1 : c + 1) : c));
    return { ...(tools.step > 1 && { ask: { key: "ask.graph-fix" } }), art: mixed(names, counts, tools), reply: { type: "graph", names, begin, want: counts } };
  },
  "compare-graph": (tools) => {
    const { names, counts } = three(tools, tools.by(5, 6, 6)), key = tools.by("ask.graph-more", "ask.graph-more", tools.one(["ask.graph-more", "ask.graph-all"]));
    return { ask: { key }, art: graph(names, counts), reply: type(key === "ask.graph-all" ? counts[0] + counts[1] + counts[2] : Math.max(...counts) - Math.min(...counts)) };
  },
  "vote-moves": (tools) => {
    const { names, counts } = three(tools, tools.by(3, 4, 5)), [from, to] = tools.some([0, 1, 2], 2);
    return { art: { is: "change", from: names[from], to: names[to] }, reply: { type: "graph", names, begin: counts, want: counts.map((c, i) => c + (i === to ? 1 : i === from ? -1 : 0)) } };
  },
};

const GOODS = ["mango", "banana", "bread", "egg", "pen", "ball", "cake", "book"];

/** Thinking it through. */
export const REASONING: Unit = {
  "find-mistake": ({ by, one, pick }) => {
    const d = by(1, one([2, 10]), one([5, 10, 2])), from = d === 1 ? pick(4, 20) : d === 2 ? pick(1, 5) * 2 : d * pick(1, 4), at = pick(1, 3);
    const row = Array.from({ length: 5 }, (_, i) => from + d * i);
    // Off by enough to see, and never a number that is already in the row.
    row[at] += d === 1 ? pick(5, 8) : d === 2 ? one([-1, 1]) : one([-2, 3]);
    return { reply: inPlace(row.map((n) => text(n)), at) };
  },
  "two-answers": ({ by, pick }) => {
    const want = by(pick(5, 7), pick(8, 10), pick(11, 13));
    return { ask: { key: "ask.two-answers", vars: { n: want } }, reply: { type: "pay", want, from: [1, 2, 3, 4, 5, 6, 7, 8, 9], ways: 2, count: 2, look: "cards" } };
  },
  "test-claim": ({ by, pick, one }) => {
    const a = pick(2, by(5, 8, 9)), b = pick(2, by(4, 7, 9)), more = one([true, false]), n = a + b + one([-2, -1, 1, 2]);
    return { art: text(`${a} + ${b} ${more ? ">" : "<"} ${n}`), reply: inPlace(TRUE_FALSE, (more ? a + b > n : a + b < n) ? 0 : 1) };
  },
  "useful-fact": sentences("useful"),
  "missing-clue": sentences("clueless"),
  "plan-stall": ({ some, pick, by }) => {
    const goods = some(GOODS, 6), have = pick(6, by(8, 10, 12)) * 100;
    const basket = (at: number, total: number): Art => {
      const p = pick(1, total / 100 - 1) * 100;
      return { is: "shop", items: [{ name: goods[at], price: p }, { name: goods[at + 1], price: total - p }] };
    };
    const reply = choose(basket(0, have - by(200, 100, 0)), basket(2, have + by(300, 200, 100)), basket(4, have + by(400, 200, 200)));
    return { art: { is: "shop", have, items: [] }, reply: wide(reply) };
  },
};
