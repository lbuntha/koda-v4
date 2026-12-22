import { afterEach, expect, it } from "vitest";
import {
  daysBetween, growthAt, isThirsty, lastLearned, maxStage, percentGrown, thirstyDays,
} from "./cityGrowth";
import { installCityGrowth, readGrowth, readLastDays } from "./cityGrowthStore";
import { LearningLog } from "./learning/learningLog";
import type { LearningEvent } from "./learning/events";

afterEach(() => { LearningLog.clear(); localStorage.clear(); });

const read = (day: string, id: string) => ({
  learnerId: "reader", type: "reading_finished", skillId: "koda-library",
  lessonId: "river@1", localDay: day, ts: day + "T09:00:00Z",
  id, sessionId: "test", seq: 1, durationMs: 60000, pageCount: 4, pagesSeen: 4,
}) as LearningEvent;

it("counts whole local days", () => {
  expect(daysBetween("2026-12-20", "2026-12-22")).toBe(2);
  expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
});

it("looks thirsty only after the set number of days, never for a place not started", () => {
  expect(isThirsty(null, "2026-12-30", 3)).toBe(false);
  expect(isThirsty("2026-12-20", "2026-12-22", 3)).toBe(false);
  expect(isThirsty("2026-12-20", "2026-12-23", 3)).toBe(true);
  expect(isThirsty("2026-12-23", "2026-12-23", 3)).toBe(false);
});

it("reads the Koda World setting safely", () => {
  expect(thirstyDays(undefined)).toBe(3);
  expect(thirstyDays("7")).toBe(7);
  expect(thirstyDays("1")).toBe(3);
  expect(thirstyDays("99")).toBe(30);
});

it("shows % grown as stage over the final stage", () => {
  expect(percentGrown(0, "library")).toBe(0);
  expect(percentGrown(maxStage("library"), "library")).toBe(100);
  expect(percentGrown(1, "library")).toBe(Math.round(100 / maxStage("library")));
});

it("a thirsty place keeps its stage, and one book perks it up", () => {
  const stop = installCityGrowth();
  try {
    LearningLog.record(read("2026-12-10", "a"));
    LearningLog.record(read("2026-12-11", "b"));
    const today = "2026-12-20";
    const before = growthAt(readGrowth("reader"), "library", today);
    const last = lastLearned(readGrowth("reader"), readLastDays("reader"), "library");
    expect(before.stage).toBe(2);
    expect(isThirsty(last, today, 3)).toBe(true);

    LearningLog.record(read(today, "c"));
    const after = growthAt(readGrowth("reader"), "library", today);
    expect(after.stage).toBe(2);
    expect(after.growingTonight).toBe(true);
    expect(isThirsty(lastLearned(readGrowth("reader"), readLastDays("reader"), "library"), today, 3)).toBe(false);
  } finally { stop(); }
});

it("remembers learning after a place is fully grown, so it can still perk up", () => {
  const stop = installCityGrowth();
  try {
    const days = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-15"];
    days.forEach((d, i) => LearningLog.record(read(d, "r" + i)));
    expect(readGrowth("reader").library).toHaveLength(maxStage("library"));
    expect(lastLearned(readGrowth("reader"), readLastDays("reader"), "library")).toBe("2026-12-15");
    expect(readLastDays("sibling")).toEqual({});
  } finally { stop(); }
});
