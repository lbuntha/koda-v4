import { describe, expect, it } from "vitest";
import { wrapLines } from "./speech";

describe("wrapLines", () => {
  const measure = (s: string) => s.length * 10;
  it("breaks at words so no line is wider than the bubble", () => {
    const lines = wrapLines(measure, "You already counted that duck. Find one with no number.", 200);
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) expect(measure(line)).toBeLessThanOrEqual(200);
    expect(lines.join(" ")).toBe("You already counted that duck. Find one with no number.");
  });
  it("keeps a single long word whole rather than losing it", () => {
    expect(wrapLines(measure, "Supercalifragilistic", 50)).toEqual(["Supercalifragilistic"]);
  });
});

import { bubbleBox } from "./speech";

describe("bubbleBox", () => {
  const visibleH = 2 * Math.tan((25 * Math.PI) / 180);
  it("is readable on a phone but never most of the view", () => {
    const phone = bubbleBox(50, 390 / 600, 2.5, { x: 0, y: 0 });
    const visibleW = visibleH * (390 / 600);
    expect(phone.share).toBeGreaterThan(0.85);
    expect(phone.share).toBeLessThanOrEqual(0.9 + 1e-9);
    expect(phone.w / visibleW).toBeCloseTo(phone.share);
    const wide = bubbleBox(50, 1.7, 2.5, { x: 0, y: 0 });
    expect(wide.w / visibleH).toBeLessThanOrEqual(0.85 + 1e-9);
    expect(wide.share).toBeLessThanOrEqual(0.62 + 1e-9);
  });
  it("stays wholly on screen when the head is near an edge or the top", () => {
    const b = bubbleBox(50, 1.7, 2.5, { x: 0.98, y: 0.95 });
    const visibleW = visibleH * 1.7;
    expect(b.x + b.w / 2).toBeLessThanOrEqual(visibleW / 2);
    expect(b.y + b.h).toBeLessThanOrEqual(visibleH / 2);
  });
});

describe("bubbleBox fit", () => {
  it("is narrow for a short word and keeps its height in proportion", () => {
    const full = bubbleBox(50, 1.7, 2.5, { x: 0, y: 0 });
    const one = bubbleBox(50, 1.7, 1.2, { x: 0, y: 0 }, 0.25);
    expect(one.w).toBeCloseTo(full.w * 0.25);
    expect(one.h).toBeCloseTo(one.w / 1.2);
    expect(one.share).toBeCloseTo(full.share);
  });

  it("hung below its spot, the whole bubble stays on screen under it", () => {
    for (const aspect of [0.6, 0.8, 1.6, 2]) {
      const box = bubbleBox(48, aspect, 3, { x: 0.2, y: -0.4 }, 1, true);
      const halfH = Math.tan((24 * Math.PI) / 180);
      expect(box.y).toBeLessThanOrEqual(halfH);
      expect(box.y - box.h).toBeGreaterThanOrEqual(-halfH);
    }
  });
});
