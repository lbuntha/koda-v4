import { describe, expect, it } from "vitest";
import { airTime, arcHeight, hopPath, springStep, squash } from "./physics";

describe("arc", () => {
  it("starts and lands on the ground, peaks in the middle", () => {
    const flight = airTime(1.68);
    expect(arcHeight(0, 1.68)).toBe(0);
    expect(arcHeight(flight, 1.68)).toBeCloseTo(0, 9);
    expect(arcHeight(flight / 2, 1.68)).toBeGreaterThan(arcHeight(flight / 4, 1.68));
  });
});

describe("hopPath", () => {
  const a = { x: 0, y: 0, z: 0 };
  const b = { x: 2, y: 1, z: -2 };
  it("goes from a to b with a lifted middle", () => {
    expect(hopPath(a, b, 0, 0.5)).toEqual(a);
    expect(hopPath(a, b, 1, 0.5)).toEqual(b);
    expect(hopPath(a, b, 0.5, 0.5).y).toBeCloseTo(0.5 + 0.5);
  });
  it("clamps t", () => {
    expect(hopPath(a, b, -1, 0.5)).toEqual(a);
    expect(hopPath(a, b, 2, 0.5)).toEqual(b);
  });
});

describe("springStep", () => {
  it("settles on the target without wild overshoot", () => {
    let s = { x: 0, v: 0 };
    let peak = 0;
    for (let i = 0; i < 120; i++) {
      s = springStep(s, 1, 1 / 60);
      peak = Math.max(peak, s.x);
    }
    expect(Math.abs(s.x - 1)).toBeLessThan(0.01);
    expect(peak).toBeLessThanOrEqual(1.25);
  });
});

describe("squash", () => {
  it("squashes on landing, recovers, keeps its volume", () => {
    expect(squash(0).y).toBeCloseTo(0.84);
    expect(squash(0).xz).toBeCloseTo(1.091, 3);
    expect(squash(1)).toEqual({ xz: 1, y: 1 });
    expect(squash(3)).toEqual({ xz: 1, y: 1 });
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const { xz, y } = squash(t);
      expect(Math.abs(xz * xz * y - 1)).toBeLessThan(0.05);
    }
  });
});
