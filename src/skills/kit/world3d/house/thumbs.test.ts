import { describe, expect, it } from "vitest";
import { frameFor } from "./thumbs";

describe("framing a thing for its picture", () => {
  it("stands in front, to the right and above, further back for a bigger thing", () => {
    const small = frameFor({ x: 0, y: 0.5, z: 0 }, 0.5);
    const big = frameFor({ x: 0, y: 0.5, z: 0 }, 1);
    expect(small.z).toBeGreaterThan(0);
    expect(small.x).toBeGreaterThan(0);
    expect(small.y).toBeGreaterThan(0.5);
    expect(Math.hypot(big.x, big.y - 0.5, big.z)).toBeCloseTo(2 * Math.hypot(small.x, small.y - 0.5, small.z), 5);
  });
});
