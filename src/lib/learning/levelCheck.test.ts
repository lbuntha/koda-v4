import { afterEach, expect, it, vi } from "vitest";
import { browsingLessonGrade } from "../../curriculum";
import type { Viewer } from "../../skills/viewer";
import { levelCheckFor } from "./levelCheck";
import { nextProbe, placedAt, recordProbe, startPlacement } from "./placement";

const paid = vi.hoisted(() => ({ from: Infinity }));
vi.mock("../premiumLessons", () => ({
  premiumLocked: ({ skillId, levelNumber }: { skillId: string; levelNumber: number }) =>
    skillId === "addition" && levelNumber >= paid.from,
}));
afterEach(() => void (paid.from = Infinity));

const viewer: Viewer = { age: 99, isDeveloper: false, showAllSkills: true };

it("asks nothing in Grade 1", () => expect(levelCheckFor(1, viewer)).toBeNull());

it.each([[2, "addition"], [3, "multiplication"], [4, "division"], [5, "fractions"], [6, "fractions"]] as const)(
  "asks a Grade %i child from their own grade in %s, and never goes above it",
  (grade, skillId) => {
    const check = levelCheckFor(grade, viewer)!;
    expect(check.skillId).toBe(skillId);
    expect(browsingLessonGrade(check.lessons[check.first])).toBe(grade);
    expect(check.lessons.every((lesson) => browsingLessonGrade(lesson)! <= grade)).toBe(true);

    const run = (knows: boolean) => {
      let state = startPlacement(check.lessons.length, check.first);
      expect(nextProbe(state)).toBe(check.first);
      for (let at = nextProbe(state); at !== null; at = nextProbe(state)) state = recordProbe(state, at, knows);
      return placedAt(state);
    };
    expect(run(true)).toBeGreaterThan(check.first);
    expect(run(false)).toBeLessThan(Math.max(1, check.first));
  },
);

it("asks from another skill when the plan leaves too few lessons open", () => {
  paid.from = 26;
  expect(levelCheckFor(2, viewer)!.skillId).toBe("subtraction");
});
