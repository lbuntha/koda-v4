import { describe, expect, expectTypeOf, it } from "vitest";
import { STEP_MINUTES, stepDoneAnywhere, stepKey } from "../../../lib/todayPlan";
import { CITY_ACTIVITIES } from "../activities";
import { destinationExamples, exampleSnapshot, exampleSteps } from "./fixtures";
import type { LearningActivity, SelectionId, TripRequest, TripResult } from "./types";

describe("SC1-00 shared examples", () => {
  it("covers every platform step kind and only names open places from the request", () => {
    const kinds = new Set(destinationExamples.map(({ request }) => request.step.kind));
    expect(kinds).toEqual(new Set(Object.keys(STEP_MINUTES)));
    for (const { request, expected } of destinationExamples) {
      if (expected.status !== "mapped") continue;
      expect(request.contentAvailable).toBe(true);
      for (const place of expected.places) {
        expect(request.availablePlaces).toContain(place);
        expect(CITY_ACTIVITIES[place].opens.kind).not.toBe("soon");
      }
    }
  });

  it("uses platform identity and minutes and respects remote completion without sharing state", () => {
    const { learner, plan, done } = exampleSnapshot();
    if (!plan) throw new Error("Expected a daily plan");
    const [review, book] = plan.steps;
    const selection: LearningActivity = {
      id: { learner, day: plan.day, createdAt: plan.createdAt, stepKey: stepKey(review) },
      step: review,
      minutes: STEP_MINUTES[review.kind],
    };
    expect(selection.id.stepKey).toBe(stepKey(exampleSteps.review));
    expect(plan.steps.map(step => stepDoneAnywhere(step, plan, [], learner))).toEqual(done);
    plan.done = { [stepKey(book)]: "2026-12-18T02:10:00Z" };
    expect(stepDoneAnywhere(book, plan, [], learner)).toBe(true);
    expect(stepDoneAnywhere(review, plan, [], learner)).toBe(false);
    expect(exampleSnapshot().plan?.done).toBeUndefined();
  });

  it("keeps private selection data outside the trip contract", () => {
    expectTypeOf<keyof TripRequest>().toEqualTypeOf<"tripId" | "destination">();
    expectTypeOf<keyof TripResult>().toEqualTypeOf<keyof TripRequest | "status">();
    expectTypeOf<keyof SelectionId>().toEqualTypeOf<"learner" | "day" | "createdAt" | "stepKey">();
  });
});
