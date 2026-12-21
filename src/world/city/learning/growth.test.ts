import { describe, expect, it } from "vitest";

import { emptyStore, type ReviewStore } from "../../../lib/learning/review";
import type { TodayPlan } from "../../../lib/todayPlan";
import { growthFor, type GrowthEvent } from "./growth";
import { recommendActivity } from "./plan";

/** Noon on 2026-12-21, the child's local day. */
const now = new Date(2026, 11, 21, 12);

let n = 0;
const lesson = (localDay: string, extra: Partial<GrowthEvent> = {}): GrowthEvent => ({
  id: `e${++n}`,
  type: "lesson_completed",
  ts: `${localDay}T05:00:00.000Z`,
  localDay,
  skillId: "addition",
  lessonId: "make-ten",
  durationMs: 120_000,
  questionsAnswered: 5,
  correctFirstTry: 4,
  learnerId: "thana",
  ...extra,
});
const page = (localDay: string, p: number, extra: Partial<GrowthEvent> = {}): GrowthEvent => ({
  id: `e${++n}`,
  type: "page_read",
  ts: `${localDay}T06:00:00.000Z`,
  localDay,
  skillId: "koda-library",
  lessonId: "river@3",
  page: p,
  pageCount: 9,
  dwellMs: 60_000,
  learnerId: "thana",
  ...extra,
});

const plan = (steps: TodayPlan["steps"]): TodayPlan => ({ day: "2026-12-21", createdAt: "2026-12-21T00:00:00.000Z", steps }) as TodayPlan;
const nextOf = (p: TodayPlan) => recommendActivity({ learner: "thana", plan: p, done: p.steps.map(() => false) });

const base = { learner: "thana", review: emptyStore(), now };

describe("growthFor", () => {
  it("gives an empty answer when there is nothing yet", () => {
    const g = growthFor({ ...base, events: [], days: 7 });
    expect(g).toMatchObject({ from: "2026-12-15", to: "2026-12-21", fixed: [], remembered: [], next: { kind: "none" } });
    expect(g.practised).toEqual({ lessons: [], books: [], days: 0, minutes: 0 });
  });

  it("adds each lesson's rounds and minutes across the window's days", () => {
    const g = growthFor({ ...base, events: [lesson("2026-12-19"), lesson("2026-12-21"), lesson("2026-12-21")], days: 7 });
    expect(g.practised.lessons).toEqual([{ skillId: "addition", lessonId: "make-ten", rounds: 3, minutes: 6 }]);
    expect(g.practised.days).toBe(2);
    expect(g.practised.minutes).toBe(6);
  });

  it("counts book pages and keeps today's window to today", () => {
    const events = [page("2026-12-20", 1), page("2026-12-21", 2), page("2026-12-21", 3)];
    const today = growthFor({ ...base, events, days: 1 });
    expect(today.from).toBe("2026-12-21");
    expect(today.practised.books).toEqual([{ bookId: "river", lessonId: "river@3", pages: 2, finished: false, minutes: 2 }]);
  });

  it("ignores another child's work and previews", () => {
    const events = [lesson("2026-12-21", { learnerId: "sister" }), lesson("2026-12-21", { entry: "preview" })];
    expect(growthFor({ ...base, events, days: 7 }).practised.lessons).toEqual([]);
  });

  it("keeps fixed and remembered apart, and only inside the window", () => {
    const review: ReviewStore = {
      ...emptyStore(),
      fixed: [{ key: "addition/make-ten", conceptKey: "add-ten", day: "2026-12-01" }, { key: "addition/doubles", conceptKey: "add-doubles", day: "2026-12-20" }],
      remembered: [
        { conceptKey: "sub-take-away", skillId: "subtraction", lessonId: "take-away", step: 2, day: "2026-12-10" },
        { conceptKey: "count-ten", skillId: "counting", lessonId: "tens", step: 1, day: "2026-12-21" },
      ],
    };
    const g = growthFor({ ...base, review, events: [], days: 7 });
    expect(g.fixed.map((f) => f.conceptKey)).toEqual(["add-doubles"]);
    expect(g.remembered.map((r) => r.conceptKey)).toEqual(["count-ten"]);
  });

  it("says a review is due only when the review list has it due; otherwise it is a warm-up", () => {
    const due: ReviewStore = {
      ...emptyStore(),
      topics: { "add-ten": { conceptKey: "add-ten", skillId: "addition", lessonId: "make-ten", activityId: "a", step: 1, lastDay: "2026-12-18", dueDay: "2026-12-21" } },
    };
    const p = plan([{ kind: "review", ref: "addition/make-ten" }]);
    expect(growthFor({ ...base, review: due, recommendation: nextOf(p), events: [], days: 1 }).next).toMatchObject({ kind: "step", why: "due-review" });
    expect(growthFor({ ...base, recommendation: nextOf(p), events: [], days: 1 }).next).toMatchObject({ kind: "step", why: "warm-up" });
  });

  it("passes the plan's own reason for other steps, and says done when the plan is finished", () => {
    const p = plan([{ kind: "fix", ref: "addition/make-ten" }]);
    expect(growthFor({ ...base, recommendation: nextOf(p), events: [], days: 1 }).next).toMatchObject({ kind: "step", why: "fix", step: { ref: "addition/make-ten" } });
    const done = recommendActivity({ learner: "thana", plan: p, done: [true] });
    expect(growthFor({ ...base, recommendation: done, events: [], days: 1 }).next).toEqual({ kind: "done" });
    expect(growthFor({ ...base, recommendation: { status: "no-plan" }, events: [], days: 1 }).next).toEqual({ kind: "none" });
  });
});
