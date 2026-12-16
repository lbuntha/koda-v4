import { describe, expect, it } from "vitest";
import { companionMoment } from "./companion";
import type { LearningEvent, LessonCompletedEvent } from "./learning/events";
import type { TodayPlan } from "./todayPlan";

const today = "2026-12-16";
const plan: TodayPlan = {
  day: today, createdAt: today + "T01:00:00Z", reviewOn: true,
  steps: [{ kind: "continue", ref: "counting/count-in-a-row" }, { kind: "new", ref: "counting/quick-dice-patterns" }],
};
const row = (seq: number, extra: Partial<LessonCompletedEvent> = {}): LessonCompletedEvent => ({
  type: "lesson_completed", seq, learnerId: "mia", localDay: today, ts: today + "T03:00:00Z",
  skillId: "counting", lessonId: "count-in-a-row", questionsAnswered: 5, correctFirstTry: 3,
  supportsUsed: 0, ...extra,
} as LessonCompletedEvent);
const input = { learner: "mia", plan, done: [true, false], today, age: 8 };
const read = (history: LearningEvent[]) => companionMoment({ ...input, history });

describe("Counting companion", () => {
  it("recognises progress on comparable rounds even out of order", () => {
    const history = [row(2, { correctFirstTry: 4 }), row(1)];
    expect(read(history)).toEqual({ kind: "improved", band: "guided" });
    expect(companionMoment({ ...input, history, age: 5 })?.band).toBe("early");
    expect(companionMoment({ ...input, history, age: 12 })?.band).toBe("independent");
    expect(companionMoment({ ...input, history, age: null })?.band).toBe("guided");
  });

  it("ignores previews, siblings, unrelated lessons, old results and changed round sizes", () => {
    for (const patch of [{ learnerId: "leo" }, { entry: "preview" as const }, { lessonId: "quick-dice-patterns" },
      { skillId: "other" }, { localDay: "2026-11-01" }, { questionsAnswered: 4 }]) {
      expect(read([row(1, patch), row(2, { correctFirstTry: 4 })])).toBeNull();
    }
    expect(read([row(1, { supportsUsed: 1, entry: "preview" })])).toBeNull();
    expect(read([row(1, { supportsUsed: 1, learnerId: "leo" })])).toBeNull();
  });

  it("welcomes a return, acknowledges persistence and avoids inventing success", () => {
    const paused = { ...row(1), type: "lesson_abandoned" as const };
    expect(companionMoment({ ...input, done: [false, false], history: [paused] })?.kind).toBe("resume");
    expect(read([paused, row(2)])?.kind).toBe("returned");
    expect(read([row(1, { supportsUsed: 1 })])?.kind).toBe("supported");
    expect(read([row(1, { supportsUsed: 1, questionsAnswered: 0 })])).toBeNull();
    expect(companionMoment({ ...input, done: [true, true], history: [] })?.kind).toBe("finished");
    expect(companionMoment({ ...input, history: [], done: [], plan: { ...plan, welcomeBack: true } })?.kind).toBe("welcome");
    expect(companionMoment({ ...input, history: [], plan: null })).toBeNull();
  });
});
