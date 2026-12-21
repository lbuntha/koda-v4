import { describe, expect, it } from "vitest";
import { OBJECT_RULES, benchSeat, objectPickId, pickedObject, type PublicObject } from "./publicObjects";

describe("public objects (SC4-00)", () => {
  it("never pays coins, XP or plan progress: rest and play are free, a sign is a private mark", () => {
    for (const rule of Object.values(OBJECT_RULES)) expect(["none", "discovered"]).toContain(rule.credit);
    expect(OBJECT_RULES.bench).toEqual({ action: "rest", credit: "none" });
    expect(OBJECT_RULES.playground.credit).toBe("none");
    expect(OBJECT_RULES.sign.credit).toBe("discovered");
  });

  it("tells an object's tap from a place's", () => {
    const bench: PublicObject = { id: "bench-3", kind: "bench", at: { x: 1, z: 2 } };
    expect(objectPickId(bench)).toBe("object:bench-3");
    expect(pickedObject("object:bench-3", [bench])).toBe(bench);
    expect(pickedObject("place:school", [bench])).toBeUndefined();
    expect(pickedObject("object:bench-9", [bench])).toBeUndefined();
  });

  it("seats Koda facing away from the backrest, after a clear spot in front", () => {
    const seat = benchSeat(4, 10, { height: 0.54, back: 0.26 });
    expect(seat.at).toEqual({ x: 4, y: 0.54, z: 10 });
    expect(seat.facing).toBeCloseTo(Math.PI);
    expect(seat.approach!.z).toBeLessThan(10);
    expect(benchSeat(0, 0, { back: -0.26 }).facing).toBe(0);
  });
});
