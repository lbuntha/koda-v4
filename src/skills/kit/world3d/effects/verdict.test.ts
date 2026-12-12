import { describe, expect, it } from "vitest";
import { boardFit, burstConfetti, stepConfetti } from "./verdictMath";

describe("boardFit", () => {
  it("keeps the board inside the view on a tall phone and a wide screen, near the top", () => {
    for (const aspect of [0.46, 0.8, 1.33, 2]) {
      const fit = boardFit(40, aspect, 3);
      const visibleH = 2 * 3 * Math.tan((20 * Math.PI) / 180);
      const visibleW = visibleH * aspect;
      expect(fit.width).toBeLessThanOrEqual(visibleW * 0.92 + 1e-9);
      expect(fit.width).toBeLessThanOrEqual(1.75);
      expect(fit.height).toBeLessThanOrEqual(visibleH * 0.5);
      expect(fit.height).toBeCloseTo(fit.width / 2, 6);
      expect(fit.y + fit.height / 2).toBeLessThanOrEqual(visibleH / 2);
      expect(fit.y).toBeGreaterThan(0);
    }
  });
});

describe("boardFit with something to keep clear", () => {
  const visibleH = 2 * 3 * Math.tan((22 * Math.PI) / 180);
  const edges = (fit: { y: number; height: number }) => ({ top: (fit.y + fit.height / 2) / (visibleH / 2), bottom: (fit.y - fit.height / 2) / (visibleH / 2) });

  it("goes below a row that sits high in the view, above the button", () => {
    for (const aspect of [0.46, 0.8, 1.7]) {
      const e = edges(boardFit(44, aspect, 3, { top: 0.4, bottom: 0.1 }, 0.2));
      expect(e.top).toBeLessThanOrEqual(0.1);
      expect(e.bottom).toBeGreaterThanOrEqual(-1 + 0.4 - 1e-9);
    }
  });

  it("stays above a row that sits low in the view", () => {
    const e = edges(boardFit(44, 1.7, 3, { top: -0.1, bottom: -0.5 }, 0.2));
    expect(e.bottom).toBeGreaterThanOrEqual(-0.1);
    expect(e.top).toBeLessThanOrEqual(1);
  });

  it("falls back to the top when there is no room either side: the words must be readable", () => {
    const free = boardFit(44, 1.7, 3);
    expect(boardFit(44, 1.7, 3, { top: 0.95, bottom: -0.7 }, 0.2)).toEqual(free);
  });
});

describe("confetti", () => {
  const seeded = () => {
    let s = 7;
    return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  };

  it("bursts up and out, then gravity brings every piece down and it fades", () => {
    const bits = burstConfetti({ x: 0, y: 1, z: 0 }, 40, seeded());
    expect(bits).toHaveLength(40);
    expect(bits.every((b) => b.vy > 0)).toBe(true);
    const spread = new Set(bits.map((b) => Math.sign(b.vx)));
    expect(spread.size).toBe(2);
    let peak = 0;
    for (let i = 0; i < 30; i++) {
      stepConfetti(bits, 1 / 60);
      peak = Math.max(peak, ...bits.map((b) => b.y));
    }
    expect(peak).toBeGreaterThan(1.5);
    for (let i = 0; i < 200; i++) stepConfetti(bits, 1 / 60);
    for (const b of bits) {
      expect(b.y).toBeGreaterThanOrEqual(0);
      expect(b.opacity).toBe(0);
    }
  });
});
