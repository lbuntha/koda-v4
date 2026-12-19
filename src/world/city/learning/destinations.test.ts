import { describe, expect, it } from "vitest";
import type { PlanStep } from "../../../lib/todayPlan";
import { resolveDestinations } from "./destinations";
import { destinationExamples, exampleSteps } from "./fixtures";

describe("resolveDestinations", () => {
  it.each(destinationExamples)("$name", ({ request, expected }) => {
    expect(resolveDestinations(request)).toEqual(expected);
  });

  it("keeps the lesson available directly when only the Library is open", () => {
    expect(resolveDestinations({
      step: exampleSteps.fix, contentAvailable: true, availablePlaces: ["library"],
    })).toEqual({ status: "direct" });
  });

  it.each(Object.values(exampleSteps))("blocks unavailable $kind content even without a venue", step => {
    expect(resolveDestinations({ step, contentAvailable: false, availablePlaces: [] }))
      .toEqual({ status: "unavailable", reason: "content-unavailable" });
  });

  const invalid: PlanStep[] = [
    { kind: "new", ref: "addition" },
    { kind: "continue", ref: "/count-on" },
    { kind: "fix", ref: "addition/" },
    { kind: "review", ref: "addition/  " },
    { kind: "review", ref: "addition/count/on" },
    { kind: "read", bookId: "  " },
    { kind: "read", title: "Missing ID" },
    { kind: "write" },
    { kind: "color", collectionId: "" },
    { ...exampleSteps.read, ref: exampleSteps.review.ref },
    { ...exampleSteps.puzzle, bookId: "book-1" },
    { ...exampleSteps.write, bookId: "book-1" },
  ];

  it.each(invalid)("rejects %j before checking availability", step => {
    for (const contentAvailable of [true, false]) {
      expect(resolveDestinations({ step, contentAvailable, availablePlaces: ["school", "library"] }))
        .toEqual({ status: "unavailable", reason: "invalid-step" });
    }
  });
});
