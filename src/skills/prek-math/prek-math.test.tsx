import { act, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeActivitySmoke, describeSkillContract, describeSkillLocales, renderActivity } from "../kit/testing";
import { createFlights, createMixer, growing, placeAt } from "../kit/early";
import { skill } from ".";
import { BOX_THINGS, THINGS, placeQuestion, sameQuestion, sortQuestion } from "./internal/questions";

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales("prek-math", { complete: ["km"], source: { dir: "src/skills/prek-math", helper: "tPre" } });

const rounds = [1, 2, 3] as const;

describe("mixed-up questions", () => {
  it("starts with 2 choices, then 3, then 4, always with exactly one that is the same", () => {
    for (let run = 0; run < 200; run += 1) {
      const mix = createMixer();
      const asked = rounds.map((i) => sameQuestion({}, i, 0, mix));
      expect(asked.map((q) => q.choices.length)).toEqual([2, 3, 4]);
      for (const q of asked) {
        expect(q.choices.filter((c) => c === q.target)).toHaveLength(1);
        expect(new Set(q.choices).size).toBe(q.choices.length);
      }
      expect(new Set(asked.map((q) => q.target)).size, "a different word each question").toBe(3);
    }
  });
  it("puts the right one in every position", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 100; i += 1) { const q = sameQuestion({}, 3, 0, createMixer()); seen.add(q.choices.indexOf(q.target)); }
    expect(seen.size).toBe(4);
  });
  it("always sorts both shapes", () => {
    for (let i = 0; i < 100; i += 1) for (const n of rounds) {
      const { pieces } = sortQuestion({}, n, 0, createMixer());
      expect(pieces).toHaveLength(n + 1);
      expect(new Set(pieces.map((p) => p.shape)).size).toBe(2);
    }
  });
  it("asks for in and out in the first two questions, in either order", () => {
    const first = new Set<string>();
    for (let i = 0; i < 60; i += 1) {
      const mix = createMixer();
      const firstWay = i % 2 ? "in" as const : "out" as const;
      const [a, b, c] = rounds.map((n) => placeQuestion({ firstWay }, n, 0, mix));
      expect(new Set([a.way, b.way]).size).toBe(2);
      expect(new Set([a.target, b.target, c.target]).size).toBe(3);
      for (const q of [a, b, c]) { expect(q.things).toContain(q.target); expect(BOX_THINGS).toEqual(expect.arrayContaining(q.things)); }
      first.add(a.way);
    }
    expect(first.size).toBe(2);
  });
  it("grows, stays small for a child finding it hard, and never passes the lesson", () => {
    expect([1, 2, 3, 4].map((i) => growing([2, 3], i))).toEqual([2, 3, 3, 3]);
    expect(growing([2, 4], 3, -1)).toBe(2);
    expect(growing([2, 4], 1, 1)).toBe(4);
  });
});

it("lists every sentence Koda can say, in English and Khmer", () => {
  for (const lang of ["en", "km"]) {
    const lines = skill.voiceLines!(lang);
    expect(new Set(lines.map((l) => l.text)).size).toBe(lines.length);
    for (const { text } of lines) {
      expect(text).not.toMatch(/skills\.|undefined|\{\w+\}/);
      if (lang === "km") expect(text).toMatch(/^[ក-៿​\s!]+$/);
      else expect(text.split(" ").length, text).toBeLessThanOrEqual(8);
    }
  }
});

const alone = { features: { koda_first: false }, settings: { praiseMs: 0 } };
const said = (h: ReturnType<typeof renderActivity>) => h.koda.calls.filter((c) => c.name === "speech.say").map((c) => String(c.args[0]));
const later = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const target = (h: ReturnType<typeof renderActivity>) => said(h).at(-1)!.match(/(?:same|the) (\w+)(?:\.| in| out)/)![1];

describe("playing", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("Koda does one first, then hands over; none of it is scored", async () => {
    const h = renderActivity(skill.activities.same);
    expect(h.text()).toContain("Watch me.");
    await later(700);
    expect(h.screen.getByTestId("early-hand")).toBeTruthy();
    await later(4000);
    expect(said(h)).toContain("Your turn!");
    expect(h.text()).not.toContain("Watch me.");
    expect(said(h).at(-1)).toMatch(/^Find the same \w+\.$/);
    expect(h.koda.count("learning.answered")).toBe(0);
  });

  it("a tap skips Koda's turn", async () => {
    const h = renderActivity(skill.activities.place);
    fireEvent.click(h.screen.getByRole("button", { name: "Watch me." }));
    await later(10);
    expect(said(h).at(-1)).toMatch(/box\.$/);
    await later(6000);
    expect(said(h)).not.toContain("Your turn!");
  });

  it("a wrong tap shows no card: Koda says it again and shows the right one", async () => {
    const h = renderActivity(skill.activities.same, alone);
    await later(0);
    const right = target(h);
    const wrong = h.buttons().find((b) => ["ball", "cup", "car", "hat", "book", "apple", "mango", "dog", "cat", "fish", "bird", "flower"].includes(b) && b !== right)!;
    fireEvent.click(h.screen.getByRole("button", { name: wrong }));
    expect(h.screen.queryByRole("button", { name: /try again/i })).toBeNull();
    await later(750);
    expect(h.screen.getByTestId("early-hand")).toBeTruthy();
    expect(said(h).at(-1)).toBe(`Find the same ${right}.`);
    fireEvent.click(h.screen.getByRole("button", { name: right }));
    expect(said(h)).toContain("Yes! The same!");
    await later(800);
    expect(h.koda.calls.filter((c) => c.name === "learning.answered").map((c) => (c.args[0] as { correct: boolean }).correct)).toEqual([false, true]);
  });

  it("says it again when nothing happens, then shows the move", async () => {
    const h = renderActivity(skill.activities.same, { ...alone, settings: { praiseMs: 0, coachIdleSeconds: 8 } });
    await later(0);
    const before = said(h).length;
    await later(8100);
    expect(said(h).length).toBe(before + 1);
    expect(h.screen.queryByTestId("early-hand")).toBeNull();
    await later(8100);
    expect(h.screen.getByTestId("early-hand")).toBeTruthy();
  });

  it("finishes a whole round of tapping things in and out", async () => {
    const h = renderActivity(skill.activities.place, alone);
    for (let n = 1; n <= 3; n += 1) {
      await later(10);
      const line = said(h).at(-1)!;
      fireEvent.click(h.screen.getByRole("button", { name: target(h) }));
      fireEvent.click(h.screen.getByRole("button", { name: line.startsWith("Put") ? "In the box" : "Out of the box" }));
      await later(800);
    }
    expect(h.results).toEqual([expect.objectContaining({ stars: 3 })]);
    // With Koda's own turn or without, the child gets one of each before anything repeats.
    const asked = said(h).filter((line) => line.endsWith("the box.") || line.endsWith("of the box."));
    expect(new Set(asked.slice(0, 2).map((line) => line.startsWith("Put"))).size).toBe(2);
  });

  it("finishes a whole round of sorting, shape by shape", async () => {
    const h = renderActivity(skill.activities.sort, alone);
    for (let n = 1; n <= 3; n += 1) for (let p = 0; p <= n; p += 1) {
      await later(10);
      const shape = h.buttons().find((b) => b === "Circle" || b === "Square")!;
      fireEvent.click(h.screen.getByRole("button", { name: `${shape} box` }));
      await later(800);
    }
    expect(h.results).toEqual([expect.objectContaining({ stars: 3 })]);
  });

  it("helps with the shape that was wrong, then lets the child do the next one", async () => {
    const h = renderActivity(skill.activities.sort, alone);
    await later(10);
    const shape = h.buttons().find((b) => b === "Circle" || b === "Square")!;
    fireEvent.click(h.screen.getByRole("button", { name: `${shape === "Circle" ? "Square" : "Circle"} box` }));
    await later(750);
    expect(h.screen.getByTestId("early-hand")).toBeTruthy();
    fireEvent.click(h.screen.getByRole("button", { name: `${shape} box` }));
    await later(50);
    expect(h.screen.queryByTestId("early-hand")).toBeNull();
  });

  it("asks aloud but never helps in practice", async () => {
    const h = renderActivity(skill.activities.same, { params: { practice: true } });
    await later(10);
    expect(said(h)).toHaveLength(1);
    await later(40000);
    expect(said(h)).toHaveLength(1);
    expect(h.screen.queryByTestId("early-hand")).toBeNull();
  });
});

it("a drop close to a place counts, one far away does not", () => {
  document.body.innerHTML = '<div data-drop="in"></div>';
  (document.body.firstElementChild as HTMLElement).getBoundingClientRect = () => ({ left: 100, right: 200, top: 100, bottom: 200 }) as DOMRect;
  expect(placeAt(document, 150, 150)).toBe("in");
  expect(placeAt(document, 220, 220)).toBe("in");
  expect(placeAt(document, 300, 300)).toBeNull();
});

it("a picture glides from where it was let go, but never from an old spot", () => {
  let now = 0;
  const flights = createFlights(() => now);
  flights.note("ball", 10, 20);
  expect(flights.take("ball")).toEqual({ x: 10, y: 20 });
  expect(flights.take("ball")).toBeNull();
  flights.note("ball", 10, 20);
  now = 1000;
  expect(flights.take("ball")).toBeNull();
});

it("has a picture for every thing it can name", () => {
  const drawn = Object.keys(import.meta.glob("./pictures/*.webp")).map((path) => path.split("/").pop()!.replace(/^prek-|\.webp$/g, ""));
  expect(drawn).toEqual(expect.arrayContaining([...THINGS.map((t) => t.id), "box-back", "box-front"]));
});
