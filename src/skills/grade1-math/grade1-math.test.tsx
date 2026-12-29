import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeActivitySmoke, describeSkillContract, describeSkillLocales, renderActivity } from "../kit/testing";
import { createMixer } from "../kit/early";
import { PreferencesAPI } from "../../lib/preferences";
import course from "../../curriculum/course.json";
import { skill } from ".";
import en from "./locales/en.json";
import { askFor } from "./internal/lines";
import { voiceLines } from "./internal/spoken";
import {
  addOne, addTen, demoBoard, demoQuestion, judge, MODES, model, nextTap, onesOf, openTen, packTen, questionAbout, rubOut, setupOf, startOf,
  takeOne, takeTen, tensOf, tensQuestion, typeDigit, valueOf, type Mode, type Params, type TensQuestion, type Work,
} from "./internal/tens";
import { tensSheet } from "./internal/worksheets";

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales("grade1-math", { complete: ["km"], source: { dir: "src/skills/grade1-math", helper: "tx" } });

const BUILDS: Mode[] = ["fill", "pack", "tens", "trade", "split", "ways"];
const about = (mode: Mode, n: number) => questionAbout(mode, n, "plants", createMixer());

/** Do what a tap on `name` does. */
function press(name: string, w: Work, trading: boolean): Work {
  const [kind, which] = name.split("-");
  switch (kind) {
    case "ten": return which === undefined ? addTen(w)! : trading ? openTen(w, Number(which))! : takeTen(w, Number(which));
    case "one": return addOne(w)!;
    case "pack": return packTen(w)!;
    case "loose": return takeOne(w, Number(which));
    case "box": return { ...w, at: Number(which) as 0 | 1 };
    case "key": return which === "back" ? rubOut(w) : typeDigit(w, which);
    default: throw Error(name);
  }
}
/** Follow the hand from any board until it points at the tick. */
function finish(q: TensQuestion, w: Work): Work {
  for (let i = 0; i < 80; i += 1) {
    const tap = nextTap(q, w);
    if (tap === "check") return w;
    w = press(tap, w, q.mode === "trade" || Boolean(w.first));
  }
  throw Error(`${q.mode} ${q.n}: the hand never reached the tick`);
}

describe("tens and ones: the questions", () => {
  it("places every lesson once, with the practice last", () => {
    const refs = course.units.flatMap((u) => u.lessons).filter((id) => id.startsWith("grade1-math/"));
    expect(refs).toEqual(skill.lessons.map((l) => `grade1-math/${l.id}`));
    for (const lesson of skill.lessons) expect(setupOf(lesson.params as Params).questionsPerRound).toBeLessThanOrEqual(5);
  });

  it("grows inside a lesson, and never asks the same number twice running", () => {
    for (const mode of MODES) for (let round = 0; round < 40; round += 1) {
      const asked = [1, 2, 3].map((i) => tensQuestion({ mode }, i));
      const size = asked.map((q) => q.start ?? q.n);
      const sorted = [...size].sort((a, b) => (mode === "fill" ? b - a : a - b));
      expect(size, mode).toEqual(sorted);
      expect(new Set(size).size, mode).toBe(3);
      expect(size, mode).not.toContain(demoQuestion(mode).start ?? demoQuestion(mode).n);
    }
  });

  it("adapts one step sooner or later", () => {
    expect(tensOf(tensQuestion({ mode: "pack" }, 2, -1).n)).toBe(1);
    expect(tensQuestion({ mode: "pack" }, 2, 1).n).toBeGreaterThanOrEqual(35);
  });

  it("asks each kind once before any comes back in practice", () => {
    const mix = createMixer();
    const kinds = Array.from({ length: 16 }, (_, i) => tensQuestion({ practice: true, modes: [...MODES], questionsPerRound: 5 }, i % 5 + 1, 0, mix).mode);
    expect(new Set(kinds.slice(0, 8)).size).toBe(8);
    expect(new Set(kinds.slice(8)).size).toBe(8);
  });

  it("offers three different answers, one right, including the swapped digits", () => {
    for (const mode of ["digit", "read"] as const) for (let i = 0; i < 300; i += 1) {
      const q = tensQuestion({ mode }, i % 3 + 1);
      const names = q.choices!.map((c) => ("value" in c ? String(c.value) : `${c.count} ${c.place}`));
      expect(new Set(names).size, `${q.n}: ${names}`).toBe(3);
      expect(q.choices!.filter((c) => c.right)).toHaveLength(1);
      if (mode === "read" && q.n < 100) expect(names).toContain(String(onesOf(q.n) * 10 + tensOf(q.n)));
    }
  });
});

describe("tens and ones: the board", () => {
  it("can always be finished by following the hand, from the start or from any mess", () => {
    for (const mode of BUILDS) for (let i = 0; i < 60; i += 1) {
      const q = tensQuestion({ mode }, i % 3 + 1);
      let w = finish(q, startOf(q));
      if (mode === "ways") {
        expect(judge(q, w).is).toBe("half");
        w = finish(q, { ...w, first: [w.tens.length, w.loose.length] });
      }
      expect(judge(q, w).is, `${mode} ${q.n}`).toBe("right");
      if (mode === "pack" || mode === "tens") expect(judge(q, finish(q, model(i % 8, i % 25))).is).toBe("right");
    }
  });

  it("keeps the amount, and the very same plants, when a ten is made or opened", () => {
    const before = model(1, 13);
    const packed = packTen(before)!;
    expect([packed.tens.length, packed.loose.length]).toEqual([2, 3]);
    const opened = openTen(packed, 1)!;
    expect(valueOf(opened)).toBe(23);
    expect([...opened.tens.flat(), ...opened.loose].sort((a, b) => a - b)).toEqual([...before.tens.flat(), ...before.loose]);
    expect(packTen(model(0, 9))).toBeNull();
    expect(openTen(model(1, 30), 0)).toBeNull();
    expect(addTen(model(10, 0))).toBeNull();
  });

  it("answers each real mistake with its own tip", () => {
    const tip = (mode: Mode, n: number, w: Partial<Work>) => { const v = judge(about(mode, n), { ...model(0, 0), ...w }); return "tip" in v ? `${v.is} ${v.tip}` : v.is; };
    expect(tip("pack", 34, model(2, 14))).toBe("almost trade");
    expect(tip("pack", 34, model(4, 3))).toBe("wrong swapped");
    expect(tip("pack", 34, model(3, 0))).toBe("wrong few");
    expect(tip("tens", 40, model(4, 0))).toBe("right");
    expect(tip("tens", 40, model(4, 1))).toBe("wrong many");
    expect(tip("fill", 7, model(0, 9))).toBe("wrong gaps");
    expect(tip("fill", 7, model(0, 11))).toBe("wrong over");
    expect(tip("trade", 22, model(1, 12))).toBe("wrong still");
    expect(tip("trade", 22, model(2, 2))).toBe("right");
    expect(tip("split", 25, { parts: ["2", "5"] })).toBe("wrong worth");
    expect(tip("split", 25, { parts: ["5", "20"] })).toBe("wrong split");
    expect(tip("split", 50, { parts: ["50", "0"] })).toBe("right");
    expect(tip("ways", 24, { ...model(2, 4), first: [2, 4] })).toBe("wrong same");
    expect(tip("ways", 24, { ...model(0, 24), first: [2, 4] })).toBe("right");
  });

  it("shows an example that ends finished, one tap before", () => {
    for (const mode of MODES) {
      const q = demoQuestion(mode);
      if (q.choices) continue;
      const before = demoBoard(q, false);
      expect(nextTap(q, before), mode).not.toBe("check");
      const after = press(nextTap(q, before), before, mode === "trade" || mode === "ways");
      expect([after.tens.length, after.loose.length, after.parts]).toEqual([demoBoard(q, true).tens.length, demoBoard(q, true).loose.length, demoBoard(q, true).parts]);
      expect(judge(q, demoBoard(q, true)).is, mode).toBe("right");
    }
  });
});

describe("tens and ones: words", () => {
  afterEach(() => PreferencesAPI.update({ language: null }));

  it("lists every sentence to record, in both languages, and prints an answer for every question", () => {
    for (const language of ["en", "km"] as const) {
      PreferencesAPI.update({ language });
      const lines = voiceLines(language);
      const listed = new Set(lines.map((l) => l.text));
      expect(listed.size).toBe(lines.length);
      for (const { text } of lines) {
        expect(text).not.toMatch(/skills\.|\{/);
        if (language === "km") expect(text).toMatch(/[ក-៿]/);
      }
      for (const mode of MODES) {
        expect(listed.has(askFor(demoQuestion(mode)))).toBe(true);
        for (let i = 1; i <= 30; i += 1) {
          const q = tensQuestion({ mode }, i % 3 + 1);
          expect(listed.has(askFor(q)), askFor(q)).toBe(true);
          expect(tensSheet.printed!(q)!.answer).not.toBe("");
        }
      }
    }
  });
});

describe("tens and ones: a round", () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  const later = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const tap = (name: string) => fireEvent.click(document.querySelector(`[data-early="${name}"]`)!);
  const open = (question: Setup) => renderActivity(skill.activities.tens, { params: { question } });
  type Setup = NonNullable<Params["question"]>;
  const answers = (h: ReturnType<typeof open>) => h.koda.calls.filter((c) => c.name === "learning.answered").map((c) => c.args[0]);
  const skipDemo = () => fireEvent.click(screen.getByRole("button", { name: en.teach.pack }));
  const target = () => Number(screen.getByTestId("number").textContent);

  it("lets a child build the number, and logs it as right first time", async () => {
    const h = open({ mode: "pack" });
    skipDemo();
    const n = target();
    for (let i = 0; i < tensOf(n); i += 1) tap("ten");
    for (let i = 0; i < onesOf(n); i += 1) tap("one");
    expect(document.querySelectorAll("[data-full-ten='10']").length).toBeGreaterThanOrEqual(tensOf(n));
    tap("check");
    await later(1500);
    expect(answers(h)).toMatchObject([{ correct: true, given: `${tensOf(n)} tens ${onesOf(n)} ones` }]);
    h.unmount();
  });

  it("keeps every tap, even two in the same instant", () => {
    const h = open({ mode: "pack" });
    skipDemo();
    act(() => {
      for (const name of ["ten", "one", "one"]) (document.querySelector(`[data-early="${name}"]`) as HTMLElement).click();
    });
    expect(document.querySelectorAll("[data-early^=ten-]")).toHaveLength(1);
    expect(document.querySelectorAll("[data-early^=loose-]")).toHaveLength(2);
    h.unmount();
  });

  it("has one thing by each name, so the hand in the example points at the right one", async () => {
    for (const mode of MODES) {
      const h = open({ mode });
      await later(100);
      const names = [...document.querySelectorAll<HTMLElement>("[data-early]")].map((e) => e.dataset.early);
      expect(new Set(names).size, mode).toBe(names.length);
      expect(names, mode).toContain(nextTap(demoQuestion(mode), demoBoard(demoQuestion(mode), false)).replace(/^choice-\d$/, "choice-0"));
      h.unmount();
    }
  });

  it("asks for a trade, without calling it wrong, when the amount is right but loose", async () => {
    const h = open({ mode: "pack" });
    skipDemo();
    const n = target();
    expect(document.querySelector("[data-early=pack]")).toBeNull();
    for (let i = 0; i < n; i += 1) tap("one");
    tap("check");
    expect(screen.getByText(en.tip.trade)).toBeTruthy();
    expect(answers(h)).toHaveLength(0);
    tap("pack");
    tap("check");
    await later(1500);
    expect(answers(h)).toMatchObject([{ correct: true }]);
    h.unmount();
  });

  it("explains a miss, and never points at the answer however many there are", async () => {
    const h = open({ mode: "pack" });
    skipDemo();
    tap("ten");
    tap("undo");
    expect(screen.getByText(en.empty)).toBeTruthy();
    tap("ten");
    tap("check");
    await later(900);
    expect(screen.getByText(en.tip.few)).toBeTruthy();
    expect(screen.queryByTestId("early-hand")).toBeNull();
    tap("one");
    expect(screen.queryByText(en.tip.few)).toBeNull();
    for (let i = 0; i < 3; i += 1) {
      tap("one");
      tap("undo");
      if (target() === 11) tap("undo");
      tap("check");
      await later(900);
      expect(screen.queryByTestId("early-hand")).toBeNull();
    }
    h.unmount();
  });

  it("has a Help button: first how to do it, then the example again, on every kind of question", async () => {
    for (const mode of MODES) {
      const h = open({ mode });
      fireEvent.click(screen.getByRole("button", { name: en.teach[mode] }));
      tap("help");
      expect(screen.getAllByText(en.how[mode]).length, mode).toBeGreaterThan(0);
      expect(screen.queryByTestId("early-hand"), mode).toBeNull();
      const asked = document.querySelector("[data-testid=number]")?.textContent;
      tap("help");
      expect(screen.getAllByText(en.teach[mode]).length, mode).toBeGreaterThan(0);
      fireEvent.click(screen.getByRole("button", { name: en.teach[mode] }));
      // Back to the child's own question, as it was.
      expect(document.querySelector("[data-testid=number]")?.textContent).toBe(asked);
      expect(screen.queryByTestId("early-hand"), mode).toBeNull();
      h.unmount();
    }
  });

  it("gives no example, tip or hand in practice", async () => {
    const h = open({ practice: true, modes: ["pack"], questionsPerRound: 5 });
    expect(document.querySelector("[data-early=help]")).toBeNull();
    tap("ten");
    tap("check");
    await later(1000);
    expect(screen.queryByTestId("early-hand")).toBeNull();
    for (const text of Object.values(en.tip)) expect(screen.queryByText(text)).toBeNull();
    h.unmount();
  });

  it("draws every kind of question", () => {
    for (const mode of MODES) {
      const h = open({ mode });
      expect(document.querySelector("[data-early]"), mode).toBeTruthy();
      h.unmount();
      const sheet = render(<>{tensSheet.figure!(tensQuestion({ mode }, 2))}</>);
      expect(sheet.container.textContent !== null).toBe(true);
      sheet.unmount();
    }
  });
});
