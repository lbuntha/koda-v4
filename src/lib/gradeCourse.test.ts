import { describe, expect, it } from "vitest";
import { getCourseUnits, getSkillLessons, type ResolvedLesson } from "../curriculum";
import { recommendNow } from "./learning/recommend";
import { buildCatalog } from "../skills/catalog";
import { SKILLS } from "../skills/registry";
import { courseCategories, currentCategory, gameShelves, gradePlaces, tally } from "./gradeCourse";
import { buildSkillCatalog } from "./skillCatalog";
import { DEFAULT_SUBJECTS } from "./subjects";

const viewer = { age: 99, showAllSkills: true, isDeveloper: false };
const skills = buildSkillCatalog(SKILLS.map(({ manifest }) => ({
  id: manifest.id, name: manifest.name, description: "", tagline: "", category: manifest.category, status: "published" as const,
  grade: manifest.grade, game: manifest.game, lessons: getSkillLessons(manifest.id, viewer),
})), {});
const ids = (list: { id: string }[]) => list.map((s) => s.id);

describe("a grade's places", () => {
  it("puts the grade's own courses first and skills for several grades under them", () => {
    const { subjects, games, rest } = gradePlaces(skills, DEFAULT_SUBJECTS, 0, {});
    expect(ids(subjects).sort()).toEqual(["english", "math", "science", "social-studies"]);
    const math = subjects.find((s) => s.id === "math")!;
    expect(ids(math.course)).toEqual(["kindergarten-math"]);
    expect(ids(math.more)).toContain("counting");
    expect(ids(games)).toContain("sudoku");
    expect(ids([...math.more, ...rest])).not.toContain("prek-math");
  });

  it("loses no skill when every grade is shown", () => {
    const { subjects, games, rest } = gradePlaces(skills, DEFAULT_SUBJECTS, null, {});
    expect([...ids(subjects.flatMap((s) => [...s.course, ...s.more])), ...ids(games), ...ids(rest)].sort()).toEqual(ids(skills).sort());
  });

  it("files a new course by itself when the owner's subjects do not know it yet", () => {
    const old = { subjects: [{ id: "math", name: "Math" }], assignments: { counting: "math" } };
    expect(ids(gradePlaces(skills, old, 0, {}).subjects)).toContain("english");
  });
});

describe("categories", () => {
  const categories = courseCategories(getCourseUnits(viewer), "kindergarten-math");
  const finish = (lessons: ResolvedLesson[]) => Object.fromEntries(lessons.map((l) => [l.levelNumber, 3]));

  it("cuts the course into its units, each with its practice at the end", () => {
    expect(categories).toHaveLength(10);
    expect(categories[0].name).toBe("Number Detectives");
    expect(categories.flatMap((c) => c.lessons)).toHaveLength(getSkillLessons("kindergarten-math", viewer).length);
    expect(tally(categories[0].lessons, {}).questions).toBeGreaterThan(categories[0].lessons.length);
  });

  it("goes on from the one already started, then the first not finished", () => {
    expect(currentCategory(categories, {})).toBe(categories[0].id);
    expect(currentCategory(categories, finish(categories[2].lessons.slice(0, 1)))).toBe(categories[2].id);
    expect(currentCategory(categories, finish(categories[0].lessons))).toBe(categories[1].id);
  });
});

it("suggests the grade's own courses before skills that span grades", () => {
  const catalog = buildCatalog(viewer);
  const gradeSkills = new Set(skills.filter((s) => s.grade === 0).map((s) => s.id));
  const picks = recommendNow(catalog, { gradeSkills, learnerAge: 5, limit: 4 });
  expect(picks.map((p) => p.lesson.skillId).sort()).toEqual([...gradeSkills].sort());
});

describe("Thinking Games", () => {
  it("puts every game on one shelf, and none under a subject", () => {
    const { games } = gradePlaces(skills, DEFAULT_SUBJECTS, null, {}), shelves = gameShelves(games);
    expect(shelves.map((s) => s.kind)).toEqual(["logic", "numbers", "shapes"]);
    expect(shelves.flatMap((s) => ids(s.games)).sort()).toEqual(ids(games).sort());
    expect(ids(games)).toEqual(expect.arrayContaining(["sudoku", "tile-match", "observation"]));
    for (const shelf of shelves) expect(shelf.games.length, shelf.kind).toBeGreaterThan(2);
  });
  it("follows the owner who files a game under another subject", () => {
    const moved = { ...DEFAULT_SUBJECTS, assignments: { ...DEFAULT_SUBJECTS.assignments, "cross-math": "math" } };
    const { subjects, games } = gradePlaces(skills, moved, null, {});
    expect(ids(games)).not.toContain("cross-math");
    expect(ids(subjects.find((s) => s.id === "math")!.more)).toContain("cross-math");
  });
  it("leaves out a shelf with nothing for the grade", () => {
    expect(gameShelves(skills.filter((s) => s.id === "sudoku")).map((s) => s.kind)).toEqual(["logic"]);
  });
});
