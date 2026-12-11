import { describe, expect, it } from "vitest";
import { countInRange } from "./counts";

describe("countInRange", () => {
  it("covers the lesson's range inclusively", () => {
    expect(countInRange([3, 6], [1, 2], () => 0)).toBe(3);
    expect(countInRange([3, 6], [1, 2], () => 0.9999)).toBe(6);
  });

  it("falls back when the lesson gives no range", () => {
    expect(countInRange(undefined, [5, 8], () => 0)).toBe(5);
  });

  it("draws every value in the range and nothing outside it", () => {
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(countInRange([3, 6], [1, 2]));
    expect([...seen].sort()).toEqual([3, 4, 5, 6]);
  });

  it("refuses an impossible range", () => {
    expect(() => countInRange([6, 3], [1, 2])).toThrow(RangeError);
    expect(() => countInRange([0, 3], [1, 2])).toThrow(RangeError);
  });
});
