import { describe, expect, it } from "vitest";

import {
  getSkillLessons,
  getCourseLessons,
  getLessonByLevel,
  browsingLessonGrade,
  suggestedLearningGrade,
  gradeForAge,
  isUnlocked,
  lessonFitsGrade,
  lessonGrade,
  lessonGrades,
  lessonsInGrade,
  nextSkillLesson,
  pathPosition,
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

describe("grades", () => {
  it("reads the grade from the Cambodian curriculum tag", () => {
    expect(lessonGrade({ curricula: { KH: "G2" } })).toBe(2);
    expect(lessonGrade({ curricula: { GB: "Y2" } })).toBeUndefined();
    expect(lessonGrade({})).toBeUndefined();
  });

  it("suggests a grade only when the learner supplies a birth year", () => {
    expect(suggestedLearningGrade(null, 2026)).toBeNull();
    expect(suggestedLearningGrade(2020, 2026)).toBe(1);
    expect(suggestedLearningGrade(2020, 2027)).toBe(2);
    expect(suggestedLearningGrade(2010, 2026)).toBe(6);
  });

  it("uses the curriculum tag before falling back to the start of an age band", () => {
    expect(browsingLessonGrade({ curricula: { KH: "G6" }, ageBand: [5, 6] })).toBe(6);
    expect(browsingLessonGrade({ ageBand: [5, 6] })).toBe(1);
    expect(browsingLessonGrade({})).toBeUndefined();
  });

  it("Pre-K has its own lessons and the ones a 5-year-old can begin; Grade 1 loses nothing", () => {
    expect(suggestedLearningGrade(2021, 2026)).toBe(0);
    expect(browsingLessonGrade({ ageBand: [4, 5] })).toBe(0);
    expect(lessonFitsGrade({ ageBand: [4, 5] }, 1)).toBe(false);
    for (const grade of [0, 1]) expect(lessonFitsGrade({ ageBand: [5, 6] }, grade)).toBe(true);
    expect(lessonFitsGrade({ ageBand: [6, 7] }, 0)).toBe(false);
    expect(lessonFitsGrade({ curricula: { KH: "G1" }, ageBand: [5, 6] }, 0)).toBe(false);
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

  it("opens the saved learning grade when the skill offers it", () => {
    expect(skillGrade(science, 8)).toBe(2);
    expect(skillGrade(science, 8, 1)).toBe(1);
    expect(lessonsInGrade(science, 8, 1).every((l) => lessonGrade(l) === 1)).toBe(true);
  });

  it("falls back to the suggestion or first grade when needed", () => {
    expect(skillGrade(science, 7, 6)).toBe(2);
    expect(skillGrade(science, null, 6)).toBe(1);
  });

  it("loads and opens a published higher-grade lesson for a young learner", () => {
    const young = { age: 5, isDeveloper: false, showAllSkills: false };
    const older = { ...young, age: 10 };
    const higher = getCourseLessons(older).find((lesson) => browsingLessonGrade(lesson) === 4)!;
    expect(higher).toBeDefined();
    const opened = getLessonByLevel(higher.levelNumber, young)!;
    expect(opened?.ref).toBe(higher.ref);
    expect(isUnlocked(opened, {}, young, null)).toBe(true);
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
    expect(lessonsInGrade(measure, 8)).toEqual(measure);
  });
});
