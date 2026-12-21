import { describe, expect, it } from "vitest";
import { openNow, opensAt } from "./hours";

const at = (h: number, m = 0) => new Date(2027, 0, 10, h, m);
const day = { open: 7, close: 19.5 };

describe("opening hours (SC10-02)", () => {
  it("is open inside the hours and closed outside", () => {
    expect(openNow(day, at(6, 59))).toBe(false);
    expect(openNow(day, at(7, 0))).toBe(true);
    expect(openNow(day, at(19, 29))).toBe(true);
    expect(openNow(day, at(19, 30))).toBe(false);
  });

  it("is always open with no hours", () => {
    expect(openNow(undefined, at(3))).toBe(true);
  });

  it("handles hours that run past midnight", () => {
    const late = { open: 18, close: 2 };
    expect(openNow(late, at(23))).toBe(true);
    expect(openNow(late, at(1, 59))).toBe(true);
    expect(openNow(late, at(2))).toBe(false);
  });

  it("says when it opens next: later today or tomorrow", () => {
    expect(opensAt(day, at(5))).toEqual(at(7));
    expect(opensAt(day, at(21))).toEqual(new Date(2027, 0, 11, 7, 0));
    expect(opensAt({ open: 7.5, close: 19 }, at(20))).toEqual(new Date(2027, 0, 11, 7, 30));
  });
});
