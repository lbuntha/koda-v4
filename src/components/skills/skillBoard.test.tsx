import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import type { BoardSkill } from "../../lib/skillBoard";
import { SKILLS } from "../../skills/registry";
import { SkillBoard } from "./SkillBoard";

const row = (id: string, title: string, more: Partial<BoardSkill> = {}): BoardSkill => ({
  id, title, about: "", subjectId: "math", published: false, ages: [7, 8], lessons: 10, publishedAt: 0, ...more,
});
const rows = [
  row("grade1-math", "Math Builders · Grade 1", { grade: 1, published: true }),
  row("grade2-math", "Math Builders · Grade 2", { grade: 2 }),
  row("grade2-english", "English Builders · Grade 2", { grade: 2, subjectId: "english" }),
  row("sudoku", "Sudoku", { subjectId: "thinking", game: "logic", span: [0, 6], published: true }),
];
const subjects = [{ id: "math", name: "Math" }, { id: "english", name: "English" }, { id: "thinking", name: "Thinking Games" }];
const skillOf = (id: string) => ({ skill: SKILLS.find((s) => s.manifest.id === id)!, isOff: false });
const show = (canPublish = true, list = rows) => {
  const on = { onOpen: vi.fn(), onPublish: vi.fn(), onSubject: vi.fn() };
  render(<SkillBoard rows={list} subjects={subjects} skillOf={skillOf} canPublish={canPublish} busy={new Set()} {...on} />);
  return on;
};

beforeEach(() => localStorage.clear());

it("publishes a whole grade only after asking", () => {
  const { onPublish } = show();
  fireEvent.click(screen.getByRole("button", { name: "Publish 2 in Grade 2" }));
  expect(onPublish).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Publish" }));
  expect(onPublish).toHaveBeenCalledWith(["grade2-math", "grade2-english"], true);
});

it("opens a skill with the order on the page, for Previous and Next", () => {
  const { onOpen } = show();
  fireEvent.click(screen.getByRole("button", { name: "Math Builders · Grade 2" }));
  expect(onOpen).toHaveBeenCalledWith("grade2-math", ["grade1-math", "grade2-math", "grade2-english", "sudoku"]);
});

it("acts only on the picked skills still on screen", () => {
  const { onPublish } = show();
  fireEvent.click(screen.getByRole("tab", { name: "List" }));
  fireEvent.click(screen.getByLabelText("Select Math Builders · Grade 2"));
  fireEvent.click(screen.getByLabelText("Select English Builders · Grade 2"));
  expect(screen.getByText("2 selected")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Search skills"), { target: { value: "english" } });
  fireEvent.click(screen.getByRole("button", { name: "Publish 1" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Publish" }));
  expect(onPublish).toHaveBeenCalledWith(["grade2-english"], true);
});

it("switches one skill straight away from the list", () => {
  const { onPublish } = show();
  fireEvent.click(screen.getByRole("tab", { name: "List" }));
  fireEvent.click(screen.getByRole("switch", { name: "Publish Sudoku" }));
  expect(onPublish).toHaveBeenCalledWith(["sudoku"], false);
});

it("only shows, for someone who may not publish", () => {
  show(false);
  expect(screen.queryByRole("button", { name: /^Publish/ })).toBeNull();
  fireEvent.click(screen.getByRole("tab", { name: "List" }));
  expect(screen.queryByRole("switch")).toBeNull();
  expect(screen.queryByRole("checkbox")).toBeNull();
});

it("turns pages of twenty, keeps ticks between them, and goes back to the first for a new search", () => {
  const many = SKILLS.slice(0, 41).map((s, i) => row(s.manifest.id, `Skill ${i + 1}`));
  const { onOpen } = show(true, many);
  fireEvent.click(screen.getByRole("tab", { name: "List" }));
  expect(screen.getAllByRole("switch")).toHaveLength(20);
  expect(screen.getByText("1–20 of 41 skills")).toBeTruthy();
  fireEvent.click(screen.getByLabelText("Select Skill 1"));
  fireEvent.click(screen.getByRole("button", { name: "Last page" }));
  expect(screen.getAllByRole("switch")).toHaveLength(1);
  fireEvent.click(screen.getByLabelText("Select Skill 41"));
  expect(screen.getByText("2 selected")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /^Skill 41/ }));
  expect(onOpen.mock.calls[0][1]).toHaveLength(41);
  fireEvent.change(screen.getByLabelText("Search skills"), { target: { value: "skill" } });
  expect(screen.getByText("1–20 of 41 skills")).toBeTruthy();
});
