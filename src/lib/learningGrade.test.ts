import { beforeEach, describe, expect, it } from "vitest";
import { KINDERGARTEN, PRE_K } from "./grades";
import { readLearningGrade, saveLearningGrade } from "./learningGrade";
import { storageKeyFor } from "./sync/kinds";

const key = storageKeyFor("learningGrade", "l_mia")!;

describe("a child's saved grade", () => {
  beforeEach(() => localStorage.clear());

  it("reads a 0 saved before Kindergarten was a grade as Pre-K", () => {
    localStorage.setItem(key, JSON.stringify({ grade: 0 }));
    expect(readLearningGrade("l_mia")).toBe(PRE_K);
    localStorage.setItem(key, JSON.stringify({ grade: 3 }));
    expect(readLearningGrade("l_mia")).toBe(3);
  });

  it("keeps Kindergarten, Pre-K and no choice as they were saved", () => {
    for (const grade of [KINDERGARTEN, PRE_K, 1, null] as const) {
      saveLearningGrade("l_mia", grade);
      expect(readLearningGrade("l_mia")).toBe(grade);
    }
  });
});
