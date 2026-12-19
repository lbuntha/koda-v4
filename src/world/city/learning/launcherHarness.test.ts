import { describe, expect, it } from "vitest";
import { healPlan, stepKey } from "../../../lib/todayPlan";
import { exampleSteps } from "./fixtures";
import { journey, reviewFinished } from "./launcherHarness";
import { recommendActivity } from "./plan";

describe("learning evidence on return", () => {
  it.each([
    { name: "interruption", event: { ...reviewFinished, type: "lesson_abandoned" as const } },
    { name: "preview", event: { ...reviewFinished, entry: "preview" as const } },
    { name: "other learner", event: { ...reviewFinished, learnerId: "other" } },
    { name: "other lesson", event: { ...reviewFinished, lessonId: "doubles" } },
  ])("keeps the review after $name", ({ event }) => {
    expect(journey([event]).done).toEqual([false, false]);
  });

  it("counts replayed evidence once and requires the selected book", () => {
    const replay = [reviewFinished, reviewFinished];
    const book = { ...reviewFinished, id: "read-1", seq: 2, skillId: "koda-library", lessonId: "book-1@1" };
    expect(journey([...replay, { ...book, lessonId: "book-2@1" }]).done).toEqual([true, false]);
    expect(recommendActivity(journey([...replay, book, book]))).toEqual({
      status: "complete", progress: { completed: 2, total: 2 },
    });
  });

  it("retires the selected book after a remote completion even with stale local flags", () => {
    const snapshot = journey([reviewFinished]);
    snapshot.plan.done = { [stepKey(exampleSteps.read)]: "2026-12-18T02:20:00Z" };
    expect(recommendActivity(snapshot).status).toBe("complete");
  });

  it("offers only the platform replacement when the selected book disappears", () => {
    const snapshot = journey([reviewFinished]);
    const shelves = { hasBook: () => false, hasCollection: () => true };
    const read = { bookId: "book-2", title: "The Kite" };
    const plan = healPlan(snapshot.plan, { ...shelves, read });
    expect(recommendActivity({ ...snapshot, plan })).toMatchObject({
      status: "next", activity: { step: { kind: "read", ...read }, id: { stepKey: "read:book-2" } },
    });
    const shortened = healPlan(snapshot.plan, shelves);
    expect(recommendActivity({ ...snapshot, plan: shortened, done: [true] }).status).toBe("complete");
  });
});
