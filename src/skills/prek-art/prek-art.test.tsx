import { act, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeActivitySmoke, describeSkillContract, describeSkillLocales, renderActivity } from "../kit/testing";
import { createMixer } from "../kit/early";
import { PICTURES } from "../kit/early/Picture";
import { skill } from ".";
import { DRAWINGS, LINES, evenly, inkOf, partsOf, sameShape, type DrawingName } from "../kit/early/art";
import { FEELS, MAKES, PAINT_MODES, SCENES, TAP_MODES, TRIPS, buildQuestion, drawQuestion, makeQuestion, paintQuestion, sceneQuestion, sortQuestion, tapQuestion, traceQuestion, type Art, type ArtSetup, type Line } from "./internal/questions";
import { words } from "./internal/say";

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales("prek-art", { complete: ["km"], source: { dir: "src/skills/prek-art", helper: "tArt" } });

const many = (times: number, run: (mix: ReturnType<typeof createMixer>) => void) => { for (let i = 0; i < times; i += 1) run(createMixer()); };
const setupOf = (id: string) => (skill.lessons.find((l) => l.id === id)!.params as { question: ArtSetup }).question;
const lessonsOf = (activity: string) => skill.lessons.filter((l) => l.activity === `prek-art/${activity}`).map((l) => l.id);
const said = (line: Line) => { const text = words(line); expect(text).not.toMatch(/skills\.|undefined|\{\w+\}/); return text; };

describe("mixed-up questions", () => {
  it.each(TAP_MODES)("tap %s: one right paint, no twins", (mode) => {
    many(80, (mix) => { for (const pace of [-1, 0, 1] as const) for (const n of [1, 2, 3]) {
      const q = tapQuestion({ mode }, n, pace, mix);
      expect(q.choices.filter((c) => c.right)).toHaveLength(1);
      expect(q.choices.length).toBeGreaterThanOrEqual(2);
      expect(new Set(q.choices.map((c) => JSON.stringify(c.art))).size).toBe(q.choices.length);
      for (const art of [q.model?.art, ...q.choices.map((c) => c.art)] as (Art | undefined)[]) if (art?.kind === "picture") expect(PICTURES).toContain(art.name);
      said(q.line); q.choices.forEach((c) => said(c.label));
    } });
  });
  it("a paint is warm or cool, never both", () => {
    expect(FEELS.warm.filter((p) => (FEELS.cool as readonly string[]).includes(p))).toEqual([]);
    many(40, (mix) => { const q = sortQuestion({}, 3, 0, mix); expect(new Set(q.pieces.map((p) => p.bin)).size).toBe(2); });
  });
  it("every line stays on the page and moves in even steps", () => {
    many(60, (mix) => { for (const line of Object.values(LINES)) {
      const points = evenly(line(mix.random));
      expect(points.length).toBeGreaterThan(25);
      for (const [x, y] of points) { expect(x).toBeGreaterThan(20); expect(x).toBeLessThan(280); expect(y).toBeGreaterThan(20); expect(y).toBeLessThan(220); }
      for (let i = 1; i < points.length; i += 1) expect(Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])).toBeLessThan(5.1);
    } });
    for (const names of TRIPS) for (const name of names) expect(PICTURES).toContain(name);
  });
  it("Koda begins a line only when the child is to finish it", () => {
    many(20, (mix) => { expect(traceQuestion({ mode: "wavy" }, 1, 0, mix).start).toBe(0); expect(traceQuestion({ mode: "finish" }, 1, 0, mix).start).toBeGreaterThan(8); });
  });
  it.each(lessonsOf("build"))("%s: a shape in the tray for every empty place, in turn", (id) => {
    many(60, (mix) => { for (const n of [1, 2, 3]) {
      const q = buildQuestion(setupOf(id), n, 0, mix);
      expect(q.missing.length).toBeGreaterThanOrEqual(2);
      expect([...q.tray].sort()).toEqual([...q.missing].sort());
      for (const m of q.missing) expect(q.parts.some((p) => p.id === m && !p.fixed)).toBe(true);
      said(q.line);
    } });
  });
  it.each(PAINT_MODES)("paint %s: a pot for every place, and something to choose", (mode) => {
    many(80, (mix) => { for (const pace of [-1, 0, 1] as const) for (const n of [1, 2, 3]) {
      const q = paintQuestion({ mode }, n, pace, mix);
      expect(q.pots.length).toBeGreaterThanOrEqual(2);
      expect(new Set(q.pots).size).toBe(q.pots.length);
      if (mode === "free") expect(q.todo).toEqual({});
      else expect(Object.keys(q.todo).length).toBeGreaterThan(0);
      for (const p of Object.values(q.todo)) expect(q.pots).toContain(p);
      if (mode === "mirror") for (const p of q.parts) if (p.twin) expect(q.parts.find((o) => o.id === p.twin)!.paint).toBe(p.paint);
      if (mode.startsWith("print")) expect(q.parts.slice(0, 3).every((p) => !(inkOf(p) in q.todo))).toBe(true);
      said(q.line);
    } });
  });
  it("drawings fit the page, and both sides of a folded one are true twins", () => {
    for (const name of Object.keys(DRAWINGS) as DrawingName[]) {
      const parts = partsOf(name);
      expect(new Set(parts.map((p) => p.id)).size).toBe(parts.length);
      for (const p of parts) if (p.twin) { const o = parts.find((x) => x.id === p.twin)!; expect(o.x).toBeCloseTo(300 - p.x); expect([o.y, o.w, o.h, o.shape]).toEqual([p.y, p.w, p.h, p.shape]); }
    }
  });
  it("things to make have pictures and names", () => {
    many(30, (mix) => {
      for (const mode of Object.keys(MAKES)) { const q = makeQuestion({ mode }, 1, 0, mix); expect(PICTURES).toContain(q.base); for (const s of q.steps) { expect(s.options).toHaveLength(3); for (const o of s.options) { expect(PICTURES, o).toContain(o); said({ key: `things.${o}` }); } } said(q.line); }
      const scene = sceneQuestion({}, 1, 0, mix); for (const t of scene.things) { expect(PICTURES, t).toContain(t); said({ key: `things.${t}` }); }
      expect(Object.values(SCENES).map((s) => s.sky)).toContain(scene.sky);
    });
  });
});

it.each(["en", "km"])("every %s sentence a lesson can say is on the recording list", (lang) => {
  const listed = skill.voiceLines!(lang);
  expect(new Set(listed.map((l) => l.text)).size).toBe(listed.length);
  for (const l of listed) expect(l.text).not.toMatch(/skills\.|undefined|\{\w+\}/);
  if (lang !== "en") return;
  const english = new Set(listed.map((l) => l.text));
  many(120, (mix) => {
    const asks: { line: Line }[] = [];
    for (const n of [1, 2, 3, 4, 5]) for (const l of skill.lessons) {
      const s = (l.params as { question: ArtSetup }).question;
      const make = { tap: tapQuestion, sort: sortQuestion, trace: traceQuestion, build: buildQuestion, paint: paintQuestion, make: makeQuestion, scene: sceneQuestion, draw: drawQuestion }[l.activity.split("/")[1]]!;
      asks.push(make(s, n, 0, mix));
    }
    for (const q of asks) expect(english).toContain(words(q.line));
  });
});

it("every lesson opens", () => {
  for (const lesson of skill.lessons) {
    const h = renderActivity(skill.activities[lesson.activity.split("/")[1]], { params: lesson.params as Record<string, unknown> });
    expect(h.text(), lesson.id).not.toMatch(/skills\.|\{\w+\}/);
    h.unmount();
  }
});

describe("playing", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const later = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const open = (activity: string, params: Record<string, unknown>) => renderActivity(skill.activities[activity], { features: { koda_first: false }, settings: { praiseMs: 0 }, params: { questionsPerRound: 2, ...params } });

  it("makes a face, and nothing is wrong", async () => {
    const h = open("make", { mode: "face" });
    for (let round = 0; round < 2; round += 1) {
      await later(10);
      expect((h.screen.getByRole("button", { name: "Done" }) as HTMLButtonElement).disabled).toBe(true);
      for (let i = 0; i < 4; i += 1) { fireEvent.click(document.querySelector('[data-early="option-1"]')!); await later(10); }
      fireEvent.click(h.screen.getByRole("button", { name: "Done" }));
      await later(900);
    }
    expect(h.results).toEqual([expect.objectContaining({ stars: 3 })]);
  });
  it("takes a sticker back", async () => {
    const h = open("scene", { pool: "farm" });
    await later(10);
    fireEvent.click(h.screen.getByRole("button", { name: "pig" }));
    expect((h.screen.getByRole("button", { name: "Done" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(h.screen.getByRole("button", { name: "Take it back" }));
    expect((h.screen.getByRole("button", { name: "Done" }) as HTMLButtonElement).disabled).toBe(true);
  });
  it("traces a line from start to end without a finger", async () => {
    const h = open("trace", { mode: "wavy" });
    for (let round = 0; round < 2; round += 1) {
      await later(10);
      for (let i = 0; i < 5; i += 1) { const b = document.querySelector<HTMLButtonElement>('[data-early="page"] button')!; if (!b.disabled) fireEvent.keyDown(b, { key: "Enter" }); await later(5); }
      await later(900);
    }
    expect(h.results).toHaveLength(1);
  });
  it("a paint in the wrong place is not put on, and the right one is", async () => {
    const h = open("paint", { mode: "print", countRange: [1, 1] });
    await later(10);
    const pots = [...document.querySelectorAll<HTMLButtonElement>('[data-early^="pot-"]')];
    const empty = () => [...document.querySelectorAll('g[role="button"]')];
    expect(empty()).toHaveLength(1);
    fireEvent.click(empty()[0]);
    expect(empty()).toHaveLength(1);
    for (const pot of pots) { fireEvent.click(pot); if (empty()[0]) fireEvent.click(empty()[0]); await later(750); }
    expect(h.koda.calls.some((c) => c.name === "speech.say" && String(c.args[0]).startsWith("Beautiful!"))).toBe(true);
  });
  it("two petals of one size are the same shape", () => {
    const [a, b] = partsOf("flower").filter((p) => p.group === "petals");
    expect(sameShape(a, b)).toBe(true);
  });
});
