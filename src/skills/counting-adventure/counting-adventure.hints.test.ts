import { describe, expect, it } from "vitest";
import { buildQuestion, countHints } from "./activities/DuckPondRound";

describe("Duck Pond hints", () => {
  it("rung two names the live count and no rung gives the answer", () => {
    for (let i = 1; i <= 40; i++) {
      const q = buildQuestion({ countRange: [3, 6] }, i);
      const rungs = countHints(q, 2, "Give each duck one number.");
      expect(rungs[1]).toContain("2");
      for (const rung of rungs) expect(rung).not.toContain(`${q.count} ducks`);
    }
  });

  it("practice has no rungs", () => {
    const q = buildQuestion({ countRange: [3, 6], practice: true }, 1);
    expect(countHints(q, 0)).toEqual([]);
  });

  it("every question expects the duck count, inside the lesson range", () => {
    for (let i = 1; i <= 60; i++) {
      const q = buildQuestion({ countRange: [3, 6] }, i);
      expect(q.expected).toBe(String(q.count));
      expect(q.layout.swim).toHaveLength(q.count);
      expect(q.count).toBeGreaterThanOrEqual(3);
      expect(q.count).toBeLessThanOrEqual(6);
    }
  });
});
