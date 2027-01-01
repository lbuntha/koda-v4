import { choose, inPlace, text, words, type Art, type Cell, type Tools, type Unit } from "../../../kit/board";
import { line, report, sort, trial, until, type Side } from "./parts";

/** What is tested, and three more things that should be the same on both sides. */
const PLANS = ["track", "light", "towel", "ball", "ice"] as const, OTHERS = ["a", "b", "c"] as const;
const MEASURED = { ruler: 3, clock: 3, scale: 3, jug: 3, heat: 3 } as const;
type Tool = keyof typeof MEASURED;
const TOOLS = Object.keys(MEASURED) as Tool[];
const toolArt = (tool: Tool, n: number): Art => ({
  ruler: { is: "tape", ribbons: [{ from: 0, length: 3 + n, paint: "purple" }], ruler: true }, clock: { is: "picture", name: "clock" }, scale: { is: "dial", kg: n + 1, max: 5 },
  jug: { is: "jug", halves: n + 1, max: 4 }, heat: { is: "thermometer", at: 20 + n * 12, max: 60 },
} satisfies Record<Tool, Art>)[tool];
const FIXES = ["once", "height", "unit", "push", "late", "start"] as const;
/** Results of one test done four times, one of them far from the others. */
const ODD = ["cm", "s", "mL", "g"] as const;

const TESTS: Unit = {
  "s01-01": ({ step, pick, one, some }) => {
    if (step % 2 === 0) return { ask: { key: "ask.s01-01-measure" }, reply: choose(words(`can.${pick(1, 6)}`), ...some([1, 2, 3, 4, 5, 6], 2).map((i) => words(`cannot.${i}`))) };
    const tool = one(TOOLS), n = pick(1, 3);
    return { art: toolArt(tool, n), reply: choose(words(`tool.${tool}${n}`), ...some(TOOLS.filter((x) => x !== tool), 2).map((x) => words(`tool.${x}${pick(1, 3)}`))) };
  },
  "s01-02": ({ one }) => {
    const plan = one(PLANS), wrong = one(OTHERS), cell = (k: string, other: boolean): Cell => line(`plan.${plan}.${k}${other ? 2 : 1}`);
    const row = (k: string, differs: boolean): Cell[] => [line(`plan.${plan}.${k}`), cell(k, false), cell(k, differs)];
    return { art: report([row("x", true), ...OTHERS.map((k) => row(k, k === wrong))], { title: line(`plan.${plan}.title`), head: ["", "A", "B"] }), reply: choose(words(`plan.${plan}.${wrong}`), ...OTHERS.filter((k) => k !== wrong).map((k) => words(`plan.${plan}.${k}`))) };
  },
  "s01-03": (tools) => {
    const tie = tools.step === 4 || tools.step === 2 ? tools.one([true, false]) : false, far = tools.pick(38, 52);
    const smooth: Side = { label: "roll.smooth", scene: { is: "roll", ground: "smooth" }, level: far }, other: Side = tie ? { label: "roll.blue", scene: { is: "roll", ground: "smooth", blue: true }, level: far } : { label: "roll.mat", scene: { is: "roll", ground: "mat" }, level: tools.pick(18, 28) };
    return { reply: trial(tools, [tie ? { ...smooth, label: "roll.red" } : smooth, other], "unit.rolled") };
  },
  "s01-04": ({ pick, by, one, some }) => {
    const unit = one(ODD), usual = pick(20, by(40, 60, 90)), close = some([-2, -1, 0, 1, 2], 3).map((d) => usual + d), odd = usual + one([-1, 1]) * pick(by(12, 9, 7), 15), at = pick(0, 3), list = [...close.slice(0, at), odd, ...close.slice(at)];
    return { art: report([[line("result"), ...list.map((n) => `${n} ${unit}`)]], { head: [line("test"), "1", "2", "3", "4"] }), reply: inPlace(list.map((n) => text(`${n} ${unit}`)), at) };
  },
  "s01-05": ({ one, some, pick }) => {
    const fix = one(FIXES);
    return { art: words(`problem.${fix}${pick(1, 2)}`), reply: choose(words(`fix.${fix}`), ...some(FIXES.filter((f) => f !== fix), 2).map((f) => words(`fix.${f}`))) };
  },
  "s01-challenge": ({ one }) => {
    const plan = one(PLANS);
    return { art: words(`plan.${plan}.title`), reply: sort(["keep", "change"], [[words(`plan.${plan}.x`), 1], ...OTHERS.map((k): [Art, 0] => [words(`plan.${plan}.${k}`), 0])]) };
  },
};

const ENDS = ["left", "middle", "right"] as const, GOALS = ["bridge", "boat", "tower", "bag", "kite", "umbrella"] as const;
const designs = ({ some, pick, by }: Pick<Tools, "some" | "pick" | "by">) => {
  const limit = pick(10, by(15, 20, 30)), good = { parts: limit - pick(0, 3), holds: pick(14, 24) };
  const over = { parts: limit + pick(1, 5), holds: good.holds + pick(2, 8) }, weak = { parts: until(() => limit - pick(0, 5), (n) => n !== good.parts), holds: good.holds - pick(3, 8) };
  return { limit, good, list: some([good, over, weak], 3) };
};
const PAIRS: [Side, Side][] = [
  [{ label: "bridge.flat", scene: { is: "bridge" }, level: 5 }, { label: "bridge.folded", scene: { is: "bridge", folded: true }, level: 13 }],
  [{ label: "bridge.one", scene: { is: "bridge" }, level: 5 }, { label: "bridge.two", scene: { is: "bridge", layers: 2 }, level: 10 }],
  [{ label: "bridge.wide", scene: { is: "bridge" }, level: 5 }, { label: "bridge.near", scene: { is: "bridge", near: true }, level: 10 }],
  [{ label: "bridge.purple", scene: { is: "bridge" }, level: 6 }, { label: "bridge.blue", scene: { is: "bridge", blue: true }, level: 6 }],
];
const BUILD: Unit = {
  "s12-01": ({ one, some, pick }) => { const goal = one(GOALS); return { art: words(`goal.${goal}`), reply: choose(words(`goal.${goal}Test`, { n: pick(2, 9) }), ...some([1, 2, 3, 4], 2).map((i) => words(`goal.vague${i}`))) }; },
  "s12-02": (tools) => {
    const { limit, good, list } = designs(tools);
    return { art: report(list.map((d, i) => ["ABC"[i], String(d.parts), String(d.holds)]), { title: line("limit", { n: limit }), head: [line("bridgeWord"), line("partsUsed"), line("blocksHeld")] }), reply: inPlace([0, 1, 2].map((i) => text("ABC"[i])), list.indexOf(good)) };
  },
  "s12-03": ({ some, pick, by }) => {
    const [first, second, bent] = some(ENDS, 3), a = pick(3, 6), b = a + pick(2, 4), c = b + pick(1, 3), row = (n: number, key: string, part?: string): Cell[] => [line("load", { n }), line(key, part ? { part: `@end.${part}` } : undefined)];
    return { art: report([row(a, by("fine", "bends", "bends"), bent), row(b, "breaks", first), row(c, "breaks", second)], { title: line("added") }), reply: inPlace(ENDS.map((e) => words(`end.${e}`)), ENDS.indexOf(first)) };
  },
  "s12-04": (tools) => {
    const pair = tools.step % 2 ? tools.one(PAIRS.slice(0, 3)) : tools.one(PAIRS), more = tools.pick(0, 2);
    return { reply: trial(tools, [{ ...pair[0], level: pair[0].level + more }, { ...pair[1], level: pair[1].level + more }], "unit.held", { most: 16 }) };
  },
  "s12-05": ({ one, pick }) => {
    const worse = one(["holds", "parts", "minutes"] as const), start = { holds: pick(8, 14), parts: pick(10, 16), minutes: pick(10, 20) };
    const row = (k: keyof typeof start): Cell[] => { const better = (k === "holds") !== (k === worse); return [line(`trade.${k}`), String(start[k]), String(start[k] + (better ? 1 : -1) * pick(2, 6))]; };
    return { art: report([row("holds"), row("parts"), row("minutes")], { head: ["", line("before"), line("after")] }), reply: inPlace((["holds", "parts", "minutes"] as const).map((k) => words(`worse.${k}`)), ["holds", "parts", "minutes"].indexOf(worse)) };
  },
  "s12-challenge": (tools) => {
    const { limit, good, list } = designs(tools), goal = good.holds - tools.pick(0, 2);
    return { art: report(list.map((d, i) => ["ABC"[i], String(d.parts), String(d.holds)]), { title: line("limitGoal", { n: limit, goal }), head: [line("bridgeWord"), line("partsUsed"), line("blocksHeld")] }), reply: inPlace([0, 1, 2].map((i) => text("ABC"[i])), list.indexOf(good)) };
  },
};
/** S01 and S12: planning a fair test, and making a design better. */
export const DESIGN: Unit = { ...TESTS, ...BUILD };
