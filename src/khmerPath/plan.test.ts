import { describe, expect, it } from "vitest";
import { PATH_LETTERS } from "./letters";
import { planPath, stopsFromUnits } from "./path";
import type { PathUnit } from "./readContent";

const [a, b, c, d, e, f] = PATH_LETTERS.map((l) => l.id);
const unit = (order: number, stops: string[], ages?: [number, number]): PathUnit => ({ id: `km-u${order}`, order, stops, title: {}, tags: [], ...(ages ? { ages } : {}) });
const done = { meet: 1, find: 1, trace: 1 };

const units = [unit(1, [a, b, "check-1"], [5, 7]), unit(2, [c, d, "check-2"], [7, 9]), unit(3, [e, f, "check-3"], [10, 12])];
const stops = stopsFromUnits(units);
const ids = (s: ReadonlySet<string>) => [...s].sort();

describe("a course opens in order with an age-based starting point", () => {
  it("opens one stop at a time from the start", () => {
    const plan = planPath(stops, units, {}, { age: 6 });
    expect(ids(plan.open)).toEqual([a]);
    expect(plan.next?.id).toBe(a);
  });

  it("opens the next stop once the one before is done, and a unit's check after its letters", () => {
    const one = planPath(stops, units, { [a]: done }, { age: 6 });
    expect(ids(one.open)).toEqual([a, b].sort());
    const both = planPath(stops, units, { [a]: done, [b]: done }, { age: 6 });
    expect(both.next?.id).toBe("check-1");
  });

  it("continues into a unit aimed at older learners as soon as they reach it", () => {
    const earlier = Object.fromEntries([a, b, c, d, "check-1", "check-2"].map((id) => [id, done]));
    const plan = planPath(stops, units, earlier, { age: 6 });
    expect(plan.next?.id).toBe(e);
    expect(plan.open.has(e)).toBe(true);
  });

  it("sends a learner back to a letter skipped earlier, keeping what they did open", () => {
    // Played c (unit 2) before b was finished.
    const plan = planPath(stops, units, { [a]: done, [c]: done }, { age: 6 });
    expect(plan.next?.id).toBe(b);
    expect(plan.open.has(c)).toBe(true);
    expect(plan.open.has(d)).toBe(false);
  });

  it("starts an older learner at the first unit for their age, with the units below open", () => {
    const plan = planPath(stops, units, {}, { age: 9 });
    expect(plan.next?.id).toBe(c);
    for (const id of [a, b, "check-1", c]) expect(plan.open.has(id)).toBe(true);
    expect(plan.open.has(d)).toBe(false);
  });

  it("gives every age the units with no range, in order", () => {
    const open = [unit(1, [a, b, "check-1"])];
    const plan = planPath(stopsFromUnits(open), open, {}, { age: 15 });
    expect(plan.next?.id).toBe(a);
    expect(ids(plan.open)).toEqual([a]);
  });

  it("opens everything for authors and previews", () => {
    const plan = planPath(stops, units, {}, { age: 6, all: true });
    expect(plan.open.size).toBe(stops.length);
  });
});
