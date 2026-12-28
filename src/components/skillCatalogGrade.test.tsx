import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { getSkillLessons, lessonGrade, type LearningGrade } from "../curriculum";
import { buildSkillCatalog } from "../lib/skillCatalog";
import { SkillCatalogPage } from "./SkillCatalogPage";

const viewer = { age: 6, showAllSkills: false, isDeveloper: false };
const lessons = getSkillLessons("reverse-math", { ...viewer, showAllSkills: true });
const gradeOne = lessons.find((lesson) => lessonGrade(lesson) === 1)!;
const gradeSix = lessons.find((lesson) => lessonGrade(lesson) === 6)!;
const progress = { [gradeOne.levelNumber]: 3 };

vi.mock("../lib/useSkillCatalog", () => ({
  useSkillCatalog: () => ({
    skills: buildSkillCatalog([{
      id: "reverse-math",
      name: "Reverse Math",
      description: "",
      tagline: "",
      category: "core",
      status: "published",
      lessons: [gradeOne, gradeSix],
    }], progress),
    viewer,
  }),
}));

vi.mock("../lib/skillRegistrationApi", () => ({
  useSkillRegistrations: () => ({ registeredIds: new Set(["reverse-math"]), register: vi.fn() }),
}));

it("lets a learner with no suggested grade browse Grade 6, explicitly save it, and return to Grade 1", () => {
  const open = vi.fn();
  const save = vi.fn();
  function Catalog() {
    const [grade, setGrade] = useState<LearningGrade | null>(null);
    return <SkillCatalogPage activeLevelNumber={gradeOne.levelNumber} completedLevels={progress}
      grade={grade} onGradeChange={setGrade} onSaveGrade={save} onSelectSkill={open} subject={null} />;
  }

  render(<Catalog />);
  expect(screen.getByRole("radio", { name: "All grades" }).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(screen.getByRole("radio", { name: "Grade 6" }));
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /start here.*reverse math/i }));
  expect(open).toHaveBeenCalledWith("reverse-math", 6);
  fireEvent.click(screen.getByRole("button", { name: "Set as my learning grade" }));
  expect(save).toHaveBeenCalledWith(6);
  // Grade 1 is finished, so it is a picture to open again rather than the next thing to do.
  fireEvent.click(screen.getByRole("radio", { name: "Grade 1" }));
  expect(screen.queryByRole("button", { name: /start here/i })).toBeNull();
  expect(screen.getByRole("button", { name: /reverse math/i })).toBeTruthy();
});
