import { describe, expect, it } from "vitest";
import { focusDone, focusLeft, pauseFocus, resumeFocus, startFocus } from "./focus";

describe("focus timer", () => {
  it("counts down only while running", () => {
    let s = startFocus(5, 1_000);
    expect(focusLeft(s, 61_000)).toBe(240_000);
    s = pauseFocus(s, 61_000);
    expect(focusLeft(s, 500_000)).toBe(240_000); // away: nothing counted
    s = resumeFocus(s, 500_000);
    expect(focusLeft(s, 560_000)).toBe(180_000);
  });

  it("is done at zero and never goes below", () => {
    const s = startFocus(10, 0);
    expect(focusDone(s, 599_999)).toBe(false);
    expect(focusDone(s, 600_000)).toBe(true);
    expect(focusLeft(s, 900_000)).toBe(0);
  });

  it("ignores a second pause or resume", () => {
    let s = startFocus(15, 0);
    s = pauseFocus(pauseFocus(s, 10_000), 50_000);
    expect(focusLeft(s, 99_000)).toBe(890_000);
    s = resumeFocus(resumeFocus(s, 100_000), 200_000);
    expect(focusLeft(s, 110_000)).toBe(880_000);
  });
});
