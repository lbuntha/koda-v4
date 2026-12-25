import { expect, it } from "vitest";
import { lessonsBySubject } from "./lessonsBySubject";

const course = [{ levelNumber: 1, skillId: "counting" }, { levelNumber: 2, skillId: "addition" }, { levelNumber: 3, skillId: "wonder-lab" }, { levelNumber: 4, skillId: "new-skill" }];
const assignments = { counting: "math", addition: "math", "wonder-lab": "science" };

it("counts each finished lesson once under its subject, and the parts add up to the whole", () => {
  const { total, bySubject, other } = lessonsBySubject({ 1: 3, 2: 1, 3: 2, 4: 1, 99: 2, 5: 0 }, course, assignments);
  expect(Object.fromEntries(bySubject)).toEqual({ math: 2, science: 1 });
  expect(other).toBe(2);
  expect(total).toBe(5);
});

it("is empty before the first lesson", () => {
  expect(lessonsBySubject({}, course, assignments)).toEqual({ total: 0, bySubject: new Map(), other: 0 });
});
