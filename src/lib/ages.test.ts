import { describe, expect, it } from "vitest";
import { GRADE_CHIPS, fitsAge, gradesOf, isAgeRange, toggleGrade } from "./ages";

describe("age ranges", () => {
  it("accepts whole years from pre-school to Grade 12, youngest first", () => {
    expect(isAgeRange([6, 8])).toBe(true);
    expect(isAgeRange([4, 18])).toBe(true);
    expect(isAgeRange([8, 6])).toBe(false);
    expect(isAgeRange([3, 6])).toBe(false);
    expect(isAgeRange([6.5, 8])).toBe(false);
    expect(isAgeRange(null)).toBe(false);
  });

  it("offers content a year either side of its range, and all of it when it has none", () => {
    expect(fitsAge([6, 8], 7)).toBe(true);
    expect(fitsAge([6, 8], 9)).toBe(true);
    expect(fitsAge([6, 8], 10)).toBe(false);
    expect(fitsAge(undefined, 15)).toBe(true);
  });

  it("maps grades onto ages: Grade 1 is six", () => {
    const ages = Object.fromEntries(GRADE_CHIPS.map((chip) => [chip.grade, chip.ages]));
    expect(ages[-1]).toEqual([4, 4]);
    expect(ages[0]).toEqual([5, 5]);
    expect(ages[1]).toEqual([6, 6]);
    expect(ages[12]).toEqual([17, 18]);
    expect(gradesOf([5, 6])).toEqual([0, 1]);
    expect(gradesOf([6, 8])).toEqual([1, 3]);
  });
});

describe("tapping grade chips", () => {
  it("starts on the grade tapped", () => {
    expect(toggleGrade(null, 2)).toEqual([7, 7]);
  });

  it("grows the run to reach a grade outside it", () => {
    expect(toggleGrade([7, 7], 4)).toEqual([7, 9]);
    expect(toggleGrade([7, 9], 0)).toEqual([5, 9]);
    expect(toggleGrade([7, 9], -1)).toEqual([4, 9]);
  });

  it("shrinks from either end, but never to nothing", () => {
    expect(toggleGrade([7, 9], 4)).toEqual([7, 8]);
    expect(toggleGrade([7, 9], 2)).toEqual([8, 9]);
    expect(toggleGrade([7, 7], 2)).toEqual([7, 7]);
  });

  it("starts again from a grade in the middle", () => {
    expect(toggleGrade([6, 10], 3)).toEqual([8, 8]);
  });
});
