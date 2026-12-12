import { describe, expect, it } from "vitest";
import { visualTwin } from "./visualTwin";

const lesson = (skillId: string, id: string, levelNumber: number) => ({ skillId, id, levelNumber, ref: `${skillId}/${id}` });

describe("visualTwin", () => {
  const course = [lesson("counting", "count-in-a-row", 1), lesson("counting", "count-scattered-objects", 2), lesson("counting-adventure", "count-in-a-row", 900)];

  it("finds the 3D lesson with the same id in the twin skill", () => {
    expect(visualTwin(course[0], course)?.levelNumber).toBe(900);
  });

  it("has none for a lesson not built in 3D yet, or for a skill with no twin", () => {
    expect(visualTwin(course[1], course)).toBeUndefined();
    expect(visualTwin(lesson("addition", "count-in-a-row", 5), course)).toBeUndefined();
  });

  it("does not point a 3D lesson at itself", () => {
    expect(visualTwin(course[2], course)).toBeUndefined();
  });
});

describe("lessonStarsByRef", () => {
  it("names each finished lesson's stars by skill/lesson", async () => {
    const { lessonStarsByRef } = await import("./visualTwin");
    const course = [lesson("counting", "count-in-a-row", 1), lesson("counting-adventure", "count-in-a-row", 900)];
    expect(lessonStarsByRef({ 900: 3, 7: 2 }, course)).toEqual({ "counting-adventure/count-in-a-row": 3 });
  });
});
