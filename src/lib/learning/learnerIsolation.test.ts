import { afterEach, describe, expect, it, vi } from "vitest";
import type { AnswerSubmittedEvent } from "./events";
import { LearningLog, setActiveLearner } from "./learningLog";
import { getAllMastery, getConceptMastery } from "./mastery";
import { LessonTracker } from "./tracker";

const context = { skillId: "counting", lessonId: "dots", activityId: "tray", conceptKey: "counter" };

function answer(learnerId: string, seq: number, correct = true): AnswerSubmittedEvent {
  const localDay = seq < 5 ? "2026-01-01" : "2026-01-02";
  return {
    ...context, id: learnerId + seq, learnerId, seq, sessionId: "s", localDay, tzOffsetMinutes: 0,
    ts: localDay + "T08:00:00Z", type: "answer_submitted", questionId: "q",
    attempt: 1, correct, responseMs: 1000, supportsUsed: 0,
  };
}

afterEach(() => {
  setActiveLearner(null);
  LearningLog.clear();
});

describe("shared device learning", () => {
  it("isolates mastery, usage, exports and resets even for the same concept", () => {
    setActiveLearner({ id: "mia" });
    for (let i = 1; i <= 8; i++) LearningLog.record(answer("mia", i));
    const tracker = new LessonTracker(context);
    tracker.startLesson();
    tracker.completeLesson();
    LearningLog.record(answer("sam", 1, false));
    expect(getConceptMastery("counter").status).toBe("mastered");
    expect(LearningLog.skillUsage()[0].questionsAnswered).toBe(8);
    setActiveLearner({ id: "sam" });
    expect(getAllMastery()).toMatchObject([{ questionsAnswered: 1, firstTryAccuracy: 0 }]);
    expect(LearningLog.exportBatch().events).toEqual([answer("sam", 1, false)]);
    LearningLog.clearActive();
    expect(LearningLog.all()).toEqual([]);
    expect(getAllMastery()).toEqual([]);
    setActiveLearner({ id: "mia" });
    expect(getConceptMastery("counter").status).toBe("mastered");
    setActiveLearner(null);
    expect(getAllMastery()).toEqual([]);
    expect(LearningLog.all()).toEqual([]);
  });

  it("drops stale answers and summaries when a sibling takes over mid-round", () => {
    setActiveLearner({ id: "mia" });
    const tracker = new LessonTracker(context);
    tracker.startLesson();
    const question = { questionId: "q", index: 1, taskKind: "count" };
    tracker.present(question);
    tracker.answered({ questionId: "q", correct: false });
    setActiveLearner({ id: "sam" });
    tracker.answered({ questionId: "q", correct: true });
    tracker.completeLesson();
    expect(LearningLog.all()).toEqual([]);
    tracker.present(question);
    tracker.answered({ questionId: "q", correct: true });
    expect(tracker.completeLesson()).toMatchObject({ learnerId: "sam", questionsAnswered: 1, correctFirstTry: 1 });
  });

  it("replays only attributed history once and retains totals after raw events expire", async () => {
    const mixed = JSON.stringify({ concepts: { counter: { questionsAnswered: 100 } } });
    localStorage.setItem("koda_learning_profile_v1", mixed);
    localStorage.removeItem("koda_learning_profiles_v2");
    localStorage.setItem("koda_learning_events_v1", JSON.stringify([answer("mia", 1), answer("sam", 2, false)]));
    vi.resetModules();
    const first = await import("./learningLog");
    first.setActiveLearner({ id: "mia" });
    expect(first.LearningLog.totals("counter")?.questionsAnswered).toBe(1);
    first.LearningLog.record(answer("mia", 2));
    localStorage.setItem("koda_learning_events_v1", "[]");
    vi.resetModules();
    const next = await import("./learningLog");
    next.setActiveLearner({ id: "mia" });
    expect(next.LearningLog.totals("counter")?.questionsAnswered).toBe(2);
    next.setActiveLearner({ id: "sam" });
    expect(next.LearningLog.totals("counter")).toMatchObject({ questionsAnswered: 1, correctFirstTry: 0 });
    expect(localStorage.getItem("koda_learning_profile_v1")).toBe(mixed);
  });
});
