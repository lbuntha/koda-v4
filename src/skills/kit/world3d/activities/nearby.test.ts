import { describe, expect, it, vi } from "vitest";
import { createNearby } from "./nearby";

describe("nearby", () => {
  it("tells once when Koda stands by a spot, and once when Koda leaves", () => {
    const seen = vi.fn();
    const near = createNearby(() => [{ id: "door", at: { x: 0, z: 0 } }, { id: "gate", at: { x: 10, z: 0 } }], 2, seen);
    near.check({ x: 1, z: 0 }, false);
    expect(seen).not.toHaveBeenCalled();
    near.check({ x: 1, z: 0 }, true);
    near.check({ x: 1.1, z: 0 }, true);
    expect(seen.mock.calls).toEqual([["door"]]);
    near.check({ x: 9, z: 0 }, true);
    near.check({ x: 5, z: 0 }, true);
    expect(seen.mock.calls).toEqual([["door"], ["gate"], [null]]);
  });
});
