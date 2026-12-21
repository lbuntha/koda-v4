import { describe, expect, it } from "vitest";
import { gardenQuestions, seededRandom } from "./gardenPractice";
import { OBJECT_RULES } from "./publicObjects";

describe("garden practice (SC4-03)", () => {
  it("asks count, then add, then rows, each with the answer among three different choices", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const qs = gardenQuestions(seededRandom(seed));
      expect(qs.map((q) => q.kind)).toEqual(["count", "add", "rows"]);
      for (const q of qs) {
        expect(q.choices).toHaveLength(3);
        expect(new Set(q.choices).size).toBe(3);
        expect(q.choices).toContain(q.answer);
        expect(Math.min(...q.choices)).toBeGreaterThan(0);
      }
      const [count, add, rows] = qs;
      expect(count.kind === "count" && count.answer).toBe(count.kind === "count" && count.beds[0]);
      if (add.kind === "add") expect(add.answer).toBe(add.beds[0] + add.beds[1]);
      if (rows.kind === "rows") expect(rows.answer).toBe(rows.rows * rows.perRow);
    }
  });

  it("is practice only", () => {
    expect(OBJECT_RULES.garden).toEqual({ action: "practice", credit: "none" });
  });
});
