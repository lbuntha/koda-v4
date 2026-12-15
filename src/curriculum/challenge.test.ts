import { describe, expect, it } from "vitest";
import type { LessonCompletedEvent } from "../lib/learning/events";
import { getSkillLessons, isPracticeLesson } from "./index";
import { challengeDirection, selectChallenge } from "./challenge";

function round(id: string, accuracy: number, questions = 5): LessonCompletedEvent {
  return {
    type: "lesson_completed", id, skillId: "cross-math", activityId: "grid",
    conceptKey: "cross-math-adder", lessonId: "up-to-fifteen", learnerId: "mia",
    localDay: "2026-01-01", ts: "2026-01-01T03:00:00Z", tzOffsetMinutes: 0,
    sessionId: "s", seq: 1, supportsUsed: 0, durationMs: 20000, medianResponseMs: 2000,
    firstTryAccuracy: accuracy, correctFirstTry: accuracy * questions, questionsAnswered: questions,
  };
}

describe("recent teaching evidence", () => {
  it("requires a consistent trend and never double-counts the just-finished round", () => {
    const latest = round("now", 0.8, 10);
    expect(challengeDirection(latest, [latest])).toBeUndefined();
    expect(challengeDirection(latest, [round("1", 1), latest])).toBe("stretch");
    expect(challengeDirection(latest, [round("1", 1), round("2", 0.6), latest])).toBeUndefined();
    expect(challengeDirection(round("now", 0.4), [round("1", 0.2)])).toBe("warmup");
    expect(challengeDirection(round("now", 0.5, 4), [round("1", 0.2)])).toBeUndefined();
  });

  it("accumulates enough short puzzles before moving up", () => {
    const latest = round("now", 1, 3);
    expect(challengeDirection(latest, [round("1", 1, 3)])).toBeUndefined();
    expect(challengeDirection(latest, [round("1", 1, 2), round("2", 1, 3)])).toBe("stretch");
  });

  it("excludes other learners, skills, concepts, races, practice and previews", () => {
    const latest = round("now", 1);
    const excluded = [
      { learnerId: "sam" }, { skillId: "other" }, { conceptKey: "other" },
      { practice: true }, { group: true }, { entry: "preview" as const },
    ].map((patch, i) => ({ ...round(String(i), 1), ...patch }));
    expect(challengeDirection(latest, excluded)).toBeUndefined();
    expect(challengeDirection({ ...latest, practice: true }, [round("1", 1)])).toBeUndefined();
  });
});

describe("challenge choices on the real Cross Math path", () => {
  const viewer = { age: 7, showAllSkills: true, isDeveloper: true };
  const lessons = getSkillLessons("cross-math", viewer);
  const easy = lessons.find(l => l.id === "up-to-fifteen")!;
  const medium = lessons.find(l => l.id === "up-to-twenty")!;
  const played = { [easy.levelNumber]: 3 };

  it("offers only the immediate step up, accounting for the just-finished lesson", () => {
    expect(selectChallenge(easy, "stretch", {}, viewer)).toMatchObject({ lesson: medium, number: 4 });
    expect(selectChallenge(medium, "stretch", played, viewer)).toBeUndefined();
    expect(selectChallenge(easy, "stretch", { [medium.levelNumber]: 1 }, viewer)).toBeUndefined();
  });

  it("offers a familiar step back only when the easier lesson was completed", () => {
    expect(selectChallenge(medium, "warmup", played, viewer)).toMatchObject({ lesson: easy, number: 3 });
    expect(selectChallenge(medium, "warmup", {}, viewer)).toBeUndefined();
  });

  it("keeps the usual path for age mismatch, missing labels and practice", () => {
    expect(selectChallenge(easy, "stretch", {}, { ...viewer, age: 12 })).toBeUndefined();
    expect(selectChallenge({ ...easy, difficulty: undefined }, "stretch", {}, viewer)).toBeUndefined();
    expect(selectChallenge(lessons.find(isPracticeLesson)!, "warmup", played, viewer)).toBeUndefined();
  });
});
