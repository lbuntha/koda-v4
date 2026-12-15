import { describe, expect, it } from "vitest";
import type { LessonCompletedEvent } from "../lib/learning/events";
import { getCourseLessons } from "./index";
import { dailyLessonChoices } from "./dailyLessons";

const viewer = { age: 7, isDeveloper: true, showAllSkills: true };
const byRef = new Map(getCourseLessons(viewer).map(l => [l.ref, l]));
const easy = "cross-math/up-to-fifteen";
const medium = "cross-math/up-to-twenty";
const completed = (refs: string[]) => Object.fromEntries(refs.map(ref => [byRef.get(ref)!.levelNumber, 2]));
const earlier = ["counting/count-in-a-row", "counting/count-scattered-objects", "cross-math/first-grid", "cross-math/three-gaps"];

function rounds(ref: string, accuracy: number): LessonCompletedEvent[] {
  const lesson = byRef.get(ref)!;
  return [1, 2].map(seq => ({
    type: "lesson_completed", id: String(seq), sessionId: "s", seq, learnerId: "mia",
    localDay: "2026-01-01", ts: "2026-01-01T03:00:00Z", tzOffsetMinutes: 0,
    skillId: lesson.skillId, activityId: lesson.activity, lessonId: lesson.id,
    conceptKey: lesson.conceptKey!, questionsAnswered: 5, firstTryAccuracy: accuracy,
    correctFirstTry: 5 * accuracy, supportsUsed: 0, durationMs: 20000, medianResponseMs: 2000,
  }));
}

const base = {
  viewer, byRef, learnerAge: 7, learner: "mia", completedLevels: completed([...earlier, easy]),
  preferredSkills: new Set<string>(), history: rounds(easy, 1),
  startable: (ref: string) => ref.startsWith("counting/") || ref.startsWith("cross-math/"),
};

describe("daily lesson choices", () => {
  it("promotes a supported challenge without overtaking a parent priority", () => {
    const normal = dailyLessonChoices({ ...base, history: [] });
    expect(normal.forward[0]).toBe("counting/comparing-two-groups");
    expect(dailyLessonChoices(base).forward[0]).toBe(medium);
    expect(dailyLessonChoices({ ...base, preferredSkills: new Set(["counting"]) }).forward).toEqual(normal.forward);
    expect(dailyLessonChoices({ ...base, learner: "sam" }).forward).toEqual(normal.forward);
    expect(dailyLessonChoices({ ...base, learnerAge: null }).forward).toEqual(normal.forward);
  });

  it("uses the latest result and never skips an unfinished earlier lesson", () => {
    const mixed = [...base.history, { ...base.history[1], id: "3", firstTryAccuracy: 0.6 }];
    expect(dailyLessonChoices({ ...base, history: mixed }).forward[0]).not.toBe(medium);
    const gap = completed([...earlier.slice(0, 3), easy]);
    expect(dailyLessonChoices({ ...base, completedLevels: gap }).forward).not.toContain(medium);
  });

  it("offers a completed warm-up only for a learner who can open it", () => {
    const weak = { ...base, completedLevels: completed([...earlier, easy, medium]), history: rounds(medium, 0.2) };
    const result = dailyLessonChoices(weak);
    expect(result.warmup).toBe(easy);
    expect(result.forward).not.toContain(easy);
    expect(dailyLessonChoices({ ...weak, startable: ref => ref !== easy }).warmup).toBeUndefined();
    expect(dailyLessonChoices({ ...weak, viewer: { ...viewer, age: 12 }, learnerAge: 12 }).warmup).toBeUndefined();
  });
});
