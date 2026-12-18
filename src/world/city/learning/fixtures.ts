/** Synthetic examples for developers and tests. Never import from production UI. */
import type { PlanStep, PlanStepKind, TodayPlan } from "../../../lib/todayPlan";
import type { DestinationChoice, DestinationRequest, PlanSnapshot } from "./types";

export const exampleSteps = {
  review: { kind: "review", ref: "addition/count-on" },
  fix: { kind: "fix", ref: "addition/doubles" },
  new: { kind: "new", ref: "addition/bonds" },
  continue: { kind: "continue", ref: "subtraction/first" },
  read: { kind: "read", bookId: "book-1", title: "My Cat" },
  write: { kind: "write", collectionId: "khmer-letters" },
  color: { kind: "color", collectionId: "animals" },
  puzzle: { kind: "puzzle" },
} as const satisfies { [K in PlanStepKind]: PlanStep & { kind: K } };

export function exampleSnapshot(): PlanSnapshot {
  const plan: TodayPlan = {
    day: "2026-12-18",
    createdAt: "2026-12-18T02:00:00Z",
    reviewOn: true,
    steps: [{ ...exampleSteps.review }, { ...exampleSteps.read }],
  };
  return { learner: "example-learner", plan, done: [false, false] };
}

interface DestinationExample {
  readonly name: string;
  readonly request: DestinationRequest;
  readonly expected: DestinationChoice;
}

const open = { contentAvailable: true, availablePlaces: ["school", "library"] } as const;
const school = { status: "mapped", places: ["school"] } as const;
const direct = { status: "direct" } as const;

/** SC1-02 can run these examples directly with it.each(destinationExamples). */
export const destinationExamples: readonly DestinationExample[] = [
  { name: "review", request: { ...open, step: exampleSteps.review }, expected: school },
  { name: "fix", request: { ...open, step: exampleSteps.fix }, expected: school },
  { name: "new", request: { ...open, step: exampleSteps.new }, expected: school },
  { name: "continue", request: { ...open, step: exampleSteps.continue }, expected: school },
  {
    name: "selected book",
    request: { ...open, step: exampleSteps.read },
    expected: { status: "mapped", places: ["library"] },
  },
  { name: "tracing", request: { ...open, step: exampleSteps.write }, expected: direct },
  { name: "coloring", request: { ...open, step: exampleSteps.color }, expected: direct },
  { name: "puzzle", request: { ...open, step: exampleSteps.puzzle }, expected: direct },
  {
    name: "closed library",
    request: { ...open, step: exampleSteps.read, availablePlaces: ["school"] },
    expected: direct,
  },
  {
    name: "no reachable venues",
    request: { ...open, step: exampleSteps.review, availablePlaces: [] },
    expected: direct,
  },
  {
    name: "book removed from shelf",
    request: { ...open, step: exampleSteps.read, contentAvailable: false },
    expected: { status: "unavailable", reason: "content-unavailable" },
  },
  {
    name: "missing lesson reference",
    request: { ...open, step: { kind: "review" } },
    expected: { status: "unavailable", reason: "invalid-step" },
  },
];
