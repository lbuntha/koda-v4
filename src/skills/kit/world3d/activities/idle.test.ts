import { describe, expect, it } from "vitest";
import { createIdle } from "./idle";

const quietFor = (idle: { update(dt: number, still: boolean): boolean }, seconds: number, still = true) => {
  let fired = 0;
  for (let t = 0; t < seconds; t += 0.1) if (idle.update(0.1, still)) fired += 1;
  return fired;
};

describe("idle timer", () => {
  it("speaks up after a random 5–10 seconds of standing still, once, then waits again", () => {
    const idle = createIdle({ random: () => 0.5 }); // 7.5 s
    expect(quietFor(idle, 7.3)).toBe(0);
    expect(quietFor(idle, 0.4)).toBe(1);
    expect(quietFor(idle, 7.0)).toBe(0); // a new wait
  });

  it("starts over whenever Koda moves", () => {
    const idle = createIdle({ random: () => 0 }); // 5 s
    quietFor(idle, 4.5);
    quietFor(idle, 0.2, false);
    expect(quietFor(idle, 4.5)).toBe(0);
    expect(quietFor(idle, 0.7)).toBe(1);
  });

  it("waits between 5 and 10 seconds by default", () => {
    for (const r of [0, 0.5, 0.99]) {
      const idle = createIdle({ random: () => r });
      let t = 0;
      while (!idle.update(0.05, true)) t += 0.05;
      expect(t).toBeGreaterThanOrEqual(4.9);
      expect(t).toBeLessThanOrEqual(10);
    }
  });
});
