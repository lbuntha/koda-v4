import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import course from "../../curriculum/course.json";
import { PreferencesAPI } from "../../lib/preferences";
import { renderActivity } from "../kit/testing";
import { skill } from ".";
import { Holders } from "./board/Holders";
import { tx } from "./internal/i18n";
import { askKey, demoOf, lessonOf, MAKERS, MOST, questionFor, setupOf, signature, type Params, type Question } from "./internal/question";
import { fitSheet } from "./internal/sheet";
import { voiceLines } from "./internal/voiceLines";
import { exampleOf, isRight, put, ready, solutionOf, startOf, takeBack, tipFor, waiting, type Work } from "./internal/work";
import en from "./locales/en.json";
import km from "./locales/km.json";

const MODES = Object.keys(MAKERS), LESSONS = MODES.filter((m) => !m.endsWith("challenge"));
/** Every question a lesson can ask, many times over. */
const each = (look: (q: Question, step: number) => void, times = 300, modes = MODES) => {
  for (const mode of modes) for (let i = 0; i < times; i += 1) look(questionFor({ mode }, (i % 5) + 1, ([-1, 0, 1] as const)[i % 3]), (i % 5) + 1);
};
const about = (q: Question) => `${q.mode} ${q.kind} ${q.place} ${q.n} ÷ ${q.size}`;

describe("Grade 3 Math: the unit", () => {
  it("has a maker for every lesson, in the plan's order on the path", () => {
    expect(skill.lessons.map((l) => l.id)).toEqual(["m01", "m02", "m03", "m04", "m05", "m06", "m21", "m22", "m07", "m08", "m09", "m10", "m11", "m12", "m13", "m14", "m15", "m16", "m17", "m18", "m19", "m20"].flatMap((m) => ["01", "02", "03", "04", "05", "practice"].map((l) => `${m}-${l}`)));
    expect(course.units.flatMap((u) => u.lessons).filter((id) => id.startsWith("grade3-math/"))).toEqual(skill.lessons.map((l) => `grade3-math/${l.id}`));
    const setups = skill.lessons.filter((l) => l.activity === "grade3-math/fit").map((l) => setupOf(l.params as Params));
    expect(new Set(setups.flatMap((s) => [s.mode, s.challenge].filter(Boolean)))).toEqual(new Set(MODES));
  });
  it("never lets a core lesson wait for the extra one", () => {
    for (const l of skill.lessons) expect((l.requires ?? []).filter((r) => r.endsWith("-05"))).toEqual([]);
  });
});

describe("Grade 3 Math: the questions", () => {
  it("has the right answer, by sums of its own", () => {
    each((q) => {
      const full = (q.n - (q.n % q.size)) / q.size, rest = q.n - full * q.size, want = q.want.map(Number);
      const right = { groups: [full], each: [q.size], exact: [full, full], left: [full, rest], fix: [full, rest], need: [full + (rest ? 1 : 0)], full: [full], plan: [full, rest, full + 1] }[q.kind];
      expect(want, about(q)).toEqual(right);
      expect(q.n, about(q)).toBeLessThanOrEqual(MOST);
      if (["groups", "each", "exact"].includes(q.kind)) expect(rest, about(q)).toBe(0);
      if (["left", "fix", "plan", "full"].includes(q.kind)) expect(rest, about(q)).toBeGreaterThan(0);
      expect(full, about(q)).toBeGreaterThanOrEqual(2);
    });
  });
  it("is never right before the child starts, and the board leads to the answer", () => {
    each((q) => {
      const start = startOf(q), end = solutionOf(q);
      expect(ready(start), about(q)).toBe(false);
      expect(ready(end) && isRight(q, end), about(q)).toBe(true);
      const typed = (at: number) => Number(q.want[at]), full = end.out.filter((n) => n === q.size).length;
      if (q.kind === "each") expect(end.out.every((n) => n === typed(0)), about(q)).toBe(true);
      else if (q.kind === "need") expect(end.out.length, about(q)).toBe(typed(0));
      else if (q.kind === "plan") expect([full, end.out.length], about(q)).toEqual([typed(0), typed(2)]);
      else expect(full, about(q)).toBe(typed(0));
      if (q.kind === "left" || q.kind === "fix") expect(waiting(q, end), about(q)).toBe(typed(1));
      expect(put(q, { ...end, out: solutionOf({ ...q, kind: q.kind === "full" ? "need" : q.kind }).out }), about(q)).toBeNull();
    });
  });
  it("starts Koda's mistake a group or two short", () => {
    each((q) => { expect(q.begin, about(q)).toBeGreaterThanOrEqual(1); expect(waiting(q, startOf(q)), about(q)).toBeGreaterThanOrEqual(q.size); }, 200, ["m09-05"]);
  });
  it("asks both kinds: groups and each, everyone and only full ones, and once nothing is left", () => {
    const kinds = (mode: string) => [1, 2, 3, 4, 5].map((i) => questionFor({ mode }, i));
    expect(kinds("m09-01").map((q) => q.kind)).toEqual(["groups", "each", "groups", "each", "groups"]);
    const fit = kinds("m09-04");
    expect(fit.slice(0, 4).map((q) => q.kind)).toEqual(["need", "need", "full", "need"]);
    expect(fit[3].n % fit[3].size).toBe(0);
  });
  it("puts the picture away for the last two, unless it is going badly", () => {
    expect([1, 2, 3, 4, 5].map((i) => questionFor({ mode: "m09-03" }, i).shown)).toEqual([true, true, true, false, false]);
    expect(questionFor({ mode: "m09-03" }, 5, -1).shown).toBe(true);
  });
  it("does not repeat in a round, and never asks Koda's own example", () => {
    for (const mode of LESSONS) for (let round = 0; round < 40; round += 1) {
      const asked = [1, 2, 3, 4, 5].map((i) => signature(questionFor({ mode }, i, ([-1, 0, 1] as const)[round % 3])));
      expect(new Set(asked).size, mode).toBe(5);
      expect(asked, mode).not.toContain(signature(demoOf(mode)));
    }
  });
  it("gives a race the same questions, and practice every lesson with the challenge last", () => {
    for (const mode of LESSONS) { const raced = () => [1, 2, 3].map((i) => signature(questionFor({ mode, seed: "room" }, i))); expect(raced()).toEqual(raced()); }
    const asked = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => questionFor(skill.lessons.find((l) => l.id === "m09-practice")!.params as Params, i));
    expect(asked[7].kind).toBe("plan");
    expect(new Set(asked.slice(0, 7).map((q) => q.mode))).toEqual(new Set(["m09-01", "m09-02", "m09-03", "m09-04"]));
    expect(new Set(asked.map((q) => q.kind))).toEqual(new Set(["groups", "each", "exact", "left", "full", "plan"]));
    expect(asked.some((q) => q.shown)).toBe(false);
  });
});

describe("Grade 3 Math: the help", () => {
  const ask = (kind: Question["kind"], n: number, size: number): Question => { const q = { ...questionFor({ mode: "m09-03" }, 1), kind, n, size, begin: 0 }; return { ...q, want: solutionWant(q) }; };
  const solutionWant = (q: Question) => ({ left: [Math.floor(q.n / q.size), q.n % q.size], need: [Math.ceil(q.n / q.size)], full: [Math.floor(q.n / q.size)], groups: [q.n / q.size] } as Record<string, number[]>)[q.kind].map(String);
  const typed = (q: Question, ...boxes: number[]): Work => ({ ...startOf(q), boxes: boxes.map(String) });
  it("asks about what the child's own numbers say, and never tells the answer", () => {
    expect(tipFor(ask("left", 20, 6), typed(ask("left", 20, 6), 2, 8))).toBe("another");
    expect(tipFor(ask("need", 26, 6), typed(ask("need", 26, 6), 4))).toBe("waiting");
    expect(tipFor(ask("full", 29, 8), typed(ask("full", 29, 8), 4))).toBe("onlyFull");
    expect(tipFor(ask("groups", 24, 6), typed(ask("groups", 24, 6), 6))).toBe("count");
    expect(tipFor(ask("need", 26, 6), typed(ask("need", 26, 6), 7))).toBeNull();
    for (const line of voiceLines("en")) expect(line.text).not.toMatch(/\d/);
  });
  it("undoes what was put, one step at a time", () => {
    each((q) => { const start = startOf(q), one = put(q, start)!; expect(takeBack(q, one)!.out, about(q)).toEqual(start.out); }, 60);
  });
  it("ends its example right, one tap after the hand", () => {
    for (const mode of LESSONS) {
      const q = demoOf(mode);
      expect(isRight(q, exampleOf(q, true)), mode).toBe(true);
      expect(ready(exampleOf(q, false)), mode).toBe(false);
    }
  });
});

describe("Grade 3 Math: words", () => {
  it("lists every sentence for recording, in both languages", () => {
    const lines = new Set(voiceLines("en").map((l) => l.text));
    each((q) => { expect(lines).toContain(tx(askKey(q))); expect(lines).toContain(tx(`how.${lessonOf(q.mode)}`)); expect(lines).toContain(tx(`praise.${lessonOf(q.mode)}`)); }, 40);
    for (const mode of LESSONS) expect(lines).toContain(tx(`teach.${mode}`));
    for (const l of voiceLines("km")) { expect(l.text).toMatch(/[ក-៿]/); expect(l.text).not.toMatch(/ឯង|skills\./); }
  });
  it("has the same words in both languages", () => {
    const keys = (o: object, at = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [`${at}${k}`] : keys(v as object, `${at}${k}.`)));
    expect(keys(km).filter((k) => !k.startsWith("lessons."))).toEqual(keys(en));
    expect(Object.keys(km.lessons)).toEqual(skill.lessons.map((l) => l.id));
  });
  it("prints every question, with its answer", () => {
    for (const mode of MODES) for (let i = 0; i < 6; i += 1) {
      const q = fitSheet.build({ mode }, i, new Set(), { current: null }) as Question, { container } = render(<>{fitSheet.figure!(q)}</>);
      const printed = fitSheet.printed!(q)!;
      expect(printed.answer).toMatch(/\d/);
      expect(`${printed.text} ${printed.answer} ${container.innerHTML}`).not.toMatch(/skills\.|NaN|undefined|\btap\b/i);
      cleanup();
    }
  });
});

describe("Grade 3 Math: played", () => {
  beforeEach(() => { vi.useFakeTimers(); PreferencesAPI.reset(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  const find = (name: string) => document.querySelector<HTMLButtonElement>(`[data-early="${name}"]`);
  const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const tap = (name: string) => { const b = find(name); expect(b, name).not.toBeNull(); expect(b!.disabled, `${name} is off`).toBe(false); fireEvent.click(b!); };

  it.each(MODES)("%s is answered with its own buttons", async (mode) => {
    const params = { mode, seed: "played", questionsPerRound: 2 };
    const { results } = renderActivity(skill.activities.fit, { params, features: { koda_first: false, audio_speech: false } });
    for (let i = 1; i <= 2; i += 1) {
      const q = questionFor(params, i), start = startOf(q), end = solutionOf(q);
      if (!q.shown) tap("open");
      const puts = q.kind === "each" ? end.out[0] : end.out.length - start.out.length;
      for (let n = 0; n < puts; n += 1) tap("put");
      q.want.forEach((digits, at) => { tap(`box-${at}`); [...digits].forEach((d) => tap(`key-${d}`)); });
      tap("check");
      await wait(4500);
      const next = [...document.querySelectorAll("button")].find((b) => /^(next|finish|continue)/i.test(b.textContent!.trim()));
      if (next) { fireEvent.click(next); await wait(600); }
    }
    expect(results, mode).toHaveLength(1);
    expect(results[0], mode).toMatchObject({ accuracy: 1 });
  });

  it("offers to work it out together after two misses, and leaves the answer to the child", async () => {
    const params = { mode: "m09-03", seed: "walk", questionsPerRound: 1 }, q = questionFor(params, 1), wrongFull = String((Number(q.want[0]) + 1) % 10 || 1);
    const { results } = renderActivity(skill.activities.fit, { params, features: { koda_first: false, audio_speech: false } });
    for (let miss = 0; miss < 2; miss += 1) {
      expect(find("together")).toBeNull();
      if (!miss) { tap(`key-${wrongFull}`); tap("box-1"); tap("key-1"); }
      tap("check"); await wait(2500);
    }
    tap("together"); await wait(100);
    const puts = solutionOf(q).out.length;
    for (let n = 0; n < puts; n += 1) {
      expect(document.querySelector("[data-glow]")?.getAttribute("data-early")).toBe("put");
      // Anything else waits.
      fireEvent.click(find("take-back")!);
      expect(document.querySelectorAll("[data-holder]")).toHaveLength(n);
      tap("put");
    }
    expect(document.querySelector("[data-glow]")).toBeNull();
    expect(document.body.textContent).toContain("Now you finish it.");
    expect(find("box-0")!.textContent).toBe("");
    q.want.forEach((digits, at) => { tap(`box-${at}`); [...digits].forEach((d) => tap(`key-${d}`)); });
    tap("check"); await wait(4500);
    fireEvent.click([...document.querySelectorAll("button")].find((b) => /^(next|finish|continue)/i.test(b.textContent!.trim()))!); await wait(600);
    expect(results[0].accuracy).toBeLessThan(1);
  });

  it("does not show how many go in each until it is solved", () => {
    const q = demoOf("m09-01"), sharing = { ...q, kind: "each" as const, begin: 4, n: 24, size: 6, want: ["6"] };
    const { container } = render(<Holders question={sharing} work={startOf(sharing)} solved={false} />);
    expect(container.querySelectorAll("[data-holder] .border-dashed")).toHaveLength(4);
  });
});
