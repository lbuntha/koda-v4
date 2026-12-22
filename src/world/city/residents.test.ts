import { describe, expect, it, vi } from "vitest";
import { visitablePlaces } from "./places";
import { residentSchedules, visitLoop } from "./residents";

const open = visitablePlaces().map(place => place.id);

describe("SC6-00 local resident schedules", () => {
  it("reproduces appearances and visits without a network, clock or global randomness", () => {
    const expected = residentSchedules(99, 14, open);
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const random = vi.spyOn(Math, "random");
    const now = vi.spyOn(Date, "now");
    try {
      const actual = residentSchedules(99, 14, open);
      expect(fetch).not.toHaveBeenCalled();
      expect(random).not.toHaveBeenCalled();
      expect(now).not.toHaveBeenCalled();
      expect(actual).toEqual(expected);
    } finally {
      now.mockRestore();
      random.mockRestore();
      vi.unstubAllGlobals();
    }
    const other = residentSchedules(100, 14, open);
    expect(other[0].tone).not.toEqual(expected[0].tone);
    expect(other[0].day).not.toEqual(expected[0].day);
  });

  it("keeps the same individuals when a phone draws fewer residents", () => {
    expect(residentSchedules(42, 0, open)).toEqual([]);
    expect(residentSchedules(42, 4, open)).toEqual(residentSchedules(42, 14, open).slice(0, 4));
  });

  it.each([0, -1, 99, 2147483647])("generates valid anonymous visits for seed %i", seed => {
    const people = residentSchedules(seed, 14, open);
    expect(new Set(people.map(p => p.id)).size).toBe(14);
    for (const resident of people) {
      expect(Object.keys(resident).sort()).toEqual(["day", "id", "tone"]);
      expect(resident.tone).toMatch(/^#[0-9a-f]{6}$/);
      expect(resident.day.length).toBeGreaterThanOrEqual(3);
      expect(resident.day.length).toBeLessThanOrEqual(5);
      expect(new Set(resident.day.map(v => v.place)).size).toBe(resident.day.length);
      for (const visit of resident.day) {
        expect(open).toContain(visit.place);
        expect(visit.waitSeconds).toBeGreaterThanOrEqual(4);
        expect(visit.waitSeconds).toBeLessThan(12);
      }
    }
  });

  it("cycles independently without mutating a small map's stops", () => {
    const doors = ["school", "library", "school"] as const;
    const [{ day }] = residentSchedules(7, 1, doors);
    expect(day).toHaveLength(2);
    const a = visitLoop(day), b = visitLoop(day);
    expect([a(), a(), a()]).toEqual([day[0], day[1], day[0]]);
    expect(b()).toEqual(day[0]);
    expect(doors).toEqual(["school", "library", "school"]);
    expect(visitLoop(residentSchedules(7, 1, [])[0].day)()).toBeUndefined();
  });
});

describe("open stops (SC10-08)", () => {
  it("skips closed places, keeps open ones, and gives up when every stop is closed", async () => {
    const { openStop, visitLoop } = await import("./residents");
    const day = [{ place: "shop", waitSeconds: 4 }, { place: "library", waitSeconds: 5 }, { place: "funpark", waitSeconds: 6 }] as const;
    const funClosed = (p: string) => p !== "shop" && p !== "funpark";
    const next = openStop(visitLoop(day), funClosed, day.length);
    expect([next(), next(), next()].map((s) => s?.place)).toEqual(["library", "library", "library"]);
    const allClosed = openStop(visitLoop(day), () => false, day.length);
    expect(allClosed()).toBeUndefined();
    const always = openStop(visitLoop(day), undefined, day.length);
    expect([always(), always()].map((s) => s?.place)).toEqual(["shop", "library"]);
  });
});
