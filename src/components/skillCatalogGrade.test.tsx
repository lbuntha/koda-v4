import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { getSkillLessons, lessonGrade, type LearningGrade } from "../curriculum";
import { buildSkillCatalog } from "../lib/skillCatalog";
import { LearnPickContext } from "./learn/LearnTiles";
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

it("lets a learner with no suggested grade look at Grade 6, save it, and open its skills", () => {
  const open = vi.fn();
  const save = vi.fn();
  function Catalog() {
    const [grade, setGrade] = useState<LearningGrade | null>(null);
    const [subject, setSubject] = useState<string | null>(null);
    return (
      <LearnPickContext.Provider value={(pick) => setSubject(pick.startsWith("subject:") ? pick.slice("subject:".length) : null)}>
        <SkillCatalogPage completedLevels={progress} grade={grade} onGradeChange={setGrade} onSaveGrade={save} onSelectSkill={open}
          onStartLesson={vi.fn()} subject={subject} category={null} onCategory={vi.fn()} />
      </LearnPickContext.Provider>
    );
  }

  render(<Catalog />);
  expect(screen.getByRole("heading", { name: "All grades" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Change grade" }));
  expect(screen.getByRole("radio", { name: "All grades" }).getAttribute("aria-checked")).toBe("true");
  fireEvent.click(screen.getByRole("radio", { name: "Grade 6" }));
  expect(screen.getByRole("heading", { name: "Grade 6" })).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Set as my learning grade" }));
  expect(save).toHaveBeenCalledWith(6);
  // The subject says how much is inside, and its skill opens with this grade.
  fireEvent.click(screen.getByRole("button", { name: /^Math ?1 lesson/ }));
  fireEvent.click(screen.getByRole("button", { name: /reverse math/i }));
  expect(open).toHaveBeenCalledWith("reverse-math", 6);
  fireEvent.click(screen.getByRole("button", { name: "Discovery" }));
  expect(screen.getByRole("heading", { name: "Grade 6" })).toBeTruthy();
});
