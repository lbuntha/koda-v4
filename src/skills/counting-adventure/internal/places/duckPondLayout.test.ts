import { describe, expect, it } from "vitest";
import { duckPondLayout, POND } from "./duckPondLayout";

function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

describe("duckPondLayout", () => {
  it("keeps every duck in the water, apart, with a bank slot each", () => {
    for (let count = 3; count <= 6; count++) {
      for (let seed = 1; seed <= 200; seed++) {
        const { swim, bank } = duckPondLayout(count, seeded(seed));
        expect(swim).toHaveLength(count);
        for (const p of swim) {
          expect(p.x).toBeGreaterThanOrEqual(POND.minX);
          expect(p.x).toBeLessThanOrEqual(POND.maxX);
          expect(p.z).toBeGreaterThanOrEqual(POND.minZ);
          expect(p.z).toBeLessThanOrEqual(POND.maxZ);
        }
        for (let i = 0; i < count; i++)
          for (let j = i + 1; j < count; j++)
            expect(Math.hypot(swim[i].x - swim[j].x, swim[i].z - swim[j].z)).toBeGreaterThanOrEqual(0.9);
        expect(bank).toHaveLength(count);
        expect(bank.every((b) => b.z === -2.1)).toBe(true);
        for (let i = 1; i < count; i++) expect(bank[i].x).toBeGreaterThan(bank[i - 1].x);
      }
    }
  });

  it("handles no ducks and refuses more than the pond holds", () => {
    expect(duckPondLayout(0)).toEqual({ swim: [], bank: [] });
    expect(duckPondLayout(12).swim).toHaveLength(12);
    expect(() => duckPondLayout(13)).toThrow(RangeError);
  });
});
