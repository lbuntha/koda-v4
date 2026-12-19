import { expect, it } from "vitest";
import { adaptRange, roundPace } from "./pace";

it("speeds up after two clean answers and eases off after two misses", () => {
  expect(roundPace([])).toBe(0);
  expect(roundPace([true])).toBe(0);
  expect(roundPace([false, true, true])).toBe(1);
  expect(roundPace([true, false, false])).toBe(-1);
  expect(roundPace([true, false])).toBe(0);
});

it("stays inside the lesson's own range, and never adapts a group race", () => {
  expect(adaptRange([3, 7], 1)).toEqual([5, 7]);
  expect(adaptRange([3, 7], -1)).toEqual([3, 5]);
  expect(adaptRange([3, 7], 0)).toEqual([3, 7]);
  expect(adaptRange([3, 7], 1, true)).toEqual([3, 7]);
  expect(adaptRange([4, 5], 1)).toEqual([4, 5]);
});
