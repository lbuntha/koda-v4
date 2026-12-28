import { describe, expect, it } from "vitest";
import type { PlanStep } from "../../lib/todayPlan";
import { nextLesson, offerPlaces } from "./wayPlaces";
import { wayHelpFor } from "./wayHelp";

const steps = [{ kind: "new", ref: "addition/l1" }, { kind: "read", bookId: "b1" }, { kind: "puzzle" }] as PlanStep[];
const places = [{ id: "home", at: { x: 0, z: 0 } }, { id: "cityhall", at: { x: 5, z: 0 } }, { id: "school", at: { x: 30, z: 0 } }, { id: "library", at: { x: 60, z: 0 } }] as const;
const from = { x: 0, z: 0 };

describe("where today's lesson is", () => {
  it("follows the plan's order, step by step", () => {
    expect(nextLesson({ steps }, [])).toEqual({ place: "school", done: 0, total: 3 });
    expect(nextLesson({ steps }, [true])).toEqual({ place: "library", done: 1, total: 3 });
    expect(nextLesson({ steps }, [true, true])?.place).toBe("cityhall");
  });
  it("is nowhere without a plan, or when the day is done", () => {
    expect(nextLesson(null, [])).toBeNull();
    expect(nextLesson({ steps }, [true, true, true])).toBeNull();
  });
});

describe("the places offered", () => {
  it("puts today's lesson first, then the place the child turned away from, then the nearest", () => {
    expect(offerPlaces({ next: "library", left: "school", from, places, count: 3 })).toEqual(["library", "school", "home"]);
  });
  it("leaves out where Koda is, a closed place, and repeats", () => {
    expect(offerPlaces({ next: "shop", left: "school", here: "home", from, places, count: 3 })).toEqual(["school", "cityhall", "library"]);
    expect(offerPlaces({ next: "school", left: "school", from, places, count: 2 })).toEqual(["school", "home"]);
  });
});

it("helps a young child most, and an older child only when asked", () => {
  expect(wayHelpFor(5)).toMatchObject({ places: 2, opens: true, words: true });
  expect(wayHelpFor(8)).toMatchObject({ places: 3, opens: true, words: true });
  expect(wayHelpFor(12)).toMatchObject({ opens: false, words: false });
  expect(wayHelpFor(null)).toEqual(wayHelpFor(8));
});
