import { afterEach, expect, it, vi } from "vitest";
import { browsingLessonGrade } from "../../curriculum";
import type { Viewer } from "../../skills/viewer";
import { levelCheckFor } from "./levelCheck";
import { nextProbe, placedAt, recordProbe, startPlacement } from "./placement";

const paid = vi.hoisted(() => ({ from: Infinity }));
vi.mock("../premiumLessons", () => ({
  premiumLocked: ({ skillId, levelNumber }: { skillId: string; levelNumber: number }) =>
    skillId === "fractions" && levelNumber >= paid.from,
}));
afterEach(() => void (paid.from = Infinity));

const viewer: Viewer = { age: 99, isDeveloper: false, showAllSkills: true };

it.each([1, 2, 3] as const)("asks nothing in Grade %i, which has a course of its own", (grade) => expect(levelCheckFor(grade, viewer)).toBeNull());

it.each([[4, "division"], [5, "fractions"], [6, "fractions"]] as const)(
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
  paid.from = 1;
  expect(levelCheckFor(5, viewer)!.skillId).toBe("division");
});
