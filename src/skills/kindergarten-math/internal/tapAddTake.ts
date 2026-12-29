import { near, count, range, type Draft, type Drafts, type Tools } from "./draft";
import { words } from "./say";

/** Two groups of at least one, up to `most` in all. */
function twoGroups({ pick, step, mix }: Tools, most = 4 + 2 * step): [number, number] {
  const n = pick(1, most - 1);
  return [n, mix.pick("second", range(1, Math.min(5, most - n)), 1)];
}

/** How the two wrong sums differ from the right one, in each part: around it, both bigger, both smaller. */
const MISSES = [[[0, -1], [1, 0]], [[-1, 0], [0, 1]], [[0, 1], [1, 0]], [[0, -1], [-1, 0]]];
/** A sum and two near misses, one in each part, so both parts have to be checked. */
function sums(n: number, m: number, sign: "+" | "−", { mix, mode }: Pick<Tools, "mix" | "mode">): string[] {
  // Taking away more makes less, so there the second part goes the other way.
  const way = sign === "+" ? 1 : -1;
  const fits = MISSES.map((set) => set.map(([a, b]) => [a, b * way])).filter((set) => set.every(([a, b]) => n + a > 0 && m + b > 0 && (sign === "+" || n + a >= m + b)));
  return [[0, 0], ...mix.pick(`sums-${mode}`, fits, 1)].map(([a, b]) => `${n + a} ${sign} ${m + b}`);
}

type Tale = keyof typeof words.tales;
/** What each story is about, and its two numbers: the words are recorded whole. */
export const TALES: Record<Tale, { thing: string; n: number; m: number }> = {
  "join-1": { thing: "bird", n: 3, m: 2 }, "join-2": { thing: "duck", n: 4, m: 1 }, "join-3": { thing: "apple", n: 5, m: 3 },
  "join-4": { thing: "frog", n: 2, m: 4 }, "join-5": { thing: "cat", n: 6, m: 2 },
  "take-1": { thing: "bird", n: 5, m: 2 }, "take-2": { thing: "apple", n: 6, m: 1 }, "take-3": { thing: "duck", n: 7, m: 3 },
  "take-4": { thing: "orange", n: 8, m: 4 }, "take-5": { thing: "frog", n: 4, m: 4 },
};
function story(kind: "join" | "take", tools: Tools): Draft {
  const id = tools.mix.pick(kind, (Object.keys(TALES) as Tale[]).filter((k) => k.startsWith(kind)));
  const { thing, n, m } = TALES[id];
  return { n, m, items: [thing, kind], line: words.tales[id], about: "The story picture", options: near(kind === "join" ? n + m : n - m, tools, 0, 12) };
}

/** Units 6 and 7: put together, take apart. */
export const ADD_AND_TAKE = {
  join: (t) => { const [n, m] = twoGroups(t); return { ...count(n + m, "Two groups of ducks", t, 1, 12), n, m }; },
  "match-sum": (t) => { const [n, m] = twoGroups(t); return { n, m, about: "Apples and oranges", options: sums(n, m, "+", t) }; },
  "count-on": (t) => {
    const n = t.pick(3, 5 + t.step), m = t.mix.pick("on", [1, 2, 3], 1);
    return { n, m, about: `${n}, and some more stars`, options: near(n + m, t, 0, 12) };
  },
  "add-zero": (t) => count(t.pick(1, 4 + t.step), "A plate of apples and an empty plate", t, 0, 10),
  "turn-around": (t) => {
    const n = t.pick(1, 3 + t.step), m = t.mix.pick("turn", range(1, 5).filter((v) => v !== n));
    return { n, m, about: `${n} + ${m}`, options: sums(m, n, "+", t) };
  },
  "join-story": (t) => story("join", t),
  take: (t) => {
    const n = t.pick(3, 5 + t.step), m = t.mix.pick("gone", range(1, Math.min(4, n - 1)), 1);
    return { n, m, about: "Apples, some taken away", options: near(n - m, t, 0, 10) };
  },
  "match-take": (t) => {
    const n = t.pick(3, 5 + t.step), m = t.mix.pick("gone", range(1, Math.min(4, n - 1)), 1);
    return { n, m, about: "Ducks, some gone", options: sums(n, m, "−", t) };
  },
  "back-take": (t) => {
    const n = t.pick(5, 7 + t.step), m = t.mix.pick("back", [1, 2, 3, 4], 1);
    return { n, m, about: `${n} − ${m}`, options: near(n - m, t, 0, n) };
  },
  went: (t) => {
    const n = t.pick(3, 5 + t.step), m = t.mix.pick("gone", range(1, Math.min(4, n - 1)), 1);
    return { n, m, about: `${n} before`, options: near(m, t, 0, n) };
  },
  "join-or-take": (t) => {
    const sign = t.mix.pick("sign", ["+", "−"], 1);
    const n = t.pick(2, 5), m = t.mix.pick("change", range(1, Math.min(2, n - 1)), 0);
    return { n, m, items: [sign], about: "Before and after", options: sign === "+" ? ["+", "−"] : ["−", "+"] };
  },
  "take-story": (t) => story("take", t),
} satisfies Drafts;
