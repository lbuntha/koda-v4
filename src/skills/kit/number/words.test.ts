import { expect, it } from "vitest";
import { numberWord } from "./words";

it("says counting numbers in English and Khmer, digits past ten", () => {
  expect(numberWord(3, "en")).toBe("three");
  expect(numberWord(5, "km")).toBe("ប្រាំ");
  expect(numberWord(12, "en")).toBe("12");
});
