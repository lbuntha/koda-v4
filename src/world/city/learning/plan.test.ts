import { describe, expect, it } from "vitest";
import { STEP_MINUTES, stepKey } from "../../../lib/todayPlan";
import { exampleSnapshot, exampleSteps } from "./fixtures";
import { recommendActivity } from "./plan";

describe("recommendActivity", () => {
  const { learner, plan, done } = exampleSnapshot();
  if (!plan) throw new Error("Expected the review-and-book fixture");

  it("offers no activity without a learner or a nonempty plan", () => {
    expect(recommendActivity({ learner: "", plan, done })).toEqual({ status: "no-plan" });
    expect(recommendActivity({ learner, plan: null, done: [] })).toEqual({ status: "no-plan" });
    expect(recommendActivity({ learner, plan: { ...plan, steps: [] }, done: [] })).toEqual({ status: "no-plan" });
  });

  it.each(Object.values(exampleSteps))("preserves the exact $kind step and its estimated minutes", step => {
    const result = recommendActivity({ learner, plan: { ...plan, steps: [step] }, done: [false] });
    expect(result).toEqual({
      status: "next",
      progress: { completed: 0, total: 1 },
      activity: {
        id: { learner, day: plan.day, createdAt: plan.createdAt, stepKey: stepKey(step) },
        step,
        minutes: STEP_MINUTES[step.kind],
      },
    });
    if (result.status === "next") expect(result.activity.step).toBe(step);
  });

  it("keeps welcome-back ordering and counts later steps already finished", () => {
    const steps = [exampleSteps.read, exampleSteps.review, exampleSteps.puzzle];
    const result = recommendActivity({ learner, plan: { ...plan, welcomeBack: true, steps }, done: [false, false, true] });
    expect(result).toMatchObject({
      status: "next",
      progress: { completed: 1, total: 3 },
      activity: { step: exampleSteps.read },
    });
  });

  it("counts overlapping local and remote completion once and stops when both steps finish", () => {
    const synced = { ...plan, done: { [stepKey(plan.steps[0])]: "2026-12-18T02:05:00Z" } };
    for (const flags of [[false, false], [true, false]]) {
      expect(recommendActivity({ learner, plan: synced, done: flags })).toMatchObject({
        status: "next",
        progress: { completed: 1, total: 2 },
        activity: { step: exampleSteps.read },
      });
    }
    const snapshot = { learner, plan: synced, done: [false, true] };
    const before = structuredClone(snapshot);
    expect(recommendActivity(snapshot)).toEqual({ status: "complete", progress: { completed: 2, total: 2 } });
    expect(snapshot).toEqual(before);
  });

  it("uses the current learner and plan after switching profiles or days", () => {
    const first = recommendActivity({ learner, plan, done: [true, false] });
    expect(first).toMatchObject({ activity: { id: { learner, stepKey: "read:book-1" } } });
    const fresh = { ...plan, day: "2026-12-19", createdAt: "2026-12-19T01:00:00Z" };
    expect(recommendActivity({ learner: "second", plan: fresh, done })).toMatchObject({
      status: "next",
      progress: { completed: 0, total: 2 },
      activity: { id: { learner: "second", day: fresh.day, createdAt: fresh.createdAt, stepKey: "lesson:addition/count-on" } },
    });
  });

  it("returns the replacement collection even when its step key is unchanged", () => {
    const replacement = { ...exampleSteps.write, collectionId: "new-letters" };
    const result = recommendActivity({ learner, plan: { ...plan, steps: [replacement] }, done: [false] });
    expect(result).toMatchObject({ activity: { id: { stepKey: "write" }, step: replacement } });
  });
});
