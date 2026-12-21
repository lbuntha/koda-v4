import { describe, expect, it } from "vitest";

import { emptyStore, type ReviewStore } from "../../../lib/learning/review";
import { whyFor } from "./why";

const today = "2026-12-21";
const topic = (lastDay: string, dueDay: string) => ({
  "add-ten": { conceptKey: "add-ten", skillId: "addition", lessonId: "make-ten", activityId: "a", step: 1, lastDay, dueDay },
});
const mistake = (lastWrongDay: string) => ({
  "addition/make-ten": {
    key: "addition/make-ten", skillId: "addition", lessonId: "make-ten", activityId: "a", conceptKey: "add-ten",
    examples: [], firstDay: lastWrongDay, lastWrongDay, misses: 1, rightDays: [], dueDay: today,
  },
});
const store = (extra: Partial<ReviewStore>): ReviewStore => ({ ...emptyStore(), ...extra });
const review = { kind: "review" as const, ref: "addition/make-ten" };

describe("whyFor", () => {
  it("says when a due review was learnt", () => {
    expect(whyFor({ step: review, review: store({ topics: topic("2026-12-19", "2026-12-21") }), books: [], today }))
      .toEqual({ id: "dueReview", daysAgo: 2 });
  });

  it("calls a review that is not due a warm-up", () => {
    expect(whyFor({ step: review, review: store({ topics: topic("2026-12-20", "2026-12-23") }), books: [], today }))
      .toEqual({ id: "warmUp" });
    expect(whyFor({ step: review, review: emptyStore(), books: [], today })).toEqual({ id: "warmUp" });
  });

  it("says when the mistake to fix was made, and nothing without one", () => {
    const fix = { kind: "fix" as const, ref: "addition/make-ten" };
    expect(whyFor({ step: fix, review: store({ mistakes: mistake("2026-12-20") }), books: [], today })).toEqual({ id: "fix", daysAgo: 1 });
    expect(whyFor({ step: fix, review: emptyStore(), books: [], today })).toBeNull();
  });

  it("counts pages of a book still being read, and nothing once it is finished or unread", () => {
    const read = { kind: "read" as const, bookId: "river", title: "River" };
    const book = (pages: number, finished: boolean) => ({ bookId: "river", lessonId: "river@3", pages, finished, minutes: 3 });
    expect(whyFor({ step: read, review: emptyStore(), books: [book(6, false)], today })).toEqual({ id: "read", pages: 6 });
    expect(whyFor({ step: read, review: emptyStore(), books: [book(9, true)], today })).toBeNull();
    expect(whyFor({ step: read, review: emptyStore(), books: [], today })).toBeNull();
  });

  it("has no evidence line for the other kinds", () => {
    for (const kind of ["new", "continue", "write", "color", "puzzle"] as const) {
      expect(whyFor({ step: { kind, ref: "addition/make-ten" }, review: store({ mistakes: mistake("2026-12-20") }), books: [], today })).toBeNull();
    }
  });
});
