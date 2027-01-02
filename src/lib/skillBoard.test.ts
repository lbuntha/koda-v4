import { describe, expect, it } from "vitest";
import { filterBoard, groupBoard, NO_FILTER, sortBoard, type BoardSkill } from "./skillBoard";

const skill = (id: string, more: Partial<BoardSkill> = {}): BoardSkill => ({
  id, title: id, about: "", subjectId: "math", published: false, ages: [5, 9], lessons: 10, publishedAt: 0, ...more,
});
const all = [
  skill("Math Builders · Grade 2", { grade: 2, lessons: 161 }),
  skill("Math Builders · Grade 1", { grade: 1, published: true, publishedAt: 5, learners: 1 }),
  skill("Sudoku", { subjectId: "thinking", game: "logic", about: "Thinking Games Puzzles", span: [0, 6], published: true, publishedAt: 9, learners: 8 }),
  skill("Division", { span: [2, 6] }),
];
const ids = (list: readonly BoardSkill[]) => list.map((s) => s.id);

describe("the Skills board", () => {
  it("finds by every word typed, in the name or what it is about", () => {
    expect(ids(filterBoard(all, { ...NO_FILTER, query: "math 2" }))).toEqual(["Math Builders · Grade 2"]);
    expect(ids(filterBoard(all, { ...NO_FILTER, query: " PUZZLES " }))).toEqual(["Sudoku"]);
  });
  it("keeps one grade's course in its grade, and a wider skill in each grade it covers", () => {
    expect(ids(filterBoard(all, { ...NO_FILTER, grade: 2 }))).toEqual(["Math Builders · Grade 2", "Sudoku", "Division"]);
    expect(ids(filterBoard(all, { ...NO_FILTER, grade: 1 }))).toEqual(["Math Builders · Grade 1", "Sudoku"]);
  });
  it("filters by status and subject together", () => {
    expect(ids(filterBoard(all, { ...NO_FILTER, status: "draft", subject: "math" }))).toEqual(["Math Builders · Grade 2", "Division"]);
  });
  it("sorts by the figure asked for, then by name", () => {
    expect(ids(sortBoard(all, "learners")).slice(0, 2)).toEqual(["Sudoku", "Math Builders · Grade 1"]);
    expect(ids(sortBoard(all, "newest"))[0]).toBe("Sudoku");
    expect(ids(sortBoard(all, "name"))).toEqual(["Division", "Math Builders · Grade 1", "Math Builders · Grade 2", "Sudoku"]);
  });
  it("groups in the owner's order, many-grade skills last, drafts first", () => {
    expect(groupBoard(all, "subject", ["thinking", "math"]).map((g) => g.key)).toEqual(["thinking", "math"]);
    expect(groupBoard(all, "grade", []).map((g) => g.key)).toEqual(["1", "2", "several"]);
    expect(groupBoard(all, "status", []).map((g) => g.key)).toEqual(["draft", "published"]);
  });
});
