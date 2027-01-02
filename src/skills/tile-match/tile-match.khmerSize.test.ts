import { describe, expect, it } from "vitest";
import { khmerEm, khmerSize } from "./activities/Faces";

/* A tile's own font is about 20px on a phone, so 0.5em is 10px: the smallest a child should read. */
describe("Khmer words on a tile", () => {
  it("counts letters, not the signs and subscripts around them", () => {
    // Widths measured in the app.
    for (const [text, em] of [["ម៉ោង", 1.95], ["និង", 1.2], ["នាទី", 1.57], ["ដប់", 1.2], ["ប្រាំបួន", 2.57]] as const) {
      expect(Math.abs(khmerEm(text) - em), text).toBeLessThan(0.5);
    }
  });

  it("keeps the longest tile words readable", () => {
    for (const text of ["ម៉ោង 12 និង 25 នាទី", "ម៉ោង 12 ខ្វះ 15 នាទី", "មួយភាគ\u200bប្រាំមួយ", "9 រយ 9 ដប់ 9 រាយ", "ម៉ោង 10 កន្លះ"]) {
      expect(khmerSize(text), text).toBeGreaterThanOrEqual(0.5);
    }
  });
});
