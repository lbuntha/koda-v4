import type { Paint, ShapeName, Token } from "../../../kit/early/drawn/shapes";
import { choose, inPlace, text, words, write, type Art, type Look, type Tools, type Unit } from "../../../kit/board";
import { until } from "./parts";

const PAINTS: Paint[] = ["red", "blue", "green", "purple"], FORMS: ShapeName[] = ["circle", "square", "triangle", "pentagon"];
const shapes = (tokens: (Token | "?")[], bag?: boolean): Art => ({ is: "shapes", tokens, ...(bag ? { bag } : {}) });
/** What repeats, by letters. */
const REPEATS = [["AB", "AAB", "ABB"], ["ABC", "AABB", "AAB", "ABB"], ["ABCD", "AABC", "ABCC", "turn"]];
function pattern({ by, one, some, pick }: Pick<Tools, "by" | "one" | "some" | "pick">) {
  const repeat = one(by(REPEATS[0], REPEATS[1], REPEATS[2])), paints = some(PAINTS, 4), forms = some(FORMS, 4), kind = pick(0, 2);
  const kinds: Token[] = repeat === "turn" ? [0, 90, 180, 270].map((turn) => ({ shape: "slope", paint: paints[0], turn })) : [0, 1, 2, 3].map((i) => ({ shape: kind ? forms[i] : forms[0], paint: kind === 1 ? paints[0] : paints[i] }));
  const unit = repeat === "turn" ? kinds : [...repeat].map((l) => kinds["ABCD".indexOf(l)]), length = Math.min(9, unit.length * 2 + by(1, 2, 2)), all = Array.from({ length }, (_, i) => unit[i % unit.length]);
  return { all, kinds, used: [...new Set(unit)] };
}
const same = (a: Token, b: Token) => JSON.stringify(a) === JSON.stringify(b);
/** Number rules: what happens from one to the next. */
const rule = ({ by, pick, one }: Pick<Tools, "by" | "pick" | "one">) => {
  const kind = by("+", one(["+", "−"]), one(["+", "−", "×"])), n = kind === "×" ? 2 : pick(by(2, 3, 6), by(6, 9, 25)), length = 5, from = kind === "+" ? pick(1, by(10, 40, 200)) : kind === "×" ? pick(2, 9) : n * length + pick(1, 40);
  const list = Array.from({ length }, (_, i) => (kind === "+" ? from + n * i : kind === "−" ? from - n * i : from * 2 ** i));
  return { kind, n, list };
};
/** M19 · Patterns and chance */
const CHANCE: Unit = {
  "m19-01": (tools) => {
    const { all, kinds } = pattern(tools), at = tools.step > 3 ? tools.pick(3, all.length - 2) : all.length - 1, next = all[at];
    return { art: shapes(all.map((t, i) => (i === at ? ("?" as const) : t))), reply: choose(shapes([next]), ...kinds.filter((k) => !same(k, next)).slice(0, 2).map((k) => shapes([k]))) };
  },
  "m19-02": (tools) => {
    const { kind, n, list } = rule(tools), other = kind === "−" ? "+" : "−";
    if (tools.step % 2 === 0) return { ask: { key: "ask.m19-02-rule" }, art: text(list.slice(0, 4).join(", ")), reply: choose(text(`${kind} ${n}`), ...tools.some([kind === "×" ? `+ ${list[0]}` : `${kind} ${n + 1}`, `${other} ${n}`, `${other} ${n + 1}`, ...(n > 2 ? [`${kind === "×" ? "+" : kind} ${n - 1}`] : [])], 2).map((t) => text(t))) };
    return { reply: write(`${list.slice(0, 3).join(", ")}, □, □`, list.slice(3), { slip: [list[3], list[4] + 1].map(String), comma: false }) };
  },
  "m19-03": (tools) => { const { list } = rule(tools), at = tools.by(2, tools.pick(1, 3), tools.pick(0, 3)); return { reply: write(list.map((v, i) => (i === at ? "□" : v)).join(", "), list[at], { comma: false, slip: [String(list[at] + 1)] }) }; },
  "m19-04": ({ step, by, some, one, pick }) => {
    const [a, b, d] = some(PAINTS, 3), [f, g] = some(FORMS, 2);
    if (step % 2) { const kinds: Token[] = [{ shape: f, paint: a }, { shape: g, paint: b }], never: Token[] = [{ shape: f, paint: d }, { shape: f, paint: b }, { shape: g, paint: a }]; return { art: shapes(some([...Array<Token>(pick(2, by(3, 4, 5))).fill(kinds[0]), ...Array<Token>(pick(1, by(2, 3, 4))).fill(kinds[1])], 9), true), reply: { type: "sort", bins: [{ key: "can" }, { key: "cannot" }], cards: [...kinds.map((t) => ({ art: shapes([t]), bin: 0 })), ...some(by(never.slice(0, 1), never, never), by(1, 2, 2)).map((t) => ({ art: shapes([t]), bin: 1 }))] } }; }
    const often = pick(0, 2), paints: Paint[] = often === 0 ? [a, a] : often === 1 ? [a, b] : [b, d];
    return { ask: { key: `ask.m19-04-${a}` }, art: shapes(some(paints.flatMap((paint) => Array<Token>(pick(2, 4)).fill({ shape: one([f, g]), paint })), 9), true), reply: inPlace(["always", "sometimes", "never"].map((k) => words(`often.${k}`)), often) };
  },
  "m19-05": ({ step, by, some, one, pick }) => {
    const paints = some(PAINTS, 3), counts = until(() => by([pick(3, 6), pick(1, 3)], [pick(3, 6), pick(2, 4), pick(1, 3)], [pick(3, 5), pick(2, 4), pick(1, 4)]), (l) => new Set(l).size === l.length), shape = one(FORMS), least = step % 2 === 0;
    const best = counts.indexOf(least ? Math.min(...counts) : Math.max(...counts)), token = (i: number): Token => ({ shape, paint: paints[i] });
    return { ...(least && { ask: { key: "ask.m19-05-least" } }), art: shapes(some(counts.flatMap((n, i) => Array<Token>(n).fill(token(i))), 20), true), reply: choose(shapes([token(best)]), ...counts.flatMap((_, i) => (i === best ? [] : [shapes([token(i)])]))) };
  },
  "m19-challenge": ({ some, one }) => {
    const [a, b, d, never] = some(PAINTS, 4), shape = one(FORMS), t = (paint: Paint): Token => ({ shape, paint }), all = [a, b, d, a, b, d, a].map(t);
    return { art: shapes([...all, "?"]), reply: { type: "sort", bins: [{ key: "gapNext" }, { key: "gapOther" }, { key: "gapNever" }], cards: [{ art: shapes([t(b)]), bin: 0 }, { art: shapes([t(a)]), bin: 1 }, { art: shapes([t(d)]), bin: 1 }, { art: shapes([t(never)]), bin: 2 }] } };
  },
};

const VOTES = [["mango", "banana", "orange"], ["cat", "dog", "rabbit"], ["ball", "kite", "book"], ["fish", "egg", "bread"], ["bus", "car", "boat"]];
/** Three counts, no two the same. */
function three({ one, pick }: Pick<Tools, "one" | "pick">, least: number, most: number, each = 1) {
  const names = one(VOTES);
  return { names, counts: until(() => names.map(() => pick(least, most) * each), (l) => new Set(l).size === 3) };
}
type Chart = Extract<Art, { is: "chart" }>;
const chart = (names: string[], counts: number[], each: number, look: Look = "pictures"): Chart => ({ is: "chart", names, counts, each, look });
/** What a survey can be about. The words are in the locales as survey.<topic>. */
const TOPICS = ["fruit", "sport", "colour", "pet", "travel", "drink", "snack"];
/** M20 · Ask and show */
const ASK: Unit = {
  "m20-01": ({ one, pick, some }) => {
    const topic = one(TOPICS), line = (k: string) => ({ key: `survey.${topic}.${k}` }), at = pick(0, 1), list = some(["good", "twice", "missing"], 3);
    return { art: words(`survey.${topic}.about`), reply: { type: "parts", rows: [
      { about: { key: "survey.who" }, options: [{ key: "survey.class" }, { key: "survey.family" }] },
      { about: { key: "survey.question" }, options: at ? [line("two"), line("ask")] : [line("ask"), line("two")], right: at },
      { about: { key: "survey.choices" }, options: list.map(line), right: list.indexOf("good") },
    ] } };
  },
  "m20-02": (tools) => {
    const classes = tools.by(2, 2, 3), { names } = three(tools, 1, 5), sets = Array.from({ length: classes }, () => names.map(() => tools.pick(1, tools.by(5, 9, 10)))), sum = names.map((_, i) => sets.reduce((a, s) => a + s[i], 0));
    return { art: { is: "tallies", names, sets }, reply: write(names.map(() => "□"), sum, { labels: names.map((n) => ({ key: `votes.${n}` })), slip: sum.map((v, i) => String(i === 1 ? v - sets[0][1] || v + 1 : v)) }) };
  },
  "m20-03": (tools) => { const each = tools.by(2, 5, tools.one([5, 10])), { names, counts } = three(tools, 1, tools.by(5, 6, 7), each); return { art: { is: "table", names, counts }, reply: { type: "chart", names, want: counts, each, look: "pictures" } }; },
  "m20-04": (tools) => {
    const each = tools.by(2, 5, 10), { names, counts } = three(tools, 1, 6, each), kind = tools.one(["more", "moreBy", "double"] as const);
    const fine = tools.one([true, false]), [i, j] = tools.some([0, 1, 2], 2), list = [...counts];
    // For half of them the numbers are made to fit the claim.
    if (fine && kind === "double") { list[j] = tools.pick(1, 3) * each; list[i] = list[j] * 2; }
    const gap = Math.abs(list[i] - list[j]), by = fine ? gap : gap + each, more = list[i] > list[j], [a, b] = kind === "moreBy" && !more ? [j, i] : [i, j], yes = kind === "more" ? more : kind === "double" ? list[i] === 2 * list[j] : by === gap && gap > 0;
    return { art: { is: "claim", chart: chart(names, list, each), a: names[a], b: names[b], line: { key: `claim.${kind}`, ...(kind === "moreBy" ? { vars: { n: by || each } } : {}) } }, reply: inPlace([words("true"), words("false")], yes ? 0 : 1) };
  },
  "m20-05": (tools) => {
    const each = tools.by(2, tools.one([2, 10]), 10), { names, counts } = three(tools, 1, tools.by(9, 11, 13), each / 2), odd = counts.map((v, i) => (i === 0 && counts.every((n) => n % each === 0) ? v + each / 2 : v));
    return tools.step % 2 ? { art: { is: "table", names, counts: odd }, reply: { type: "chart", names, want: odd, each, look: "pictures", half: true } } : { ask: { key: "ask.m20-05-read" }, art: chart([names[0]], [Math.ceil(odd[0] / each) * each - each / 2], each), reply: write("□", Math.ceil(odd[0] / each) * each - each / 2, { slip: [String(Math.ceil(odd[0] / each) * each)] }) };
  },
  "m20-challenge": (tools) => {
    const names = tools.one(VOTES), sets = until(() => [0, 1, 2].map(() => names.map(() => tools.pick(2, 9))), (s) => new Set(names.map((_, i) => s.reduce((a, r) => a + r[i], 0))).size === 3), sum = names.map((_, i) => sets.reduce((a, s) => a + s[i], 0));
    return { art: { is: "tallies", names, sets }, reply: write(names.map(() => "□"), sum, { labels: names.map((n) => ({ key: `votes.${n}` })), verdict: sum[0] === Math.max(...sum) }) };
  },
};
export const DATA: Unit = { ...CHANCE, ...ASK };
