import { describe, expect, it } from "vitest";
import { buildCatalog } from "../skills/catalog";
import { SKILLS } from "../skills/registry";
import { recommendNow } from "../lib/learning/recommend";
import { browsingLessonGrade, getCourseLessons, getSkillLessons } from "./index";

/** A child, with the drafts on show so every course is looked at. */
const child = { age: 8, isDeveloper: true, showAllSkills: false };
const owner = { age: 99, isDeveloper: false, showAllSkills: true };

describe("older skills whose work moved into the grade courses", () => {
  it.each(["counting", "addition", "subtraction"])("offers no %s lesson to a child, and every one to the owner", (skill) => {
    expect(getSkillLessons(skill, child)).toEqual([]);
    expect(getSkillLessons(skill, owner).length).toBeGreaterThan(19);
  });

  it.each(["multiplication", "division", "fractions"])("offers %s from Grade 4 only", (skill) => {
    const grades = getSkillLessons(skill, child).map(browsingLessonGrade);
    expect(grades.length).toBeGreaterThan(12);
    expect(Math.min(...grades.map(Number))).toBe(4);
  });

  it("leaves a grade out only when that grade has its own Math course", () => {
    const covered = new Set(SKILLS.filter((s) => s.manifest.id.endsWith("-math")).map((s) => s.manifest.grade));
    for (const { manifest, lessons } of SKILLS) {
      if (!manifest.offeredIn) continue;
      const dropped = new Set(lessons.map(browsingLessonGrade).filter((g) => !manifest.offeredIn!.includes(Number(g))));
      for (const grade of dropped) expect(covered.has(grade), `${manifest.id} G${grade}`).toBe(true);
    }
  });

  it("keeps every lesson's number, so saved stars stay on their own lesson", () => {
    const numbers = new Map(getCourseLessons(owner).map((l) => [l.ref, l.levelNumber]));
    for (const lesson of getCourseLessons(child)) expect(lesson.levelNumber).toBe(numbers.get(lesson.ref));
  });

  it("lets nothing wait for a concept no child can be taught", () => {
    const catalog = buildCatalog(child);
    const taught = new Set(getCourseLessons(child).map((l) => l.conceptKey));
    expect(catalog.lessons.flatMap((l) => l.requires).filter((key) => !taught.has(key))).toEqual([]);
    expect(recommendNow(catalog, { learnerAge: 8, limit: 4 }).length).toBe(4);
  });
});
