import { expect, it } from "vitest";
import { breathAt } from "./breath";

it("breathes in for 4 seconds and out for 6, smoothly", () => {
  expect(breathAt(0)).toEqual({ index: 0, part: "in", fullness: 0 });
  expect(breathAt(4)).toMatchObject({ part: "out", fullness: 1 });
  expect(breathAt(9.99).fullness).toBeLessThan(0.01);
  expect(breathAt(12)).toMatchObject({ index: 1, part: "in" });
  for (let s = 0; s < 20; s += 0.05) expect(Math.abs(breathAt(s + 0.05).fullness - breathAt(s).fullness)).toBeLessThan(0.05);
});
