import { choose, text, wide, type Art, type Line, type Tools, type Unit } from "../../../kit/board";
import { fill, until } from "./parts";

/** A story in two steps. Its sentences are in the locales as story.<name>.0, .1 and .ask. */
interface Story { a: number; b: number; c: number; first: number; end: number; ops: [string, string]; name: string }
type Kind = { names: string[]; make: (tools: Tools) => Omit<Story, "name"> };
const KINDS: Record<"timesLess" | "timesMore" | "moreLess" | "lessShare" | "moreShare", Kind> = {
  timesLess: { names: ["seedlings", "eggs", "books"], make: ({ by, pick }) => { const a = pick(2, by(4, 6, 8)), b = pick(by(4, 6, 12), by(9, 12, 25)), c = pick(3, Math.min(a * b - 4, by(9, 18, 40))); return { a, b, c, first: a * b, end: a * b - c, ops: ["×", "−"] }; } },
  timesMore: { names: ["chairs", "mangoes"], make: ({ by, pick }) => { const a = pick(2, by(4, 6, 8)), b = pick(by(4, 6, 12), by(9, 12, 25)), c = pick(3, by(9, 18, 40)); return { a, b, c, first: a * b, end: a * b + c, ops: ["×", "+"] }; } },
  moreLess: { names: ["bus", "stickers"], make: ({ by, pick }) => { const a = pick(by(12, 24, 120), by(30, 60, 400)), b = pick(4, by(9, 20, 90)), c = pick(3, by(9, 18, 99)); return { a, b, c, first: a + b, end: a + b - c, ops: ["+", "−"] }; } },
  lessShare: { names: ["bags"], make: ({ by, pick }) => { const c = pick(2, by(5, 7, 9)), q = pick(3, by(5, 8, 9)), b = pick(2, by(6, 9, 20)); return { a: c * q + b, b, c, first: c * q, end: q, ops: ["−", "÷"] }; } },
  moreShare: { names: ["teams"], make: ({ by, pick }) => { const c = pick(2, by(5, 7, 9)), q = pick(3, by(5, 8, 9)), b = pick(2, c * q - 2); return { a: c * q - b, b, c, first: c * q, end: q, ops: ["+", "÷"] }; } },
};
const tell = (tools: Tools, ...kinds: (keyof typeof KINDS)[]): Story => { const { names, make } = KINDS[tools.one(kinds)]; return { name: tools.one(names), ...until(() => make(tools), (s) => s.end > 1 && s.end !== s.first && new Set([s.a, s.b, s.c]).size === 3) }; };
const line = (story: Story, part: string): Line => ({ key: `story.${story.name}.${part}`, vars: { a: story.a, b: story.b, c: story.c } });
const told = (story: Story, ...more: Line[]): Art => ({ is: "clues", lines: [line(story, "0"), line(story, "1"), line(story, "ask"), ...more] });
const firstOf = ({ a, b, ops }: Story) => `${a} ${ops[0]} ${b}`;
const EASY = ["timesLess", "timesMore", "moreLess"] as const, ALL = [...EASY, "lessShare", "moreShare"] as const;

/** M11 · Two-step stories */
export const STORIES: Unit = {
  "m11-01": (tools) => {
    const s = tell(tools, ...EASY), plus = s.ops[1] === "+", big = Math.max(s.first, s.c);
    const bar = (left: string, right: string, total: string): Art => ({ is: "model", total, parts: [{ size: Math.max(2, (big - s.c) / big * 5), label: left }, { size: 2, label: right }] });
    const join = bar(firstOf(s), String(s.c), "?"), part = bar("?", String(s.c), firstOf(s)), other = bar(firstOf(s), "?", String(s.c));
    return { art: told(s), reply: wide(choose(plus ? join : part, plus ? part : join, other)) };
  },
  "m11-02": (tools) => {
    const s = tell(tools, ...(tools.size ? ALL : EASY)), other = s.ops[0] === "×" ? "+" : s.ops[0] === "+" ? "−" : "+";
    return { art: told(s), reply: choose(text(firstOf(s)), text(s.ops[1] === "÷" ? `${s.a} ÷ ${s.c}` : `${Math.max(s.b, s.c)} − ${Math.min(s.b, s.c)}`), text(s.ops[0] === "×" ? `${s.a} ${other} ${s.b}` : `${Math.max(s.a, s.b)} ${other} ${s.ops[0] === "+" ? Math.min(s.a, s.b) : s.c}`)) };
  },
  "m11-03": (tools) => { const s = tell(tools, ...(tools.size ? ALL : EASY)); return { art: told(s), reply: fill([`${firstOf(s)} = □`, `□ ${s.ops[1]} ${s.c} = □`], [s.first, s.first, s.end], { slip: [s.first, s.first, s.ops[1] === "+" ? s.end - 1 : s.end + 1].map(String) }) }; },
  // Koda stopped after the first step, or got to the end.
  "m11-04": (tools) => { const s = tell(tools, ...(tools.size ? ALL : EASY)), fine = tools.one([true, false]); return { art: told(s, { key: "kodaSays", vars: { n: fine ? s.end : s.first } }), reply: fill("□", s.end, { verdict: fine }) }; },
  "m11-05": ({ by, pick }) => {
    const a = pick(3, by(4, 6, 8)), b = pick(5, by(9, 12, 20)), c = until(() => pick(3, 9), (n) => n !== a && n !== b), less = by(true, pick(0, 1) === 1, pick(0, 1) === 1), make = (key: string, vars = {}): Line => ({ key: `make.${key}`, vars }), flip = pick(0, 1);
    const two = (good: Line, bad: Line, at: number) => ({ options: at ? [bad, good] : [good, bad], right: at });
    return { art: text(`${a} × ${b} ${less ? "−" : "+"} ${c}`), reply: { type: "parts", rows: [
      { about: make("thing"), options: [make("mangoes"), make("eggs"), make("books")] },
      { about: make("first"), ...two(make("groups", { a, b }), make("join", { a, b }), flip) },
      { about: make("next"), ...two(make(less ? "gone" : "come", { c }), make(less ? "come" : "gone", { c }), pick(0, 1)) },
      { about: make("end"), ...two(make(less ? "left" : "all"), make("boxes"), 1 - flip) },
    ] } };
  },
  "m11-challenge": ({ one }) => { const [a, b, c] = one([[3, 24, 17], [4, 23, 18], [3, 26, 19], [5, 15, 16]]), s: Story = { name: "seedlings", a, b, c, first: a * b, end: a * b - c, ops: ["×", "−"] }; return { art: told(s), reply: fill("□", s.end) }; },
};
