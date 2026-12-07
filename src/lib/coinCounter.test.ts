import { describe, expect, it } from "vitest";
import { cleanCounter, mergeCoinCounters } from "./coinCounter";

describe("what a child owns, in the coin record", () => {
  it("keeps the larger count bought, joins the uses, and wears the newest choice", () => {
    const a = {
      earned: 300,
      spent: 100,
      items: { "streak-freeze": 1, "frame-emerald": 1 },
      used: { "freeze:2026-12-01": "2026-12-03" },
      equipped: { frame: { id: "frame-emerald", at: "2026-12-05T10:00:00.000Z" } },
    };
    const b = {
      earned: 300,
      spent: 150,
      items: { "streak-freeze": 2 },
      used: { "freeze:2026-12-04": "2026-12-06" },
      equipped: { frame: { id: "frame-rose", at: "2026-12-06T10:00:00.000Z" }, banner: { id: "banner-fishing", at: "2026-12-01T10:00:00.000Z" } },
    };
    const m = mergeCoinCounters(a, b);
    expect(m.items).toEqual({ "streak-freeze": 2, "frame-emerald": 1 });
    expect(Object.keys(m.used).sort()).toEqual(["freeze:2026-12-01", "freeze:2026-12-04"]);
    expect(m.equipped.frame.id).toBe("frame-rose");
    expect(m.equipped.banner.id).toBe("banner-fishing");
  });

  it("reads an old record with none of these as owning nothing", () => {
    const c = cleanCounter({ earned: 10, spent: 0 });
    expect(c.items).toEqual({});
    expect(c.used).toEqual({});
    expect(c.equipped).toEqual({});
  });

  it("drops counts and choices that make no sense", () => {
    const c = cleanCounter({ items: { a: -2, b: 1.6, c: "x" }, equipped: { frame: { id: 3 }, banner: { id: "b", at: "2026" } } } as never);
    expect(c.items).toEqual({ b: 2 });
    expect(c.equipped).toEqual({ banner: { id: "b", at: "2026" } });
  });
});
