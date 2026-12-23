import { expect, it } from "vitest";
import { minutesOf, readFor, runWatch, startWatch, stopWatch } from "./stopwatch";

it("counts only the time the child is here", () => {
  let w = startWatch(1000);
  expect(readFor(w, 61_000)).toBe(60_000);
  w = stopWatch(w, 61_000);
  expect(readFor(w, 999_000)).toBe(60_000);
  expect(stopWatch(w, 999_000)).toEqual(w);
  w = runWatch(w, 1_000_000);
  expect(runWatch(w, 1_005_000)).toBe(w);
  expect(readFor(w, 1_010_000)).toBe(70_000);
});

it("never says zero minutes, and a clock set back takes nothing away", () => {
  expect(minutesOf(4000)).toBe(1);
  expect(minutesOf(5 * 60_000 + 10_000)).toBe(5);
  expect(readFor({ banked: 5000, since: 9000 }, 1000)).toBe(5000);
});
