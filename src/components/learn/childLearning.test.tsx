import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { ChildProgressCard, childStrengths, gradeLessons } from "./ChildLearning";
import type { SubjectCatalog } from "../../lib/subjects";

const catalog: SubjectCatalog = {
  subjects: [
    { id: "math", name: "Math" },
    { id: "thinking", name: "Thinking" },
    { id: "science", name: "Science" },
    { id: "reading", name: "Reading" },
  ],
  assignments: { addition: "math", counting: "math", sudoku: "thinking", science: "science", phonics: "reading" },
};
const done = (...skills: string[]) => skills.map((skillId) => ({ skillId }));

describe("Your strengths", () => {
  it("waits until two subjects have a finished lesson", () => {
    expect(childStrengths(done("addition", "counting"), catalog)).toEqual([]);
    expect(childStrengths([], catalog)).toEqual([]);
  });

  it("names the top three subjects, most finished first, ties in catalog order", () => {
    const top = childStrengths(done("science", "science", "science", "addition", "sudoku", "phonics", "counting"), catalog);
    expect(top.map((subject) => subject.id)).toEqual(["science", "math", "thinking"]);
  });

  it("leaves out lessons from skills with no subject", () => {
    expect(childStrengths(done("tangram", "addition", "sudoku"), catalog).map((s) => s.id)).toEqual(["math", "thinking"]);
  });
});

describe("Your progress", () => {
  it("welcomes a learner with nothing finished instead of showing 0%", () => {
    render(<ChildProgressCard completed={0} total={31} grade={1} strengths={[]} />);
    expect(screen.queryByText("0%")).toBeNull();
    expect(screen.getByText(/first lesson/i)).toBeTruthy();
  });

  it("shows the grade, the count and the ring", () => {
    render(<ChildProgressCard completed={3} total={10} grade={2} strengths={[]} />);
    expect(screen.getByText("Grade 2")).toBeTruthy();
    expect(screen.getByText("3 / 10 lessons")).toBeTruthy();
    expect(screen.getByRole("progressbar").getAttribute("aria-valuenow")).toBe("30");
  });

  it("opens a strength's subject when tapped", () => {
    const onOpenSubject = vi.fn();
    render(<ChildProgressCard completed={3} total={10} grade={2} strengths={catalog.subjects.slice(0, 2)} onOpenSubject={onOpenSubject} />);
    fireEvent.click(screen.getByRole("button", { name: "Thinking" }));
    expect(onOpenSubject).toHaveBeenCalledWith("thinking");
  });
});

describe("this grade's lessons", () => {
  const lesson = (ageBand?: [number, number]) => ({ ageBand });

  it("groups age bands by where they start: 6 is Grade 1, 7 is Grade 2", () => {
    const lessons = [lesson([6, 7]), lesson([6, 9]), lesson([7, 8]), lesson([5, 7]), lesson([8, 9])];
    expect(gradeLessons(lessons, 6)).toEqual({ grade: 1, lessons: [lessons[0], lessons[1], lessons[3]] });
    expect(gradeLessons(lessons, 7)).toEqual({ grade: 2, lessons: [lessons[2]] });
  });

  it("counts a lesson toward one grade only, however wide its band", () => {
    const lessons = [lesson([6, 12]), lesson([7, 9])];
    expect(gradeLessons(lessons, 8).lessons).toEqual([]);
    expect(gradeLessons(lessons, 7).lessons).toEqual([lessons[1]]);
  });

  it("counts all lessons until a grade is chosen", () => {
    const lessons = [lesson(undefined), lesson([6, 7])];
    expect(gradeLessons(lessons, 10)).toEqual({ grade: 5, lessons: [] });
    expect(gradeLessons(lessons, null)).toEqual({ grade: undefined, lessons });
    expect(gradeLessons(lessons, 10, 1)).toEqual({ grade: 1, lessons: [lessons[1]] });
    expect(gradeLessons([], 7).lessons).toEqual([]);
  });

  it("puts today's goal and Talent & Insights in the card, in place of the strength tiles", () => {
    const talent = [{ id: "subject:math", label: "Math", answered: 12, correctFirstTry: 11, percent: 92, sure: true }];
    render(<ChildProgressCard completed={3} total={10} grade={2} strengths={catalog.subjects.slice(0, 2)} talent={talent} goal={<p>Goal dots</p>} />);
    expect(screen.getByText("Goal dots")).toBeTruthy();
    expect(screen.getByText("Talent & Insights")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Thinking" })).toBeNull();
  });
});
