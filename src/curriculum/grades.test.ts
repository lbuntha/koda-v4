import { beforeEach, describe, expect, it } from "vitest";

import {
  getSkillLessons,
  gradeForAge,
  isUnlocked,
  lessonGrade,
  lessonGrades,
  lessonsInGrade,
  nextSkillLesson,
  pathPosition,
  rememberGrade,
  skillGrade,
} from "./index";
import type { Viewer } from "../skills/viewer";

/**
 * Graded skills (Wonder Lab): each grade is its own path a learner can pick.
 * It opens on the grade their age fits, every grade is open from day one, and
 * lesson numbers and "next lesson" stay inside the grade.
 */
const viewer: Viewer = { age: 8, isDeveloper: false, showAllSkills: true };
const science = getSkillLessons("science", viewer);
const byId = (id: string) => {
  const lesson = science.find((l) => l.id === id);
  if (!lesson) throw new Error(`no science lesson "${id}"`);
  return lesson;
};

beforeEach(() => localStorage.clear());

describe("grades", () => {
  it("reads the grade from the Cambodian curriculum tag", () => {
    expect(lessonGrade({ curricula: { KH: "G2" } })).toBe(2);
    expect(lessonGrade({ curricula: { GB: "Y2" } })).toBeUndefined();
    expect(lessonGrade({})).toBeUndefined();
  });

  it("only treats a skill as graded when it covers two grades or more", () => {
    expect(lessonGrades(science)).toEqual([1, 2]);
    expect(lessonGrades(getSkillLessons("measurement", viewer))).toEqual([]);
    expect(lessonGrades(science.filter((l) => lessonGrade(l) === 1))).toEqual([]);
  });

  it("opens on the grade the child's age fits", () => {
    expect(gradeForAge(science, 5)).toBe(1);
    expect(gradeForAge(science, 6)).toBe(1);
    expect(gradeForAge(science, 7)).toBe(2);
    expect(gradeForAge(science, 12)).toBe(2);
  });

  it("remembers the grade a learner picks", () => {
    expect(skillGrade("science", science, 8)).toBe(2);
    rememberGrade("science", 1);
    expect(skillGrade("science", science, 8)).toBe(1);
    expect(lessonsInGrade("science", science, 8).every((l) => lessonGrade(l) === 1)).toBe(true);
  });

  it("ignores a remembered grade the skill no longer has", () => {
    rememberGrade("science", 9);
    expect(skillGrade("science", science, 6)).toBe(1);
  });

  it("opens Grade 2 without any Grade 1 lesson played", () => {
    for (const id of ["solid-liquid-gas", "what-plants-need", "how-seeds-travel", "where-animals-live"]) {
      expect(isUnlocked(byId(id), {}, viewer, null), id).toBe(true);
    }
    // Inside a grade the order still holds.
    expect(isUnlocked(byId("what-is-it-like"), {}, viewer, null)).toBe(false);
  });

  it("numbers lessons and finds the next one inside the grade", () => {
    expect(pathPosition(byId("solid-liquid-gas"), viewer)).toEqual({ number: 1, total: 14 });
    expect(pathPosition(byId("living-or-not"), viewer)).toEqual({ number: 1, total: 15 });
    expect(nextSkillLesson(byId("rainy-and-dry-seasons"), viewer)).toBeUndefined();
    expect(nextSkillLesson(byId("practice-in-order"), viewer)).toBeUndefined();
  });

  it("leaves skills without grades as one path", () => {
    const measure = getSkillLessons("measurement", viewer);
    expect(lessonsInGrade("measurement", measure, 8)).toEqual(measure);
  });
});
