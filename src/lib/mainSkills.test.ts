import { beforeEach, describe, expect, it } from "vitest";
import { browsingLessonGrade, getSkillLessons, type LearningGrade } from "../curriculum";
import { dailyLessonChoices } from "../curriculum/dailyLessons";
import { SKILLS } from "../skills/registry";
import { levelCheckFor } from "./learning/levelCheck";
import { savePlacement } from "./learning/placement";
import { firstLesson, lessonsFor, mainSkills, prioritySkills } from "./mainSkills";
import { buildSkillCatalog, isMainFor } from "./skillCatalog";
import { starterSkills } from "./starterSkills";
import { DEFAULT_SUBJECTS } from "./subjects";

const viewer = { age: 99, showAllSkills: true, isDeveloper: false };
const skills = buildSkillCatalog(SKILLS.map(({ manifest }) => ({
  id: manifest.id, name: manifest.name, description: "", tagline: "", category: manifest.audience.category, status: "published" as const,
  grade: manifest.grade, mainGrades: manifest.mainGrades, game: manifest.game, lessons: getSkillLessons(manifest.id, viewer),
})), {});
const mainsOf = (grade: number) => mainSkills(skills, grade, DEFAULT_SUBJECTS);
const byRef = new Map(skills.flatMap((s) => s.lessons).map((l) => [l.ref, l]));
const planFor = (grade: number, completedLevels: Record<number, number> = {}, first?: string) => dailyLessonChoices({
  learner: "dara", viewer, learnerAge: grade + 5, byRef, completedLevels, grade, history: [],
  gradeSkills: new Set(skills.filter((s) => isMainFor(s, grade)).map((s) => s.id)),
  preferredSkills: prioritySkills(first ? [first] : [], skills, DEFAULT_SUBJECTS),
  startable: () => true,
}).forward.map((ref) => byRef.get(ref)!);

beforeEach(() => localStorage.clear());

describe("a grade's main subjects", () => {
  it.each([-1, 0, 1, 2, 3, 4, 5, 6])("grade %i has at least three, each with lessons of that grade", (grade) => {
    const mains = mainsOf(grade);
    expect(mains.length).toBeGreaterThanOrEqual(3);
    for (const skill of mains) expect(lessonsFor(skill, grade).length, skill.id).toBeGreaterThan(5);
    expect(mains.some((skill) => skill.game)).toBe(false);
  });

  it.each([2, 3, 4, 5, 6] as LearningGrade[])("grade %i leads with the skill its level check asks about", (grade) => {
    expect(mainsOf(grade)[0].id).toBe(levelCheckFor(grade, viewer)!.skillId);
  });

  it("starts a new child on the first one the parent was shown", () => {
    for (const grade of [-1, 0, 1, 2, 3, 4, 5, 6]) {
      const order = mainsOf(grade).map((s) => s.id);
      expect(starterSkills(skills, { grade, age: grade + 5, order, canStart: () => true })[0].id).toBe(order[0]);
    }
  });

  it("checks the level in the math a parent chose, and not at all for science", () => {
    expect(levelCheckFor(4, viewer, "fractions")!.skillId).toBe("fractions");
    expect(levelCheckFor(2, viewer, "science")).toBeNull();
  });
});

describe("today's plan in a main subject", () => {
  it.each([1, 2, 3, 4, 5, 6])("begins grade %i at its own grade in every one of them", (grade) => {
    const lessons = planFor(grade);
    for (const skill of mainsOf(grade)) {
      expect(lessons.find((l) => l.skillId === skill.id)?.ref, skill.id).toBe(firstLesson(skill, grade).ref);
    }
  });

  it("goes on from a level check, above or below the grade", () => {
    const early = getSkillLessons("division", viewer)[2];
    savePlacement("division", early.levelNumber, "dara");
    savePlacement("division", early.levelNumber);
    expect(planFor(4).find((l) => l.skillId === "division")?.ref).toBe(early.ref);
  });

  it("skips nothing for a child already on their way through the skill", () => {
    const lessons = getSkillLessons("division", viewer);
    expect(browsingLessonGrade(lessons[0])).toBeLessThan(4);
    expect(planFor(4, { [lessons[0].levelNumber]: 3 }).find((l) => l.skillId === "division")!.levelNumber)
      .toBeLessThan(firstLesson(skills.find((s) => s.id === "division")!, 4).levelNumber);
  });

  it("leads with what the parent put first, then the one with less done", () => {
    expect(planFor(4, {}, "fractions")[0].skillId).toBe("fractions");
    expect(planFor(0, {}, "science")[0].skillId).toBe("kindergarten-science");
    const math = getSkillLessons("kindergarten-math", viewer).slice(0, 2);
    const next = planFor(0, Object.fromEntries(math.map((l) => [l.levelNumber, 3])))[0].skillId;
    expect(next).not.toBe("kindergarten-math");
  });
});
