import { expect, it } from "vitest";
import { residentCount } from "./residentBudget";

it("limits residents by the weaker available device hint", () => {
  expect(residentCount({ deviceMemory: 2, hardwareConcurrency: 8 })).toBe(4);
  expect(residentCount({ deviceMemory: 8, hardwareConcurrency: 2 })).toBe(4);
  expect(residentCount({ deviceMemory: 4, hardwareConcurrency: 8 })).toBe(8);
  expect(residentCount({ deviceMemory: 8, hardwareConcurrency: 4 })).toBe(8);
  expect(residentCount({ deviceMemory: 8, hardwareConcurrency: 8 })).toBe(14);
});

it("uses either hint alone and a middle budget without device information", () => {
  expect(residentCount({})).toBe(8);
  expect(residentCount({ deviceMemory: 2 })).toBe(4);
  expect(residentCount({ hardwareConcurrency: 8 })).toBe(14);
});
