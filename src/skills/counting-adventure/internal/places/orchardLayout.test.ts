import { describe, expect, it } from "vitest";
import { answerChoices, MIN_GAP, orchardLayout, TABLE } from "./orchardLayout";

function seeded(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

describe("orchardLayout", () => {
  it("hangs every mango on a tree, all trees used, with room for a small finger", () => {
    for (const [trees, from, to] of [[1, 5, 6], [2, 5, 8], [3, 6, 8]] as const) {
      for (let count = from; count <= to; count++) {
        for (let seed = 1; seed <= 150; seed++) {
          const { mangoes, trees: specs, row } = orchardLayout(count, trees, 2, seeded(seed));
          expect(mangoes).toHaveLength(count);
          expect(new Set(mangoes.map((m) => m.tree)).size).toBe(trees);
          expect(mangoes.filter((m) => m.hidden)).toHaveLength(2);
          for (const m of mangoes) {
            const t = specs[m.tree];
            expect(Math.hypot((m.at.x - t.x) / t.radius, (m.at.y - t.crownY) / t.radius)).toBeLessThan(0.85);
          }
          for (let i = 0; i < count; i++)
            for (let j = i + 1; j < count; j++)
              expect(Math.hypot(mangoes[i].at.x - mangoes[j].at.x, mangoes[i].at.y - mangoes[j].at.y), `${trees} trees, ${count}, seed ${seed}`).toBeGreaterThanOrEqual(MIN_GAP);
          expect(row).toHaveLength(count);
          expect(row.every((p) => Math.abs(p.x) < TABLE.width / 2 - 0.2)).toBe(true);
        }
      }
    }
  });

  it("refuses more than the trees hold", () => {
    expect(() => orchardLayout(7, 1)).toThrow(RangeError);
  });

  it("offers three numbers with the right one in any place", () => {
    const places = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      const random = seeded(seed * 7919);
      const choices = answerChoices(6, random);
      expect(choices).toHaveLength(3);
      expect(choices).toContain(6);
      places.add(choices.indexOf(6));
    }
    expect(places.size).toBe(3);
  });
});
