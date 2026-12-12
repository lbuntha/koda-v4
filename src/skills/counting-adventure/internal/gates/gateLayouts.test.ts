import { describe, expect, it } from "vitest";
import { bridgesPuzzle, lanternsLayout, stonesLayout } from "./gateLayouts";

const seeded = (seed: number) => {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
};

describe("gate layouts", () => {
  it("stones make one row across the stream, near to far", () => {
    const stones = stonesLayout(4);
    expect(stones).toHaveLength(4);
    for (let i = 1; i < 4; i++) expect(stones[i].z).toBeLessThan(stones[i - 1].z);
  });

  it("lanterns are scattered, never touching", () => {
    for (let seed = 1; seed < 80; seed++) {
      const ls = lanternsLayout(7, seeded(seed));
      for (let i = 0; i < ls.length; i++)
        for (let j = i + 1; j < ls.length; j++) expect(Math.hypot(ls[i].x - ls[j].x, ls[i].z - ls[j].z)).toBeGreaterThanOrEqual(1);
    }
  });

  it("two bridges never have the same number of planks, both 2–6", () => {
    for (let seed = 1; seed < 80; seed++) {
      const { left, right } = bridgesPuzzle(seeded(seed));
      expect(left).not.toBe(right);
      for (const n of [left, right]) expect(n >= 2 && n <= 6).toBe(true);
    }
  });
});
