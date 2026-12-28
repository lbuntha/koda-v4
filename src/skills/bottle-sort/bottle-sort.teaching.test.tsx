import { act, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderActivity } from "../kit/testing";
import { skill } from ".";
import { buildQuestion, suggestedPour } from "./activities/BottleSort";
import { buildQuestion as buildPrediction } from "./activities/PredictThePour";
import { goalFor } from "./internal/goal";
import { isSolvedRack, pour } from "./internal/pour";
import { POOL, rackFor, stepsFor } from "./internal/racks";
import { RACK_SPECS } from "./internal/specs";
import type { Rack } from "./internal/types";
import { minimumPours, nextPlan, type Plan } from "./internal/solve";
import { bottleVoiceLines } from "./internal/voiceLines";

const { sort, predict } = skill.activities;
const sorting = RACK_SPECS.filter((s) => s.steps);

describe("Koda's hint", () => {
  it("finishes the puzzle when it is followed, in every lesson", () => {
    for (const spec of sorting) {
      const q = buildQuestion({ spec: spec.id, seed: "hint" }, 1);
      let plan: Plan = nextPlan(null, q.rack, q.goal);
      for (let n = 0; n < 20 && !isSolvedRack(plan.rack, q.goal); n += 1) {
        const move = suggestedPour(plan, q.goal)!;
        plan = nextPlan(plan, pour(plan.rack, move.from, move.to, q.goal), q.goal);
      }
      expect(isSolvedRack(plan.rack, q.goal), spec.id).toBe(true);
    }
  });
});

describe("how hard it is", () => {
  it("deals inside the lesson's own range, and climbs through the course", () => {
    for (const spec of sorting) {
      const steps = stepsFor(spec, 1)!;
      const { moves } = minimumPours(rackFor(spec, "range", 1, steps).rack, goalFor(spec));
      expect(moves, spec.id).toBeGreaterThanOrEqual(steps[0]);
      expect(moves, spec.id).toBeLessThanOrEqual(steps[1]);
    }
    const hardest = (id: string) => RACK_SPECS.find((s) => s.id === id)!.steps![1];
    const line = ["one-pour", "two-pours", "sort-three-colours", "will-it-fit", "four-colours", "one-space-left", "make-the-rainbow"].map(hardest);
    expect(line).toEqual([...line].sort((a, b) => a - b));
  });

  it("starts gently, goes harder for good answers or an older child, and is the same for all in a race", () => {
    const spec = RACK_SPECS.find((s) => s.id === "one-space-left")!;
    expect(stepsFor(spec, 1)).toEqual([6, 7]);
    expect(stepsFor(spec, 3)).toEqual([6, 8]);
    expect(stepsFor(spec, 3, { pace: 1 })).toEqual([7, 8]);
    expect(stepsFor(spec, 1, { older: true })).toEqual([7, 8]);
    expect(stepsFor(spec, 3, { pace: 1, older: true, locked: true })).toEqual([6, 8]);
  });

  it("never puts two greens on one shelf", () => {
    const greens = [2, 3, 4];
    for (const spec of RACK_SPECS) for (const seed of ["a", "b", "c"]) {
      const { hues } = rackFor(spec, seed, 1);
      expect(new Set(hues).size).toBe(hues.length);
      expect(hues.filter((h) => greens.includes(h)).length, spec.id).toBeLessThanOrEqual(1);
      expect(hues.every((h) => POOL[h])).toBe(true);
    }
  });

  it("is a new puzzle every time the lesson is opened", () => {
    const looks = Array.from({ length: 4 }, () => {
      const h = renderActivity(sort, { params: { spec: "four-colours", questionsPerRound: 1 } });
      const look = [...document.querySelectorAll("[data-bottle]")].map((b) => b.getAttribute("aria-label")).join();
      h.unmount();
      return look;
    });
    expect(new Set(looks).size).toBeGreaterThan(1);
  });
});

describe("doing it together", () => {
  it("lights the way after a second miss and leaves the end to the child", () => {
    vi.useFakeTimers();
    try {
      const params = { spec: "the-shortest-way", questionsPerRound: 1, seed: "together" };
      const q = buildQuestion(params, 1);
      const h = renderActivity(sort, { params });
      const tap = (i: number) => act(() => { fireEvent.click(document.querySelector(`[data-bottle="${i}"]`)!); });
      // Waste every pour, twice: liquid back and forth, never a finished shelf.
      const waste = () => {
        let rack: Rack = q.rack;
        for (let n = 0; n < q.budget!; n += 1) {
          const options = rack.flatMap((_, from) => rack.map((__, to) => ({ from, to })))
            .filter((m) => pour(rack, m.from, m.to, q.goal) !== rack)
            .map((m) => ({ m, after: pour(rack, m.from, m.to, q.goal) }))
            .sort((a, b) => (minimumPours(b.after, q.goal).moves ?? 0) - (minimumPours(a.after, q.goal).moves ?? 0));
          tap(options[0].m.from); tap(options[0].m.to);
          rack = options[0].after;
        }
        act(() => { vi.advanceTimersByTime(1500); });
      };
      waste();
      act(() => { fireEvent.click(h.screen.getByRole("button", { name: /try again/i })); vi.advanceTimersByTime(600); });
      waste();
      act(() => { fireEvent.click(h.screen.getByRole("button", { name: /do it with koda/i })); vi.advanceTimersByTime(600); });
      const taps = nextPlan(null, q.rack, q.goal).path!.flatMap((p) => [p.from, p.to]).slice(0, 6);
      for (const [n, i] of taps.entries()) {
        const glowing = document.querySelector(".ring-violet-600")!;
        expect(glowing.getAttribute("data-bottle"), `tap ${n + 1}`).toBe(String(i));
        // Any other bottle does nothing.
        const before = document.querySelector("[data-picked=true]");
        tap((i + 1) % q.rack.length);
        expect(document.querySelector("[data-picked=true]")).toBe(before);
        tap(i);
      }
      expect(h.text()).toContain("Now you finish it");
      expect(h.koda.only("learning.answered").every((c) => !(c.args[0] as { correct: boolean }).correct)).toBe(true);
      h.unmount();
    } finally { vi.useRealTimers(); }
  });

  it("prediction: looks at each pour, and never at the answer", () => {
    vi.useFakeTimers();
    try {
      const params = { spec: "guess-the-result", questionsPerRound: 1, seed: "look" };
      const q = buildPrediction(params, 1);
      const h = renderActivity(predict, { params });
      const wrong = q.choices.findIndex((_, i) => i !== q.answer);
      const miss = () => act(() => { fireEvent.click(document.querySelector(`[data-choice="${wrong}"]`)!); vi.advanceTimersByTime(600); });
      miss();
      act(() => { fireEvent.click(h.screen.getByRole("button", { name: /try again/i })); vi.advanceTimersByTime(600); });
      miss();
      act(() => { fireEvent.click(h.screen.getByRole("button", { name: /do it with koda/i })); vi.advanceTimersByTime(600); });
      for (const i of [q.moves[0].from, q.moves[0].to]) act(() => { fireEvent.click(document.querySelector(`[data-look="${i}"]`)!); });
      expect(h.text()).toContain("Now pick the picture");
      expect(document.querySelectorAll("[data-choice].ring-violet-600")).toHaveLength(0);
      h.unmount();
    } finally { vi.useRealTimers(); }
  });
});

describe("sound and voice", () => {
  it("a pour sounds longer for more layers, and fuller for a fuller bottle", () => {
    const params = { spec: "sort-three-colours", questionsPerRound: 1, seed: "sound" };
    const q = buildQuestion(params, 1);
    const { from, to } = nextPlan(null, q.rack, q.goal).path![0];
    const h = renderActivity(sort, { params });
    fireEvent.click(document.querySelector(`[data-bottle="${from}"]`)!);
    fireEvent.click(document.querySelector(`[data-bottle="${to}"]`)!);
    const shape = h.koda.only("sound.play").find((c) => c.args[0] === "pour")!.args[1] as { seconds: number; from: number; to: number };
    const moved = pour(q.rack, from, to, q.goal)[to].seg.length - q.rack[to].seg.length;
    expect(shape.seconds).toBeCloseTo(0.3 + moved * 0.15);
    expect(shape.to).toBeGreaterThan(shape.from);
    h.unmount();
  });

  it("lists every fixed line in both languages", () => {
    const lines = bottleVoiceLines("km");
    expect(lines.length).toBeGreaterThan(50);
    lines.forEach((l) => { expect(l.text).toMatch(/[\u1780-\u17ff]/); expect(l.text + l.base).not.toMatch(/[{}]|skills\./); });
  });
});
