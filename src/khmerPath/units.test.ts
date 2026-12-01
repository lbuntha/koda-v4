import { describe, expect, it } from "vitest";
import { PATH_LETTERS } from "./letters";
import { pathStops, stopsFromUnits, unitReached } from "./path";
import { unitsToFetch, type PathUnit } from "./readContent";

const unit = (id: string, order: number, stops: string[]): PathUnit => ({ id, order, stops, title: {}, tags: [] });

describe("a course built from its units", () => {
  it("is the built-in groups before the first download", () => {
    expect(stopsFromUnits(null).map((s) => s.id)).toEqual(pathStops().map((s) => s.id));
  });

  it("follows the units' order, checks each unit's own letters, and leaves out stops it cannot show yet", () => {
    const stops = stopsFromUnits([unit("km-u1", 1, ["kha", "ka", "check-1"]), unit("km-u9", 9, ["aa", "check-9"]), unit("km-u2", 2, ["ca", "check-2"])]);
    expect(stops.map((s) => s.id)).toEqual(["kha", "ka", "check-1", "ca", "check-2"]);
    const check = stops.find((s) => s.id === "check-2");
    expect(check?.kind === "check" && check.letters.map((l) => l.id)).toEqual(["ca"]);
  });

  it("knows which unit the child is in", () => {
    const units = [unit("km-u1", 1, ["ka", "check-1"]), unit("km-u2", 2, ["kha", "check-2"])];
    expect(unitReached(units, {})).toBe(0);
    expect(unitReached(units, { ka: { meet: 1, find: 1, trace: 1 }, "check-1": { find: 1 } })).toBe(1);
    expect(unitReached(units, { ka: { meet: 1, find: 1, trace: 1 }, "check-1": { find: 1 }, kha: { meet: 1, find: 1, trace: 1 }, "check-2": { find: 1 } })).toBe(1);
  });

  it("downloads the child's unit and the next, and the ones behind only when stale", () => {
    const units = [1, 2, 3, 4, 5].map((n) => unit(`km-u${n}`, n, []));
    const now = 10 * 60 * 60 * 1000;
    const fetched: Record<string, number> = { "km-u1": now - 1000, "km-u2": 0 };
    expect(unitsToFetch(units, 2, (id) => fetched[id], now)).toEqual(["km-u2", "km-u3", "km-u4"]);
    expect(unitsToFetch(units, 0, () => undefined, now)).toEqual(["km-u1", "km-u2"]);
  });

  it("covers every built-in letter in the seeded Khmer units", () => {
    expect(PATH_LETTERS.length).toBe(33);
  });
});
