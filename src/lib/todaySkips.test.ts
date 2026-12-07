import { beforeEach, describe, expect, it } from "vitest";
import { SKIP_DAYS, TodaySkips } from "./todaySkips";

const DAY = 24 * 60 * 60 * 1000;

describe("Today's plan swaps", () => {
  beforeEach(() => localStorage.clear());

  it("keeps a swapped item out for a week, per learner", () => {
    TodaySkips.skip("kid-1", "book-1", 0);
    expect(TodaySkips.has("kid-1", "book-1", DAY)).toBe(true);
    expect(TodaySkips.has("kid-2", "book-1", DAY)).toBe(false);
    expect(TodaySkips.has("kid-1", "book-1", SKIP_DAYS * DAY)).toBe(false);
  });

  it("tells listeners, and forgets entries past the week when it next writes", () => {
    let calls = 0;
    const stop = TodaySkips.subscribe(() => (calls += 1));
    TodaySkips.skip("kid-1", "old", 0);
    TodaySkips.skip("kid-1", "new", 8 * DAY);
    stop();
    expect(calls).toBe(2);
    expect(Object.keys(JSON.parse(localStorage.getItem("koda.todaySkips.kid-1")!))).toEqual(["new"]);
  });
});
