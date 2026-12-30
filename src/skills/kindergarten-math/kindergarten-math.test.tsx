import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeActivitySmoke, describeSkillContract, renderActivity } from "../kit/testing";
import { createMixer } from "../kit/early";
import { PICTURES } from "../kit/early/Picture";
import { skill } from ".";
import { buildQuestion } from "./internal/buildQuestions";
import { hopQuestion } from "./internal/hopQuestions";
import type { BuildMode, SortMode, TapMode } from "./internal/modes";
import { voiceLines, words } from "./internal/say";
import { setupOf, type Params } from "./internal/setup";
import { sortQuestion } from "./internal/sortQuestions";
import { TALES } from "./internal/tapAddTake";
import { tapQuestion } from "./internal/tapQuestions";
import { tapSheet } from "./internal/worksheets";
import { describeSkillLocales } from "../kit/testing/skillLocales";
import { PreferencesAPI } from "../../lib/preferences";
import { textOf } from "./internal/say";
import course from "../../curriculum/course.json";

describeSkillContract(skill);
describeActivitySmoke(skill);

const MODES = [...Object.keys(words.ask), "hear", "queue", "join-story", "take-story", "sides", "two-rules", "read-graph", "heavier", "coins"] as TapMode[];
const BUILDS: BuildMode[] = ["make-set", "fill-five", "fill-ten", "build-teen", "fill-twenty", "add-more", "take-out", "measure-it", "pay-coins"];
const SORTS: SortMode[] = ["rolls", "graph", "order"];
/** Answers that are not a number near others: a picture, a shape or a sign. */
const PICTURED = ["compare", "queue", "spread", "fewer", "sides", "turned", "compose", "solid-move", "flat-faces", "halves", "pattern", "fix", "two-rules", "belong", "read-graph", "heavier", "holds", "order-day", "coins", "join-or-take"];
const ANSWERS: Partial<Record<TapMode, number>> = { spread: 2, fewer: 2, "join-or-take": 2, heavier: 2, holds: 2, fix: 9, belong: 4, "two-rules": 4 };
const sum = (text: string) => { const [a, b] = text.split(/ [+−] /).map(Number); return b === undefined ? a : text.includes("−") ? a - b : a + b; };
const later = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const pictures = (name: string, parent: ParentNode = document) => parent.querySelectorAll(`[data-picture="${name}"]`).length;

const q0 = (q: { expected?: string }) => q.expected!;
/** The length of the drawn pencil, in blocks. */
const board = (q: Parameters<NonNullable<typeof tapSheet.figure>>[0]) => {
  const view = render(<>{tapSheet.figure!(q)}</>);
  const span = Number(/span (\d+)/.exec(view.container.innerHTML)![1]);
  view.unmount();
  return span;
};

describe("Kindergarten Math", () => {
  it("places each lesson once, and each practice asks every kind in its unit before repeating one", () => {
    expect(skill.lessons).toHaveLength(73);
    const refs = course.units.flatMap((unit) => unit.lessons).filter((id) => id.startsWith("kindergarten-math/"));
    expect(refs).toEqual(skill.lessons.map((l) => `kindergarten-math/${l.id}`));
    let unit: string[] = [];
    for (const lesson of skill.lessons) {
      if (!lesson.id.startsWith("practice-")) { unit.push(lesson.id); continue; }
      const params = lesson.params as Params;
      // Making a graph needs hands; reading one is in the practice.
      unit = unit.filter((id) => id !== "graph");
      expect(setupOf(params).modes).toEqual(unit);
      const mix = createMixer();
      const asked = unit.map((_, i) => tapQuestion(params, i + 1, 0, mix).taskKind);
      expect(new Set(asked)).toEqual(new Set(unit.map((id) => `tap_${id}`)));
      unit = [];
    }
  });

  it("lists every sentence for the owner to record, and draws only pictures that exist", () => {
    const listed = new Set(voiceLines().map((l) => l.text));
    for (const pace of [-1, 0, 1]) for (let i = 1; i <= 40; i += 1) {
      for (const mode of MODES) expect(listed.has(tapQuestion({ mode }, i % 3 + 1, pace).line.key), mode).toBe(true);
      for (const mode of BUILDS) expect(listed.has(buildQuestion({ mode }, i % 3 + 1, pace).line.key), mode).toBe(true);
      for (const mode of SORTS) {
        const q = sortQuestion({ mode }, i % 3 + 1, pace);
        for (const line of [q.line, ...q.pieces.map((p) => p.label)]) expect(listed.has(line.key), mode).toBe(true);
      }
    }
    for (const lesson of skill.lessons) {
      const activity = skill.activities[lesson.activity.split("/")[1]];
      const h = renderActivity(activity, { params: lesson.params });
      const drawn = [...document.querySelectorAll("[data-picture]")].map((e) => e.getAttribute("data-picture")!);
      // Cut shapes are drawn in code, not kept as picture files; their practice may open on one.
      expect(drawn.length > 0 || ["compose", "halves", "practice-sides"].includes(lesson.id), lesson.id).toBe(true);
      for (const name of drawn) expect(PICTURES.has(name), name).toBe(true);
      h.unmount();
    }
  });

  it("offers different answers, the right number of them right, at every difficulty", () => {
    for (const mode of MODES) for (const pace of [-1, 0, 1]) for (let i = 0; i < 40; i += 1) {
      const q = tapQuestion({ mode }, 1 + i % 3, pace);
      expect(q.choices.filter((c) => c.right), mode).toHaveLength(mode === "two-rules" ? 2 : 1);
      expect(new Set(q.choices.map((c) => c.given)).size, mode).toBe(ANSWERS[mode] ?? 3);
    }
  });

  it("cannot be won by always taking the smallest, middle or largest number", () => {
    for (const mode of MODES.filter((m) => !PICTURED.includes(m))) {
      const ranks = [0, 0, 0];
      for (let i = 0; i < 3000; i += 1) {
        const q = tapQuestion({ mode }, 1 + i % 3);
        const order = q.choices.map((c) => c.given).sort((a, b) => sum(a) - sum(b) || parseInt(a, 10) - parseInt(b, 10));
        ranks[order.indexOf(q.expected!)] += 1 / 3000;
      }
      expect(Math.max(...ranks), `${mode} ${ranks.map((r) => r.toFixed(2))}`).toBeLessThan(0.62);
    }
  });

  it.each([2, 3, 4, 5, 6])("draws exactly %i dots and offers that answer", (count) => {
    const q = tapQuestion({ mode: "quick" }, 3, 0, createMixer(() => (count - 2) / 5 + 0.01));
    const view = render(<>{tapSheet.figure!(q)}</>);
    const dots = [...view.container.querySelectorAll('[data-picture="sphere-purple"]')];
    expect(dots).toHaveLength(count);
    expect(new Set(dots.map((d) => d.parentElement!.style.cssText)).size).toBe(count);
    expect(q.expected).toBe(String(count));
    view.unmount();
  });

  it("checks displayed objects against answers for every kind of question", () => {
    for (const mode of MODES.slice(0, MODES.indexOf("join")).concat("queue")) {
      for (let i = 1; i <= 6; i += 1) {
        const q = tapQuestion({ mode }, 1 + i % 3);
        const view = render(<>{tapSheet.figure!(q)}</>);
        const [board, ...cards] = Array.from(view.container.firstElementChild!.children);
        const count = (name: string, parent = board) => pictures(name, parent);
        const right = q.choices.findIndex(c => c.right);
        const art = q.model!.art;
        if (art.kind !== "scene") throw Error("Missing scene");
        let expected: string | number;
        switch (art.mode) {
          case "quick": expected = count("sphere-purple"); break;
          case "scatter": expected = count("bird"); break;
          case "zero": expected = count("orange"); break;
          case "pack": case "match-teen": {
            const counts = cards.map(card => count(art.mode === "pack" ? "apple" : "star", card));
            expect(counts[right]).toBe(art.n);
            expect(new Set(counts).size).toBe(counts.length);
            expected = art.n; break;
          }
          case "pairs": expected = count("rabbit") - count("carrot-middle"); break;
          case "same": expect(count("orange", cards[right])).toBe(count("duck")); expected = count("duck"); break;
          case "fewer": expected = count("duck") < count("frog") ? "duck" : "frog"; break;
          case "one-more": expected = count("apple") + 1; break;
          case "one-less": expected = count("apple") - 1; break;
          case "spread": expected = count("duck") > count("frog") ? "duck" : "frog"; break;
          case "compare": expected = Math.max(...q.choices.map(c => Number(c.given))); break;
          case "queue": expected = board.querySelectorAll("[data-picture]")[art.n-1].getAttribute("data-picture")!; break;
          case "line": expected = art.n + art.m; break;
          case "five": expected = 5-count("apple"); break;
          case "ten": case "hidden": expected = 10-count("mango"); break;
          case "split": case "parts": expected = count("sphere-red")+" + "+count("cube-blue"); break;
          case "partners": expected = q.choices.find(c => c.given.split(" + ").reduce((a,v)=>a+Number(v),0)===10)!.given; break;
          case "bundle": expected = Math.floor(count("pencil-middle")/10); break;
          case "small-teen": case "big-teen": expected = count("star"); break;
          case "twenty": expected = 20-count("star"); break;
          default: {
            const gap = art.items.indexOf("?");
            expected = Number(art.items[gap-1]) + (art.mode==="back" ? -1 : art.mode==="tens" ? 10 : 1);
          }
        }
        expect(q.choices[right].given, mode).toBe(String(expected));
        view.unmount();
      }
    }
  });

  it("hides the dots after a look, shows them again on a tap, and does not score Koda's turn", async () => {
    vi.useFakeTimers();
    const h = renderActivity(skill.activities.explore, { params: { question: { mode: "quick", practice: true } } });
    try {
      expect(h.screen.queryByRole("button", { name: words.peek, hidden: true })).toBeNull();
      await later(3600);
      fireEvent.click(h.screen.getByRole("button", { name: words.peek, hidden: true }));
      expect(h.screen.queryByRole("button", { name: words.peek, hidden: true })).toBeNull();
      expect(h.koda.count("learning.answered")).toBe(0);
    } finally {
      h.unmount();
      vi.useRealTimers();
    }
  });

  it("Mango Market: too few is a miss, the right number fills the crate", async () => {
    vi.useFakeTimers();
    const h = renderActivity(skill.activities.build, { params: { question: { mode: "fill-ten" } } });
    try {
      await later(700);
      expect(h.screen.getByTestId("early-hand")).toBeTruthy();
      expect(h.koda.count("learning.answered")).toBe(0);
      fireEvent.click(h.screen.getByRole("button", { name: words.watch }));
      await later(50);
      const box = () => h.screen.getByRole("group", { name: words.basket });
      const tray = () => h.screen.getByRole("group", { name: words.tray });
      const add = () => fireEvent.click(tray().querySelector("button")!);
      const inCrate = pictures("mango") - pictures("mango", tray());
      const missing = 10 - inCrate;
      expect(pictures("mango", tray())).toBe(missing + 2);
      // One too many: a miss, and the box stays as the child left it.
      for (let i = 0; i <= missing; i += 1) add();
      fireEvent.click(h.screen.getByRole("button", { name: words.done }));
      await later(750);
      fireEvent.click(box().querySelector("button")!);
      fireEvent.click(h.screen.getByRole("button", { name: words.done }));
      expect(pictures("mango") - pictures("mango", tray()) - pictures("mango", box())).toBe(10);
      await later(800);
      expect(h.koda.only("learning.answered").map((call) => (call.args[0] as { correct: boolean }).correct)).toEqual([false, true]);
    } finally {
      h.unmount();
      vi.useRealTimers();
    }
  });

  it("Walk the Number Line: only the stone for the number is right", async () => {
    vi.useFakeTimers();
    const h = renderActivity(skill.activities.hop, { params: { question: { practice: true } } });
    try {
      await later(50);
      const target = Number(document.querySelector('[data-picture^="number-"]')!.getAttribute("data-picture")!.slice(7));
      const first = Number(h.screen.getByRole("button", { name: "Stone 1" }).textContent);
      const right = target - first + 1;
      fireEvent.click(h.screen.getByRole("button", { name: `Stone ${right === 2 ? 3 : 2}` }));
      await later(750);
      fireEvent.click(h.screen.getByRole("button", { name: `Stone ${right}` }));
      await later(800);
      expect(h.koda.only("learning.answered").map((call) => (call.args[0] as { correct: boolean }).correct)).toEqual([false, true]);
    } finally {
      h.unmount();
      vi.useRealTimers();
    }
  });

  it("matches what is drawn with the answer when adding, taking away and measuring", () => {
    for (let i = 0; i < 24; i += 1) {
      const ask = (mode: TapMode) => {
        const q = tapQuestion({ mode }, 1 + i % 3);
        const view = render(<>{tapSheet.figure!(q)}</>);
        const board = view.container.firstElementChild!.children[0];
        const all = (name: string) => pictures(name, board);
        const pale = board.querySelectorAll(".opacity-25").length;
        const art = q.model!.art;
        if (art.kind !== "scene") throw Error("Missing scene");
        return { q, all, pale, art, done: () => view.unmount() };
      };
      let a = ask("join"); expect(sum(q0(a.q))).toBe(a.all("duck")); a.done();
      a = ask("match-sum"); expect(q0(a.q)).toBe(`${a.all("apple")} + ${a.all("orange")}`); a.done();
      a = ask("count-on"); expect(sum(q0(a.q))).toBe(a.art.n + a.all("star")); a.done();
      a = ask("add-zero"); expect(sum(q0(a.q))).toBe(a.all("apple")); a.done();
      a = ask("turn-around"); expect(q0(a.q)).toBe(`${a.all("sphere-blue")} + ${a.all("sphere-red")}`); a.done();
      a = ask("take"); expect(sum(q0(a.q))).toBe(a.all("apple") - a.pale); a.done();
      a = ask("match-take"); expect(q0(a.q)).toBe(`${a.all("duck")} − ${a.pale}`); a.done();
      a = ask("back-take"); expect(sum(q0(a.q))).toBe(a.art.n - a.art.m); a.done();
      a = ask("went"); expect(sum(q0(a.q))).toBe(a.art.n - a.all("duck")); a.done();
      a = ask("measure"); expect(sum(q0(a.q))).toBe(board(a.q)); a.done();
      a = ask("pay"); expect(sum(q0(a.q))).toBe(a.art.n); a.done();
    }
  });

  it("tells each story with the numbers its answer uses", () => {
    const names = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight"];
    for (const [id, { n, m }] of Object.entries(TALES)) {
      const said = words.tales[id as keyof typeof TALES].toLowerCase();
      expect(said, id).toContain(names[n]);
      expect(said, id).toContain(names[m]);
      expect(said.includes("left"), id).toBe(id.startsWith("take"));
    }
  });

  it("points the hour hand, tips the seesaw and fills the graph the way the answer says", () => {
    for (let i = 0; i < 40; i += 1) {
      const clock = tapQuestion({ mode: "clock" }, 1 + i % 3).model!.art;
      expect(clock.kind === "scene" && clock.n >= 1 && clock.n <= 12).toBe(true);
      const q = tapQuestion({ mode: "heavier" }, 1);
      const art = q.model!.art;
      if (art.kind !== "scene") throw Error("Missing scene");
      const [left, right, down] = art.items;
      const heavy = down === "left" ? left : right;
      expect(q.expected === heavy).toBe(q.line.key === words.weigh.heavier);
      const graph = sortQuestion({ mode: "graph" }, 3, 1);
      for (const bin of graph.bins) expect(graph.pieces.filter((p) => p.bin === bin.id).length).toBeLessThanOrEqual(4);
      const wrong = tapQuestion({ mode: "fix" }, 1);
      const names = wrong.choices.map((c) => (c.art.kind === "picture" ? c.art.name : ""));
      const odd = wrong.choices.findIndex((c) => c.right);
      const others = [0, 1, 2].map((r) => r * 3 + odd % 3).filter((k) => k !== odd);
      expect(names[others[0]]).toBe(names[others[1]]);
      expect(names[odd]).not.toBe(names[others[0]]);
    }
  });

  it("takes things out: the box starts full, and leaving the right number is right", async () => {
    vi.useFakeTimers();
    const h = renderActivity(skill.activities.build, { params: { question: { mode: "take-out", practice: true } } });
    try {
      await later(50);
      const box = h.screen.getByRole("group", { name: words.basket });
      const out = Number(Object.entries(words.numbers).find(([, name]) => document.body.textContent!.includes(`Take ${name} apple`))![0]);
      const start = pictures("apple", box);
      for (let i = 0; i < out; i += 1) fireEvent.click(box.querySelector("button")!);
      expect(pictures("apple", box)).toBe(start - out);
      fireEvent.click(h.screen.getByRole("button", { name: words.done }));
      await later(800);
      expect(h.koda.only("learning.answered").map((call) => (call.args[0] as { correct: boolean }).correct)).toEqual([true]);
    } finally {
      h.unmount();
      vi.useRealTimers();
    }
  });

  it("keeps hops on the path and builds that fit the crate", () => {
    for (let i = 0; i < 60; i += 1) {
      const hop = hopQuestion(1 + i % 3);
      expect(hop.steps).toBeGreaterThan(0);
      expect(hop.steps).toBeLessThan(5);
      expect(hop.target).toBeLessThanOrEqual(20);
      for (const mode of ["fill-five", "fill-ten", "fill-twenty"] as const) {
        const q = buildQuestion({ mode }, 1 + i % 3);
        expect(q.crate!.start + q.n).toBe(q.crate!.capacity);
      }
    }
  });
});

describeSkillLocales("kindergarten-math", { complete: ["km"] });

describe("in Khmer", () => {
  beforeEach(() => PreferencesAPI.update({ language: "km" }));
  afterEach(() => PreferencesAPI.update({ language: null }));
  /** Numbers and signs are the same in both; no English word may be left. */
  const inKhmer = (text: string, from: string) => expect(text, from).not.toMatch(/[A-Za-z]/);

  it("says, names and lists every question in Khmer", () => {
    const listed = new Set(voiceLines("km").map((l) => l.text));
    for (const text of listed) inKhmer(text, "voice");
    for (let i = 1; i <= 40; i += 1) {
      for (const mode of MODES) {
        const q = tapQuestion({ mode }, i % 3 + 1);
        expect(listed.has(textOf(q.line)), `${mode} ${q.line.key}`).toBe(true);
        for (const label of [q.line, ...(q.model ? [q.model.label] : []), ...q.choices.map((c) => c.label)]) inKhmer(textOf(label), `${mode} ${label.key}`);
      }
      for (const mode of BUILDS) expect(listed.has(textOf(buildQuestion({ mode }, i % 3 + 1).line)), mode).toBe(true);
      for (const mode of SORTS) {
        const q = sortQuestion({ mode }, i % 3 + 1);
        for (const line of [q.line, ...q.pieces.map((p) => p.label), ...q.bins.map((b) => b.label)]) expect(listed.has(textOf(line)), line.key).toBe(true);
      }
    }
  });

  it("opens every lesson with nothing left in English", () => {
    for (const lesson of skill.lessons) {
      const h = renderActivity(skill.activities[lesson.activity.split("/")[1]], { params: lesson.params, features: { koda_first: false } });
      const shown = [document.body.textContent ?? "", ...[...document.body.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")!)];
      for (const text of shown) inKhmer(text.replace(/Test lesson for [A-Za-z ]+|Learning streak|Koda|Math Builders/g, ""), lesson.id);
      h.unmount();
    }
  });
});
