import { describe, expect, it } from "vitest";
import { createRoutineVisit, routineFor, type Routine } from "./routine";
import { EMPTY_MEMORY, type SuggestContext } from "./suggest";

const afternoon: SuggestContext = {
  day: "2026-12-16", nowMs: 1000000, hour: 16, minutesLeft: 30, timeUp: false,
  opensAt: null, closesAt: 20, studyHour: 15, studiedSinceBreak: 0, likes: [],
  plan: { total: 3, done: 0, fixesLeft: 0 }, memory: EMPTY_MEMORY,
};
const pick = (change: Partial<SuggestContext>, seen: Routine[] = []) =>
  routineFor({ ...afternoon, ...change }, new Set(seen));

describe("quiet room routines", () => {
  it("stretches in the morning and waits for the study hour", () => {
    expect(pick({ hour: 8 })).toBe("morning");
    expect(pick({ hour: 8 }, ["morning"])).toBeNull();
    expect(pick({ hour: 11, studyHour: 12 })).toBeNull();
    expect(pick({ hour: 11, studyHour: 10 })).toBe("desk");
  });
  it("uses actual break needs, finished plans and the day's closing hour", () => {
    expect(pick({ studiedSinceBreak: 15 })).toBe("stretch");
    expect(pick({ plan: { total: 3, done: 3, fixesLeft: 0 } })).toBe("play");
    expect(pick({ hour: 19 })).toBe("windDown");
    expect(pick({ hour: 19, closesAt: 22 })).toBe("desk");
    expect(pick({ hour: 21, closesAt: 22 })).toBe("windDown");
  });
  it("keeps quiet near a limit, when closed or after a declined invitation", () => {
    expect(pick({ minutesLeft: 5 })).toBeNull();
    expect(pick({ hour: 8, timeUp: true })).toBeNull();
    expect(pick({ memory: { ...EMPTY_MEMORY, declined: { studyTime: afternoon.nowMs } } })).toBeNull();
  });
  it("leaves quiet gaps, performs a routine once per visit, and resets the next day", () => {
    const visit = createRoutineVisit();
    visit.pause(afternoon.nowMs);
    const after = (ms: number, change: Partial<SuggestContext> = {}) =>
      visit.take({ ...afternoon, nowMs: afternoon.nowMs + ms, ...change });
    expect(after(10000)).toBeNull();
    expect(after(25000)).toBe("desk");
    expect(after(30000, { plan: null })).toBeNull();
    expect(after(120000)).toBeNull();
    expect(after(160000, { day: "2026-12-17" })).toBe("desk");
  });
});
