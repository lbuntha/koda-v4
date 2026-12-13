import { describe, expect, it } from "vitest";
import { pairSlots } from "./pairs";

const at = { center: { x: 0, y: 0, z: 1 }, spacing: 0.8, gap: 1.6 };

describe("pairSlots", () => {
  it("stands every pair straight across from each other, so the leftovers show", () => {
    const { back, front, pairs, leftover } = pairSlots(6, 4, at);
    expect([back.length, front.length, pairs]).toEqual([6, 4, 4]);
    expect(leftover).toEqual({ line: "back", from: 4, count: 2 });
    for (let i = 0; i < pairs; i++) {
      expect(front[i].x).toBe(back[i].x);
      expect(front[i].z - back[i].z).toBeCloseTo(1.6);
    }
  });

  it("is centred on the longer line, whichever it is", () => {
    for (const [b, f] of [[6, 4], [3, 7]]) {
      const { back, front } = pairSlots(b, f, at);
      const longer = b > f ? back : front;
      expect(longer[0].x + longer[longer.length - 1].x).toBeCloseTo(0);
    }
    expect(pairSlots(3, 7, at).leftover).toEqual({ line: "front", from: 3, count: 4 });
  });

  it("has nothing left over when both are the same", () => {
    expect(pairSlots(5, 5, at).leftover).toBeNull();
  });

  it("refuses a count that is not a whole number", () => {
    expect(() => pairSlots(2.5, 3, at)).toThrow(RangeError);
  });
});
