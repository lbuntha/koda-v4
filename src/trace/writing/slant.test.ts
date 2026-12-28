import { describe, expect, it } from "vitest";
import { roundShare } from "../../lib/coins";
import { GOLDEN_ITEMS } from "../fixtures/items";
import { strokePolyline } from "../geometry/bezier";
import type { CollectionBundle } from "../data/api";
import type { TraceItem } from "../geometry/types";
import { TRACE_SKILL_ID, TRACE_STYLE_ACTIVITY } from "../learning";
import { defaultPlan } from "../progress/ladder";
import { scoreAttempt } from "../score/score";
import { slantedSet } from "./slant";

const letters = GOLDEN_ITEMS.filter((i) => i.script === "khmer" && i.kind === "letter" && !i.carrier);
const set = (items: TraceItem[]): CollectionBundle => ({ id: "km", rev: 1, title: "ព្យញ្ជនៈ", description: "", language: "km", publishedAt: "", items: items.map((item) => ({ item, plan: defaultPlan(item) })) });
const ink = (item: TraceItem) => item.strokes.map((s) => strokePolyline(s).map((p, i) => ({ x: p.x + 7 * Math.sin(i / 5), y: p.y + 7 * Math.cos(i / 6) })));

describe("the leaning style", () => {
  it("takes leaning writing at every step, and not upright writing", () => {
    expect(letters.length).toBeGreaterThan(0);
    const leaning = slantedSet(set(letters))!;
    leaning.items.forEach(({ item, plan }, i) => {
      for (const { id: step } of plan.steps.slice(1)) expect(scoreAttempt(item, ink(item), { step }).accepted, `${item.title} ${step}`).toBe(true);
      const up = scoreAttempt(item, ink(letters[i]), { step: "memory" });
      expect(up.accepted, item.title).toBe(false);
    });
  });

  it("keeps the stroke order and its own progress, and leaves the upright set alone", () => {
    const base = set(letters);
    const before = JSON.stringify(base);
    const leaning = slantedSet(base)!;
    expect(slantedSet(base)).toBe(leaning);
    expect(leaning.items[0].item.id).not.toBe(base.items[0].item.id);
    expect(leaning.items[0].item.strokes.map((s) => s.order)).toEqual(base.items[0].item.strokes.map((s) => s.order));
    expect(JSON.stringify(base)).toBe(before);
  });

  it("is only for whole Khmer letters, and pays as a quick round", () => {
    expect(slantedSet(set([{ ...letters[0], script: "latin" }]))).toBeNull();
    expect(slantedSet(set([{ ...letters[0], carrier: { text: "ក", box: { x: 0, y: 0, w: 1, h: 1 } } }]))).toBeNull();
    expect(roundShare(TRACE_SKILL_ID, TRACE_STYLE_ACTIVITY)).toBe(0.5);
  });
});
