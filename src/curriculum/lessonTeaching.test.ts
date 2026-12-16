import { describe, expect, it } from "vitest";
import type { Lesson } from "../skills/types";
import { lessonTeaching, teachingIssues } from "./lessonTeaching";

const play = {
  audioPrompt: "Make ten.",
  kidTip: "Look for empty spaces.",
  targetObjective: "Find the missing addend.",
  stepByStep: ["Fill the frame.", "Count the pieces you added."],
};
const lesson: Lesson = {
  id: "fill-ten", title: "Make ten", concept: "Number bonds",
  activity: "addition/frames", params: { question: {}, play },
};

describe("lesson teaching contract", () => {
  it("accepts inherited and explicit strategies without rewriting the lesson", () => {
    const explicit: Lesson = { ...lesson, teaching: { strategyId: "lesson-steps" } };
    expect(teachingIssues(lesson)).toEqual([]);
    expect(teachingIssues(explicit)).toEqual([]);
    expect(lessonTeaching(lesson)).toEqual(lessonTeaching(explicit));
    expect(lessonTeaching(lesson)).toMatchObject({ objective: play.targetObjective });
    expect(lesson.teaching).toBeUndefined();
  });

  it.each([["tangram/board", "piece-placement"], ["tangram/area", "area-units"]])(
    "uses contextual teaching for %s", (activity, strategyId) => {
      const puzzle = { ...lesson, activity, params: { question: {}, play: { audioPrompt: "Fill the gap." } } };
      expect(teachingIssues(puzzle)).toEqual([]);
      expect(lessonTeaching(puzzle)).toMatchObject({ strategyId, objective: puzzle.concept });
    },
  );

  it("keeps practice independent even with old prompt placeholders", () => {
    const practice = { ...lesson, params: { question: { practice: true }, play: { kidTip: "" } } };
    expect(lessonTeaching(practice)).toEqual({ mode: "practice" });
    expect(teachingIssues(practice)).toEqual([]);
    expect(teachingIssues({ ...practice, teaching: { strategyId: "lesson-steps" } })).toHaveLength(1);
  });

  it("reports incompatible strategies, bad references and malformed copy together", () => {
    const issues = teachingIssues({
      ...lesson, activity: "addition/frames/extra", teaching: { strategyId: "area-units" },
      params: { question: { practice: "false" }, play: {
        audioPrompt: " ", kidTip: 1, stepByStep: ["ok", ""], prompts: { next: null },
      } },
    });
    for (const field of ["activity", "strategyId", "practice", "audioPrompt", "targetObjective", "kidTip", "stepByStep", "prompts"]) {
      expect(issues.join("\n")).toContain(field);
    }
  });
});
