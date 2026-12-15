import { describe, expect, it } from "vitest";
import type { JournalDay } from "./journal";
import { comparePerformance } from "./performance";

const day = (date: string, answered: number, correct: number, skillId = "addition"): JournalDay => ({
  day: date, minutes: 5, books: [], answered, correctFirstTry: correct,
  lessons: [{ skillId, lessonId: "lesson", answered, correctFirstTry: correct, rounds: 1, minutes: 5 }],
});

const skills = new Set(["addition"]);

describe("parent performance comparison", () => {
  it("weights answers, filters skills and splits local calendar days across a year boundary", () => {
    const days = [
      day("2026-12-24", 50, 50), day("2026-12-25", 8, 4), day("2026-12-31", 2, 1),
      day("2027-01-01", 8, 8), day("2027-01-06", 9, 0, "counting"), day("2027-01-07", 2, 0),
      day("2027-01-08", 20, 20),
    ];
    const result = comparePerformance(days, "2027-01-07", 7, skills);
    expect(result.current).toMatchObject({ answered: 10, correct: 8, accuracy: 80, activeDays: 2 });
    expect(result.previous).toMatchObject({ answered: 10, correct: 5, accuracy: 50, activeDays: 2 });
    expect(result.points).toBe(30);
  });

  it("shows no trend for missing or thin data, but treats real zeroes as scores", () => {
    const result = comparePerformance([day("2026-06-05", 8, 0), day("2026-05-22", 7, 7)], "2026-06-05", 14, skills);
    expect(result.current.accuracy).toBe(0);
    expect(result.previous.accuracy).toBeNull();
    expect(result.points).toBeNull();
    expect(comparePerformance([], "2026-06-05", 14, skills).current.activeDays).toBe(0);
  });
});
