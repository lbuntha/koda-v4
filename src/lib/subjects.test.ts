import { describe, expect, it } from "vitest";
import { SKILLS } from "../skills/registry";
import { DEFAULT_SUBJECTS, filedSubjects, parseSubjects, subjectForSkill, validateSubjects } from "./subjects";

describe("admin subject lookup", () => {
  it("groups the three math skills and classifies Observation on first use", () => {
    const catalog = parseSubjects(undefined);
    for (const id of ["counting", "addition", "subtraction"]) {
      expect(subjectForSkill(catalog, id)?.name).toBe("Math");
    }
    expect(subjectForSkill(catalog, "observation")?.name).toBe("Thinking Games");
  });
  it("keeps admin renames and assignments when reading the offline cache", () => {
    const catalog = parseSubjects(JSON.stringify({ subjects: [{ id: "math", name: "Mathematics" }], assignments: { observation: "math" } }));
    expect(subjectForSkill(catalog, "observation")?.name).toBe("Mathematics");
    expect(subjectForSkill(catalog, "counting")).toBeUndefined();
  });
  it("allows removing all subjects without resurrecting defaults", () => {
    expect(parseSubjects('{"subjects":[],"assignments":{}}').subjects).toEqual([]);
  });
  it("rejects duplicate names and dangling assignments", () => {
    expect(validateSubjects({ subjects: [{ id: "one", name: "Math" }, { id: "two", name: " math " }], assignments: {} })).toMatch(/unique/);
    expect(validateSubjects({ subjects: [], assignments: { counting: "math" } })).toMatch(/Reassign/);
  });
  it("recovers safely from a damaged offline cache", () => {
    for (const value of ["bad json", "null", '{"subjects":[null]}']) {
      expect(parseSubjects(value)).toEqual(DEFAULT_SUBJECTS);
    }
  });
});

describe("a saved list, completed", () => {
  const old = parseSubjects(JSON.stringify({
    subjects: [{ id: "math", name: "Math" }, { id: "thinking", name: "Thinking" }],
    assignments: { counting: "math", observation: "math" },
  }));
  it("ships every game in Thinking Games", () => {
    const games = SKILLS.filter(({ manifest }) => manifest.game).map(({ manifest }) => manifest.id);
    expect(games.filter((id) => DEFAULT_SUBJECTS.assignments[id] !== "thinking")).toEqual([]);
  });
  it("files what the owner never filed, and keeps what they did", () => {
    const filed = filedSubjects(old);
    expect(subjectForSkill(filed, "category-sort")?.name).toBe("Thinking Games");
    expect(subjectForSkill(filed, "grade3-english")?.name).toBe("English");
    expect(filed.assignments.observation).toBe("math");
    expect(validateSubjects(filed)).toBeNull();
    expect(filedSubjects(filed)).toEqual(filed);
  });
  it("keeps the owner's own name, and reuses a subject of the same name", () => {
    const filed = filedSubjects({ subjects: [{ id: "thinking", name: "Brain time" }, { id: "subject-1", name: "science" }], assignments: {} });
    expect(subjectForSkill(filed, "sudoku")?.name).toBe("Brain time");
    expect(filed.assignments["grade1-science"]).toBe("subject-1");
    expect(validateSubjects(filed)).toBeNull();
  });
});
