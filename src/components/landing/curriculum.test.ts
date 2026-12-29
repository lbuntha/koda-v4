import { expect, it } from "vitest";
import { browsingLessonGrade, getSkillLessons } from "../../curriculum";
import { getSkill } from "../../skills/registry";
import { CURRICULUM } from "./curriculum";

const viewer = { age: 99, showAllSkills: true, isDeveloper: false };

/* A number on the front page is a promise. When lessons are added, change it here too. */
it.each(Object.entries(CURRICULUM))("counts grade %s as it really is", (grade, subjects) => {
  const real = subjects.map(({ skill }) => {
    const lessons = getSkillLessons(skill, viewer);
    return [skill, getSkill(skill)?.manifest.grade === Number(grade)
      ? lessons.length
      : lessons.filter((lesson) => browsingLessonGrade(lesson) === Number(grade)).length];
  });
  expect(subjects.map(({ skill, lessons }) => [skill, lessons])).toEqual(real);
});
