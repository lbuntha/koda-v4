import { describe, expect, it } from "vitest";
import lessons from "../../lessons.json";
import type { SeesawStep } from "../../activities/setup";
import { compareGroups, MIN_GAP, planSame, seesawLayout } from "./seesawLayout";

function seeded(seed: number) {
  let s = seed * 7919;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

const steps = (lessons.lessons.find((l) => l.id === "comparing-two-groups")!.params.question as unknown as { compare: SeesawStep[] }).compare;

describe("Seesaw Park's questions", () => {
  it("'the same' is the answer once or twice a round, never first, and in different places", () => {
    const places = new Set<number>();
    const howMany = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      const plan = planSame(steps, seeded(seed));
      expect(plan).toHaveLength(5);
      expect(plan[0]).toBe(false);
      plan.forEach((same, i) => same && places.add(i));
      howMany.add(plan.filter(Boolean).length);
    }
    expect([...howMany].sort()).toEqual([1, 2]);
    expect(places.size).toBe(4);
  });

  it("keeps each group in the step's range and as far apart as it says, more on either side", () => {
    for (const step of steps) {
      const sides = new Set<number>();
      for (let seed = 1; seed <= 200; seed++) {
        const { left, right } = compareGroups(step, false, seeded(seed));
        for (const n of [left, right]) {
          expect(n).toBeGreaterThanOrEqual(step.size[0]);
          expect(n).toBeLessThanOrEqual(step.size[1]);
        }
        expect(Math.abs(left - right)).toBeGreaterThanOrEqual(step.apart[0]);
        expect(Math.abs(left - right)).toBeLessThanOrEqual(step.apart[1]);
        sides.add(Math.sign(left - right));
        const even = compareGroups(step, true, seeded(seed));
        expect(even.left).toBe(even.right);
      }
      expect(sides.size).toBe(2);
    }
  });

  it("the group that takes more space never has more", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const random = seeded(seed);
      const same = seed % 3 === 0;
      const { left, right, spread } = compareGroups(steps[2], same, random);
      expect(spread).toBeDefined();
      expect(spread === "left" ? left <= right : right <= left).toBe(true);
      const layout = seesawLayout(left, right, spread, random);
      const width = (spots: { x: number }[]) => Math.max(...spots.map((p) => p.x)) - Math.min(...spots.map((p) => p.x));
      const wide = spread === "left" ? layout.left : layout.right;
      const close = spread === "left" ? layout.right : layout.left;
      expect(width(wide)).toBeGreaterThan(width(close) * 1.4);
    }
  });

  it("stands every bunny on its own side with room for a small finger", () => {
    for (let n = 3; n <= 8; n++) {
      for (const spread of [undefined, "left", "right"] as const) {
        for (let seed = 1; seed <= 100; seed++) {
          const layout = seesawLayout(n, n, spread, seeded(seed));
          for (const [spots, sign] of [[layout.left, -1], [layout.right, 1]] as const) {
            expect(spots).toHaveLength(n);
            for (const p of spots) {
              expect(p.x * sign).toBeGreaterThan(0.65);
              expect(p.x * sign).toBeLessThan(p.z > 1.8 ? 3.5 : 3.8); // a phone shows less of the front
            }
            for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) expect(Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z)).toBeGreaterThanOrEqual(MIN_GAP);
          }
        }
      }
    }
  });
});
