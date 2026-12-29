import { createMixer, tapFrom, type Mixer, type TapQuestion } from "../../kit/early";
import type { TapMode } from "./modes";
import { count, groupOf, label, near, pictureOf, range, type Art, type Draft, type Drafts, type Tools } from "./draft";
import { ADD_AND_TAKE } from "./tapAddTake";
import { EVERYDAY } from "./tapEveryday";
import { SHAPES_AND_PATTERNS } from "./tapShapes";
import { say, withNumber, words } from "./say";
import { setupOf, type Params } from "./setup";

const mixer = createMixer();
const LINE_UP = ["dog", "duck", "frog", "rabbit", "cat"];

function trail(values: number[], gap: number, tools: Tools, stride = 1): Draft {
  const items = values.map((v, i) => (i === gap ? "?" : String(v)));
  return { items, about: items.join(", "), options: near(values[gap], tools, 0, 100, stride) };
}

/** Two rows of animals; the longer row is the smaller group, so length alone misleads. */
function rows(ask: "more" | "fewer", { mix, step, pick }: Tools): Draft {
  const n = pick(3, 4 + step);
  const items = mix.shuffle(["duck", "frog"]);
  return {
    n, m: n - mix.pick("less", [1, 2]), items, draw: pictureOf,
    options: ask === "more" ? items : [items[1], items[0]],
    about: "Ducks and frogs spaced differently",
  };
}

/** A frame with gaps, and how many more fill it. */
function gaps(m: number, most: number, tools: Tools): Draft {
  const missing = tools.pick(1, Math.min(most, 2 + tools.step * 2));
  return { n: m - missing, m, options: near(missing, tools, 0, m), about: `Partly filled frame of ${m}` };
}

/** Red and blue in one box: the two parts of `m`. */
function parts(m: number, tools: Tools): Draft {
  const n = tools.pick(1, m - 1);
  return { n, m, options: near(n, tools, 0, m).map((v) => `${v} + ${m - Number(v)}`), about: "Red balls and blue blocks in one box" };
}

/** Units 1 to 5. */
const NUMBERS = {
  quick: (t) => count(t.pick(2, 3 + t.step), "Dots on a card", t, 0, 10),
  scatter: (t) => count(t.pick(2, 4 + 2 * t.step), "Birds in a garden", t, 0, 10),
  // Zero is the lesson, so it comes up twice as often as any other number.
  zero: (t) => count(t.mix.pick("zero", [0, 0, 1, 2, 3, 4], 2), "Orange shelf", t, 0, 10),
  hear: (t) => {
    const n = t.pick(0, 4 + 2 * t.step);
    return { n, bare: true, line: withNumber(words.hear, n), about: "", options: near(n, t, 0, 10) };
  },
  pack: (t) => {
    const n = t.pick(2, 4 + t.step);
    return { ...count(n, String(n), t, 1, 9), draw: groupOf("apple", 10) };
  },
  "match-teen": (t) => {
    const n = t.pick(11, 13 + t.step * 2);
    return { ...count(n, String(n), t, 10, 20), draw: groupOf("star", 20) };
  },
  order: (t) => { const n = t.pick(1, 6); return trail(range(n, n + 4), t.step, t); },
  pairs: (t) => {
    const n = t.pick(3, 4 + t.step), m = t.mix.pick("short", range(1, n - 1));
    return { n, m, about: "Rabbits and carrots in two rows", options: near(n - m, t, 0, n + 1) };
  },
  spread: (t) => rows("more", t),
  fewer: (t) => rows("fewer", t),
  same: (t) => ({ ...count(t.pick(2, 5 + t.step), "Ducks in a row", t, 1, 10), draw: groupOf("orange", 10) }),
  compare: (t) => {
    const n = t.pick(5, 8 + 4 * t.step);
    return { n, about: "Three numbers", options: [n, n - 1, t.pick(1, n - 2)].map(String) };
  },
  line: (t) => {
    const n = t.pick(0, 5 * t.step), m = t.mix.pick("tick", [1, 2, 3, 4]);
    return { n, m, options: near(n + m, t, n, n + 5), about: `Number line from ${n} to ${n + 5}, mark ${m} steps from the start` };
  },
  queue: (t) => {
    const items = t.mix.shuffle(LINE_UP), n = t.pick(1, 5);
    return {
      n, items, draw: pictureOf, line: words.ordinal[String(n) as keyof typeof words.ordinal],
      options: [items[n - 1], ...items.filter((_, i) => i !== n - 1).slice(0, 2)],
      about: `In line, from the flag: ${items.join(", ")}`,
    };
  },
  five: (t) => gaps(5, 4, t),
  ten: (t) => gaps(10, 9, t),
  twenty: (t) => gaps(20, 9, t),
  hidden: (t) => { const g = gaps(10, 5, t); return { ...g, about: `${g.n} visible out of ten` }; },
  "one-more": (t) => { const n = t.pick(1, 3 + 2 * t.step); return { n, m: 10, about: `${n} apples`, options: near(n + 1, t, 0, 10) }; },
  "one-less": (t) => { const n = t.pick(1, 4 + 2 * t.step); return { n, m: 10, about: `${n} apples`, options: near(n - 1, t, 0, 10) }; },
  split: (t) => parts(10, t),
  parts: (t) => parts(t.mix.pick("whole", [5, 6, 7, 8, 9]), t),
  partners: (t) => {
    const n = t.pick(1, 9);
    const wrong = t.mix.pick("sums", [[8, 9], [9, 11], [11, 12]].filter((sums) => sums[0] >= n), 1);
    return { n, about: "Choose two parts of ten", options: [10, ...wrong].map((sum) => `${n} + ${sum - n}`) };
  },
  bundle: (t) => {
    const n = t.mix.pick(t.mode, [6, 8, 10, 12, 14, 17, 19, 20]);
    return { n, about: "Pencils arranged in rows of up to ten", options: near(Math.floor(n / 10), t, 0, 3) };
  },
  "small-teen": (t) => count(t.pick(11, 15), "A full ten and extra stars", t, 10, 20),
  "big-teen": (t) => count(t.pick(16, 19), "A full ten and extra stars", t, 10, 20),
  forward: (t) => { const n = t.pick(1, Math.min(17, 5 + 4 * t.step)); return trail(range(n, n + 3), 3, t); },
  back: (t) => { const n = t.pick(3, 5 + 5 * t.step); return trail(range(n - 3, n).reverse(), 3, t); },
  neighbors: (t) => { const n = t.pick(1, 7 + t.step * 4); return trail([n - 1, n, n + 1], 1, t); },
  thirty: (t) => { const n = t.pick(17, 21 + 2 * t.step); return trail(range(n, n + 3), 3, t); },
  tens: (t) => trail(range(t.pick(0, 7), 10).slice(0, 4).map((v) => v * 10), 3, t, 10),
  decade: (t) => { const n = t.pick(1, t.step === 1 ? 3 : 10) * 10; return trail(range(n - 3, n), 3, t); },
} satisfies Drafts;

const DRAFTS: Record<TapMode, (tools: Tools) => Draft> = { ...NUMBERS, ...ADD_AND_TAKE, ...SHAPES_AND_PATTERNS, ...EVERYDAY };

/** A practice asks each of its kinds once before any comes back, over as many rounds as that takes. */
function modeOf(params: Params, mix: Mixer): TapMode {
  const { modes, mode } = setupOf(params);
  if (modes?.length) return mix.pick(`practice-${modes.join()}`, modes, modes.length - 1);
  return (mode as TapMode | undefined) ?? "quick";
}

export function tapQuestion(params: Params, index: number, pace = 0, mix: Mixer = mixer): TapQuestion<Art> {
  const mode = modeOf(params, mix);
  const step = Math.min(3, Math.max(1, index + pace));
  const pick = (lo: number, hi: number) => mix.pick(mode, range(lo, hi));
  const { n = 0, m = 0, items = [], options, about, line, draw = label, bare, model, rights = 1, inOrder } = DRAFTS[mode]({ mode, step, mix, pick });
  const choices = options.map((key) => ({ art: draw(key), label: { key } }));
  return tapFrom<Art>(mode, {
    line: say(line ?? words.ask[mode as keyof typeof words.ask]),
    model: bare ? undefined : { art: model ?? { kind: "scene", mode, n, m, items }, label: { key: about } },
    right: choices.slice(0, rights), others: choices.slice(rights), inOrder,
  }, mix);
}
