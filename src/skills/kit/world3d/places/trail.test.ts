import { describe, expect, it } from "vitest";
import { TRAIL, clears, trailCourse } from "./trailCourse";

const seeded = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

describe("trailCourse", () => {
  it("spaces obstacles so every one can be jumped, inside the trail", () => {
    for (let seed = 1; seed < 100; seed++) {
      const course = trailCourse(seeded(seed));
      expect(course.length).toBeGreaterThanOrEqual(4);
      for (let i = 0; i < course.length; i++) {
        expect(course[i].z).toBeLessThan(TRAIL.start - 5);
        expect(course[i].z).toBeGreaterThan(TRAIL.end + 4);
        if (i) expect(course[i - 1].z - course[i].z).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("clears", () => {
  it("a jump clears a log only when high enough, a puddle with any hop", () => {
    expect(clears("log", 0.1)).toBe(false);
    expect(clears("log", 0.5)).toBe(true);
    expect(clears("puddle", 0)).toBe(false);
    expect(clears("puddle", 0.12)).toBe(true);
  });
});
