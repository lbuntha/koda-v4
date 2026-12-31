import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMixer } from "../kit/early";
import { renderActivity } from "../kit/testing";
import { PreferencesAPI } from "../../lib/preferences";
import * as voiceClips from "../../lib/voiceClips";
import { studioLines } from "../../voiceStudio/lines";
import { skill } from ".";
import { ArtView, said } from "./boards/art";
import { exampleOf, judge, MOVES, ready, sameWay, startOf, waysToPay, type Made } from "./internal/answers";
import { fresh, questionFor } from "./internal/ask";
import { demoOf, DEMOS } from "./internal/demos";
import { boardOf, setupOf, signature, type Art, type Params, type Question, type Reply } from "./internal/question";
import { answerOf, boardSheet } from "./internal/sheet";
import { voiceLines } from "./internal/spoken";
import { aloud } from "./internal/aloud";
import { ENDS_WITH, FIXES, MAKERS } from "./internal/units";
import { ReplyBoard } from "./replies";
import { PIECES } from "../kit/early/drawn/shapes";
import en from "./locales/en.json";

const MODES = Object.keys(MAKERS);
const pictures = new Set(Object.keys(import.meta.glob("../kit/early/pictures/*.webp")).map((p) => p.replace(/^.*prek-|\.webp$/g, "")));
const words = en as unknown as Record<string, Record<string, string>>;
/** Every question a lesson can ask, many times over. */
const each = (times: number, look: (q: Question, step: 1 | 2 | 3) => void) => {
  for (const mode of MODES) for (let i = 0; i < times; i += 1) { const step = ((i % 3) + 1) as 1 | 2 | 3; look(fresh(mode, step), step); }
};
const calculate = (side: string) => side.replace(/−/g, "- ").split(/(?=[+-])/).reduce((sum, part) => sum + Number(part.replace(/\s/g, "")), 0);

/** The answer, made by hand one tap at a time, as a list of the buttons to press. */
function tapsFor(reply: Reply): string[] {
  switch (reply.type) {
    case "choose": return [`choice-${reply.right}`];
    case "type": return [...String(reply.want)].map((d) => `key-${d}`);
    case "build": return Array(Math.abs(reply.want - reply.begin)).fill(reply.take ? "thing-0" : "add");
    case "order": return reply.cards.map((_, i) => `card-${i}`);
    case "sort": return reply.cards.flatMap((c, i) => [`card-${i}`, `bin-${c.bin}`]);
    case "all": return reply.right.map((i) => `card-${i}`);
    case "clock": return Array(((reply.want - reply.begin + 720) % 720) / 30).fill("half");
    case "graph": return reply.want.flatMap((n, i) => Array(Math.abs(n - reply.begin[i])).fill(`${n > reply.begin[i] ? "more" : "less"}-${i}`));
    case "fix": { const at = reply.want.findIndex((v, i) => reply.from[v] !== reply.row[i]); return [`spot-${at}`, `put-${reply.want[at]}`]; }
    case "pattern": return reply.want.map((i) => `put-${i}`);
    case "pay": return waysToPay(reply)[0].map((n) => `money-${n}`);
  }
}

describe("Grade 1 board: the questions", () => {
  it("has a maker, an example and a lesson for every kind", () => {
    const taught = skill.lessons.filter((l) => l.activity === "grade1-math/board").map((l) => setupOf(l.params as Params)).filter((s) => !s.practice).map((s) => s.mode);
    expect(taught).toEqual(MODES.filter((m) => taught.includes(m)).sort((a, b) => taught.indexOf(a) - taught.indexOf(b)));
    expect(new Set(taught)).toEqual(new Set(MODES));
    expect(new Set(Object.keys(DEMOS))).toEqual(new Set([...MODES, ...Object.keys(FIXES)]));
  });

  it("offers different answers, and equations that are true", () => {
    each(90, ({ mode, reply, art }) => {
      const at = `${mode} ${JSON.stringify([art, reply])}`;
      if (reply.type === "choose") {
        expect(new Set(reply.options.map((o) => JSON.stringify(o))).size, at).toBe(reply.options.length);
        expect(reply.right, at).toBeGreaterThanOrEqual(0);
      }
      if (reply.type === "type") {
        expect(Number.isInteger(reply.want) && reply.want >= 0 && reply.want <= 120, at).toBe(true);
        if (reply.sum.includes("=")) {
          const [left, right] = reply.sum.replace("□", String(reply.want)).split("=");
          expect(calculate(left), at).toBe(calculate(right));
        }
      }
      if (reply.type === "build") expect(reply.begin !== reply.want && reply.want >= 0 && reply.want <= 10, at).toBe(true);
      if (reply.type === "order") expect(reply.shown, at).not.toEqual([...reply.shown].sort((a, b) => a - b));
      if (reply.type === "sort") expect(new Set(reply.cards.map((c) => c.bin)).size, at).toBe(2);
      if (reply.type === "all") expect(reply.right.length > 0 && reply.right.length < reply.cards.length, at).toBe(true);
      if (reply.type === "graph") expect(reply.want.every((n) => n >= 0 && n <= 7) && JSON.stringify(reply.want) !== JSON.stringify(reply.begin), at).toBe(true);
      if (reply.type === "pay") expect(waysToPay(reply).length, at).toBeGreaterThanOrEqual(reply.ways);
    });
  });

  it("keeps the right answer the only right one", () => {
    const sum = (art: Art) => (art.is === "text" ? calculate(art.text) : NaN);
    for (let i = 0; i < 300; i += 1) {
      const step = ((i % 3) + 1) as 1 | 2 | 3;
      const same = fresh("same-sum", step);
      if (same.reply.type === "choose") expect(same.reply.options.filter((o) => sum(o) === sum(same.art!))).toEqual([same.reply.options[same.reply.right]]);
      const compared = fresh("tens-decide", step);
      if (compared.reply.type === "choose") {
        const [a, b] = compared.reply.options.map((o) => (o.is === "model" ? o.numbers[0] : 0));
        expect(Math.max(a, b)).toBe([a, b][compared.reply.right]);
      }
      const stall = fresh("plan-stall", step);
      if (stall.reply.type === "choose" && stall.art?.is === "shop") {
        const have = stall.art.have!, costs = stall.reply.options.map((o) => (o.is === "shop" ? o.items[0].price + o.items[1].price : 0));
        expect(costs.filter((c) => c <= have), `${have}: ${costs}`).toEqual([costs[stall.reply.right]]);
      }
      const claim = fresh("test-claim", step);
      if (claim.reply.type === "choose" && claim.art?.is === "text") {
        const [, left, sign, right] = claim.art.text.match(/^(.*) ([<>]) (.*)$/)!;
        expect(claim.reply.right).toBe((sign === ">" ? calculate(left) > Number(right) : calculate(left) < Number(right)) ? 0 : 1);
      }
      const whole = fresh("true-false", step);
      if (whole.reply.type === "choose" && whole.art?.is === "text") {
        const [left, right] = whole.art.text.split(" = ");
        expect(whole.reply.right).toBe(calculate(left) === calculate(right) ? 0 : 1);
      }
    }
  });

  it("cuts equal shares equally, and the others not", () => {
    const area = (points: [number, number][]) => Math.abs(points.reduce((sum, [x, y], i) => { const [u, v] = points[(i + 1) % points.length]; return sum + x * v - u * y; }, 0)) / 2;
    for (const [cut, pieces] of Object.entries(PIECES)) {
      const sizes = pieces.map((p) => area(p));
      expect(sizes.reduce((a, b) => a + b, 0), cut).toBeCloseTo(1);
      expect(Math.max(...sizes) - Math.min(...sizes) < 0.001, cut).toBe(!cut.startsWith("bad"));
    }
  });

  it("never asks Koda's own example, or the same question twice running", () => {
    for (const mode of MODES) {
      const asked = Array.from({ length: 24 }, (_, i) => fresh(mode, ((i % 3) + 1) as 1 | 2 | 3));
      asked.slice(1).forEach((q, i) => expect(signature(q), mode).not.toBe(signature(asked[i])));
      for (const q of asked) expect(boardOf(q), mode).not.toBe(boardOf(DEMOS[mode]));
    }
  });

  it("asks every kind once before one comes back in practice", () => {
    for (const lesson of skill.lessons) {
      const { modes } = setupOf(lesson.params as Params);
      if (!modes || lesson.activity !== "grade1-math/board") continue;
      const mix = createMixer();
      const kinds = Array.from({ length: modes.length }, (_, i) => questionFor(lesson.params as Params, i % 5 + 1, 0, mix).mode);
      expect(new Set(kinds), lesson.id).toEqual(new Set(modes));
    }
  });

  it("uses only pictures that are drawn", () => {
    const names = (value: unknown): string[] => (Array.isArray(value) ? value.flatMap(names) : value && typeof value === "object"
      ? Object.entries(value).flatMap(([key, v]) => (["name", "names", "picture", "things", "left", "right", "from", "to", "solids"].includes(key) ? [v].flat().filter((n): n is string => typeof n === "string") : names(v))) : []);
    const missing = new Set<string>();
    each(60, (q) => names([q.art, q.reply]).forEach((n) => pictures.has(n) || missing.add(n)));
    for (const mode of MODES) names([DEMOS[mode].art, DEMOS[mode].reply]).forEach((n) => pictures.has(n) || missing.add(n));
    expect([...missing]).toEqual([]);
  });
});

describe("Grade 1 board: answering", () => {
  it("is right when it is made, and Koda's example is one tap from the end", () => {
    each(12, ({ mode, reply }) => {
      if (reply.type === "choose") return;
      expect(judge(reply, startOf(reply)), `${mode} starts done`).not.toBe("right");
    });
    for (const mode of MODES) {
      const q = demoOf(mode), { before, after } = exampleOf(q);
      if (q.reply.type === "choose") continue;
      expect(judge(q.reply, after), mode).toBe("right");
      expect(judge(q.reply, before), mode).not.toBe("right");
    }
  });

  it("wants two different ways, whatever order the notes lie in", () => {
    const reply = demoOf("two-answers").reply, made = (list: number[], first?: number[]): Made => ({ text: "", count: 0, list, held: 0, first });
    expect(judge(reply, made([1, 3]))).toBe("half");
    expect(judge(reply, made([3, 1], [1, 3]))).toBe("same");
    expect(judge(reply, made([2, 2], [1, 3]))).toBe("right");
    expect(judge(reply, made([4]))).toBe("wrong");
    expect(sameWay([100, 500], [500, 100])).toBe(true);
  });

  it("forgets a wrong fix when another place is picked", () => {
    const { reply } = demoOf("fix-pattern");
    const wrong = MOVES.swap(1)(MOVES.single(2, startOf(reply).list)(startOf(reply)))!;
    expect(judge(reply, wrong)).toBe("wrong");
    expect(judge(reply, MOVES.swap(1)(MOVES.single(3, startOf(reply).list)(wrong))!)).toBe("right");
  });

  it("moves in whole, safe steps", () => {
    const empty: Made = { text: "", count: 0, list: [], held: 0 };
    expect(MOVES.count(-1)(empty)).toBeNull();
    expect(MOVES.digit("4")({ ...empty, text: "120" })).toBeNull();
    expect(MOVES.minutes(60)({ ...empty, count: 750 }).count).toBe(90);
    expect(MOVES.minutes(-60)({ ...empty, count: 60 }).count).toBe(720);
    const sorting = MOVES.drop(1)({ ...empty, list: [-1, -1] })!;
    expect(sorting).toMatchObject({ list: [1, -1], held: 1 });
    expect(ready({ type: "sort", bins: [], cards: [] }, sorting)).toBe(false);
    expect(MOVES.hold(0)(sorting)).toMatchObject({ list: [-1, -1], held: 0 });
  });
});

describe("Grade 1 board: words", () => {
  afterEach(() => PreferencesAPI.update({ language: null }));

  it("lists every sentence to record, and prints an answer to every question", () => {
    for (const language of ["en", "km"] as const) {
      PreferencesAPI.update({ language });
      const lines = voiceLines(language), listed = new Set(lines.map((l) => l.text));
      expect(listed.size).toBe(lines.length);
      for (const { text } of lines) expect(text).not.toMatch(/skills\.|\{/);
      const missing = new Set<string>();
      each(45, (q) => {
        const line = aloud(said(q.spoken ?? q.ask));
        if (!listed.has(line)) missing.add(`${q.mode}: ${line}`);
        expect(answerOf(q.reply), q.mode).not.toBe("");
        expect(boardSheet.printed!(q)!.text).not.toMatch(/skills\.|\{/);
      });
      for (const mode of MODES) if (!listed.has(aloud(said(demoOf(mode).ask)))) missing.add(mode);
      expect([...missing]).toEqual([]);
    }
  });

  it("does not tell a number to hear in what is written", () => {
    const q = fresh("hear-number", 2);
    expect(boardSheet.printed!(q)!.text).not.toMatch(/\d/);
    expect(said(q.ask)).not.toMatch(/\d/);
  });

  it("draws every question on screen and on paper", () => {
    each(6, (q) => {
      const page = render(<>{q.art && <ArtView art={q.art} />}{boardSheet.figure!(q)}</>);
      expect(page.container.textContent, q.mode).not.toMatch(/skills\.|undefined|NaN/);
      expect(page.container.innerHTML, q.mode).not.toMatch(/NaN|undefined/);
      page.unmount();
    });
  });
});

describe("Grade 1 board: a round", () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  const later = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const button = (name: string) => document.querySelector<HTMLElement>(`[data-early="${name}"]`);
  const tap = (name: string) => { expect(button(name), name).toBeTruthy(); fireEvent.click(button(name)!); };
  const open = (question: NonNullable<Params["question"]>) => renderActivity(skill.activities.board, { params: { question } });
  const teach = (mode: string) => words.teach[mode];
  const names = () => [...document.querySelectorAll<HTMLElement>("[data-early]")].map((e) => e.dataset.early!);

  it.each(MODES)("%s: shows the example, then helps without the answer", async (mode) => {
    const h = open({ mode });
    await later(50);
    const here = names();
    expect(new Set(here).size).toBe(here.length);
    expect(here).toContain(exampleOf(demoOf(mode)).tap);
    fireEvent.click(screen.getByRole("button", { name: teach(mode) }));
    expect(document.body.textContent).not.toMatch(/skills\.|undefined|NaN/);
    tap("help");
    expect(screen.getAllByText(words.how[mode]).length).toBeGreaterThan(0);
    expect(screen.queryByTestId("early-hand")).toBeNull();
    tap("help");
    expect(screen.getByRole("button", { name: teach(mode) })).toBeTruthy();
    h.unmount();
  });

  it.each([...MODES, ...Object.keys(FIXES)])("%s: can be answered by tapping", (mode) => {
    const { reply } = fresh(mode, 1);
    let made = startOf(reply), chosen = -1;
    const view = () => <ReplyBoard reply={reply} made={made} live shaking={null} solved={false} check={() => undefined} choose={(i) => { chosen = i; }}
      move={(change) => { const next = change(made); expect(next).not.toBeNull(); made = next!; page.rerender(view()); }} />;
    const page = render(view());
    for (const name of tapsFor(reply)) tap(name);
    if (reply.type === "choose") expect(chosen).toBe(reply.right);
    else {
      expect(ready(reply, made)).toBe(true);
      expect(judge(reply, made)).toBe(reply.type === "pay" && reply.ways === 2 ? "half" : "right");
    }
    page.unmount();
  });

  const answers = (h: ReturnType<typeof open>) => h.koda.calls.filter((c) => c.name === "learning.answered").map((c) => c.args[0]);
  const next = () => Number(screen.getByTestId("sum").textContent!.match(/^\d+, (\d+)/)![1]) + 1;

  it("plays a whole round, one mistake and all", async () => {
    const h = open({ mode: "next-number", questionsPerRound: 3 });
    fireEvent.click(screen.getByRole("button", { name: teach("next-number") }));
    const first = next();
    tap("key-1");
    tap("check");
    await later(900);
    expect(screen.getAllByText(words.tip["next-number"]).length).toBeGreaterThan(0);
    expect(next()).toBe(first);
    tap("key-back");
    for (const d of String(first)) tap(`key-${d}`);
    tap("check");
    await later(1600);
    expect(answers(h)).toMatchObject([{ correct: false }, { correct: true, given: String(first) }]);
    h.unmount();
  });

  const speech = (h: ReturnType<typeof open>) => h.koda.calls.filter((c) => c.name === "speech.say").map((c) => c.args[0]);

  it("answers in the shared voice first, then says what is on screen", async () => {
    const played = vi.spyOn(voiceClips, "playReaction").mockImplementation((_name, _rate, _skill, onEnd) => { window.setTimeout(() => onEnd?.(), 1000); return true; });
    const h = open({ mode: "next-number" });
    fireEvent.click(screen.getByRole("button", { name: teach("next-number") }));
    await later(50);
    expect(speech(h).at(-1)).toBe(words.ask["next-number"]);
    const want = next();
    tap("key-1");
    tap("check");
    expect(played.mock.calls.at(-1)?.slice(0, 1)).toEqual(["incorrect"]);
    await later(900);
    // Not over the top of the shared voice.
    expect(speech(h).at(-1)).toBe(words.ask["next-number"]);
    await later(200);
    expect(speech(h).at(-1)).toBe(words.tip["next-number"]);
    tap("key-back");
    // The tip has gone from the screen, and Koda does not say it again.
    const before = speech(h).length;
    await later(8100);
    expect(speech(h).length).toBe(before);
    for (const d of String(want)) tap(`key-${d}`);
    tap("check");
    expect(played.mock.calls.at(-1)?.slice(0, 1)).toEqual(["correct"]);
    await later(1050);
    expect(speech(h).at(-1)).toBe(words.praise["next-number"]);
    played.mockRestore();
    h.unmount();
  });

  it("explains out loud exactly what it writes, and asks again after the example", async () => {
    const h = open({ mode: "ten-first" });
    fireEvent.click(screen.getByRole("button", { name: teach("ten-first") }));
    await later(16500);
    expect(screen.getByText(words.how["ten-first"])).toBeTruthy();
    expect(speech(h).at(-1)).toBe(words.how["ten-first"]);
    tap("help");
    await later(100);
    fireEvent.click(screen.getByRole("button", { name: teach("ten-first") }));
    await later(50);
    expect(speech(h).at(-1)).toBe(words.ask["ten-first"]);
    h.unmount();
  });

  it("reads signs as words, and offers Studio only what Koda says", () => {
    expect(aloud("That is 5 + □ = 7.", "en")).toBe("That is 5 plus what equals 7.");
    expect(aloud("គឺ 3 + 1។", "km")).toBe("គឺ 3 បូក 1។");
    for (const line of voiceLines("en")) expect(line.text).not.toMatch(/[+−=□<>]/);
    const offered = studioLines(skill, "en", [], []);
    expect(offered.map((l) => l.text).sort()).toEqual([...new Set(voiceLines("en").map((l) => l.text))].sort());
    expect(offered.find((l) => l.text === words.teach["next-number"])?.label).toBe("What Comes Next?");
  });

  it("asks for a second way, and says so when it is the same one", async () => {
    const h = open({ mode: "two-answers" });
    fireEvent.click(screen.getByRole("button", { name: teach("two-answers") }));
    const want = Number(document.body.textContent!.match(/two cards to make (\d+)/)![1]);
    const put = (a: number) => { tap(`money-${a}`); tap(`money-${want - a}`); tap("check"); };
    put(1);
    await later(300);
    expect(screen.getByTestId("first-way")).toBeTruthy();
    put(1);
    expect(screen.getAllByText(words.tip["same-way"]).length).toBeGreaterThan(0);
    expect(answers(h)).toHaveLength(0);
    tap("paid-1"); tap("paid-0");
    put(2);
    await later(3700);
    expect(answers(h)).toMatchObject([{ correct: true }]);
    h.unmount();
  });

  it("says exactly how many rows of the graph need the child", () => {
    for (const step of [1, 2, 3] as const) for (let i = 0; i < 40; i++) {
      const { ask, reply } = fresh("finish-graph", step);
      if (reply.type !== "graph") throw Error("not a graph");
      expect(reply.begin.filter((n) => n === 0)).toHaveLength(1);
      const toFix = reply.begin.filter((n, row) => n !== reply.want[row]).length;
      expect([ask.key, toFix]).toEqual(step === 1 ? ["ask.finish-graph", 1] : ["ask.graph-fix", 2]);
    }
  });

  it("makes a pattern only from its own pictures, and never breaks a part across two lines", () => {
    for (const step of [1, 2, 3] as const) for (let i = 0; i < 40; i++) {
      const { reply } = fresh("what-comes-next", step), gap = fresh("mend-pattern", step);
      if (reply.type !== "pattern" || gap.reply.type !== "choose" || gap.art?.is !== "pattern") throw Error("not a pattern");
      const whole = [...reply.row, ...reply.want.map((at) => reply.from[at])];
      expect(whole.every((name, at) => at < reply.beat || name === whole[at - reply.beat])).toBe(true);
      expect(new Set(reply.want).size).toBe(reply.from.length);
      const row = gap.art.places, seen = new Set(row.filter(Boolean));
      expect(row.filter((name) => name === null)).toHaveLength(2);
      for (const option of gap.reply.options) if (option.is === "pattern") expect(option.places.every((name) => seen.has(name))).toBe(true);
    }
  });

  it("ends a teaching lesson with one mistake of Koda's, after a part that is right", () => {
    for (const mode of Object.keys(ENDS_WITH)) for (const pace of [-1, 0, 1]) for (let i = 0; i < 30; i++) {
      const ask = (index: number) => questionFor({ question: { mode } } as Params, index, pace);
      expect([ask(1).mode, ask(2).mode, ask(3).mode]).toEqual([mode, mode, ENDS_WITH[mode]]);
      const { reply } = ask(3);
      if (reply.type !== "fix") throw Error("nothing to fix");
      const wrong = reply.want.flatMap((v, at) => (reply.from[v] === reply.row[at] ? [] : [at]));
      expect(wrong).toHaveLength(1);
      expect(wrong[0]).toBeGreaterThanOrEqual(reply.beat);
    }
  });

  it("prints without a word about the screen", () => {
    for (const mode of [...MODES, ...Object.keys(FIXES)]) {
      const text = skill.activities.board.worksheet!.printed!(fresh(mode, 2))!.text;
      expect(text, mode).not.toMatch(/\b(tap|drag|screen|press)\b/i);
    }
  });

  it("gives no example, tip or help in practice", async () => {
    const h = open({ practice: true, modes: ["next-number"], questionsPerRound: 5 });
    expect(button("help")).toBeNull();
    tap("key-1");
    tap("check");
    await later(900);
    expect(screen.queryByText(words.tip["next-number"])).toBeNull();
    h.unmount();
  });
});
