import { describe, expect, it } from "vitest";
import { rowSlots } from "./row";

const origin = { x: 0, y: 0, z: 0 };

describe("rowSlots", () => {
  it("centres a short row on the given point, left to right", () => {
    const slots = rowSlots(5, { center: origin, spacing: 1 });
    expect(slots.map((s) => s.x)).toEqual([-2, -1, 0, 1, 2]);
    expect(slots.every((s) => s.z === 0 && s.y === 0)).toBe(true);
  });

  it("wraps after maxPerRow, the next row behind and left-aligned", () => {
    const slots = rowSlots(12, { center: origin, spacing: 1, maxPerRow: 10 });
    expect(slots.slice(0, 10).every((s) => s.z === 0)).toBe(true);
    expect(slots.slice(10).map((s) => s.z)).toEqual([-1, -1]);
    expect(slots[10].x).toBe(slots[0].x);
  });

  it("handles none and refuses a negative count", () => {
    expect(rowSlots(0, { center: origin, spacing: 1 })).toEqual([]);
    expect(() => rowSlots(-1, { center: origin, spacing: 1 })).toThrow(RangeError);
  });
});
