import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { skill } from ".";
import { renderActivity } from "../kit/testing/renderActivity";
import { teachingCue } from "../kit/round/teachingRules";
import { drawTasks } from "./internal/area";

const copy = {
  explanation: "Look at the pieces.", alternative: "Imagine tiles on the floor.",
  mistake: "Counts corners.", correction: "Count spaces instead.",
  demonstration: "Pick one triangle.\nCover one space.", encouragement: "You kept trying!",
};
const published = [{ id: "cover", en: copy, km: { ...copy, explanation: "មើលបំណែក។" } }];
const tasks = ["mediumCount", "largeCount"] as const;
const params = { tasks, seed: "steps", questionsPerRound: 2 };
const [first] = drawTasks(tasks, 2, params.seed);
const wrong = first.choices.find(c => c !== first.answer)!;
function area(loadGuidance: () => Promise<typeof published>, practice = false) {
  const lesson = { id: "measure-in-triangles", title: "Measure", levelNumber: 1, practice, loadGuidance };
  return renderActivity(skill.activities.area, { lesson, params: { ...params, practice } });
}

describe("published teaching in Tangram", () => {
  it("uses contextual hints, then steps, another method and a fresh independent question", async () => {
    const load = vi.fn(async () => published);
    const h = area(load);
    expect(load).not.toHaveBeenCalled();
    const retry = async () => { await h.press(wrong); await h.press(/try again/i); };
    await retry();
    expect(h.text()).toContain("A small hint");
    await retry();
    expect(h.text()).toContain(copy.correction);
    await retry();
    expect(h.text()).toContain("Pick one triangle.");
    await h.press("Next step");
    expect(h.text()).toContain("Cover one space.");
    expect(h.koda.count("learning.supportUsed")).toBe(3);
    await retry();
    expect(h.text()).toContain(copy.alternative);
    await h.press(first.answer);
    await h.press("Next");
    expect(h.text()).toContain("Your turn to try");
    expect(h.text()).toContain(copy.encouragement);
    expect(h.koda.count("learning.supportUsed")).toBe(4);
    expect(h.koda.count("learning.present")).toBe(2);
    expect(load).toHaveBeenCalledOnce();
  });

  it("uses rejected drops as cues without grading a wrong answer", async () => {
    const lesson = { id: "two-make-a-triangle", title: "Pieces", levelNumber: 1, loadGuidance: async () => published };
    const h = renderActivity(skill.activities.board, { lesson, params: { puzzles: ["pairSquare"] } });
    await h.press("small triangle 1");
    const surface = h.screen.getByRole("button", { name: "Tangram board" });
    // Leave the piece off the outline, then use the board's keyboard place action.
    for (let i = 0; i < 8; i++) fireEvent.keyDown(surface, { key: "ArrowLeft" });
    fireEvent.click(surface, { detail: 0 });
    await h.settle();
    expect(h.text()).toContain("A small hint");
    expect(h.koda.count("learning.answered")).toBe(0);
    expect(h.koda.count("learning.supportUsed")).toBe(1);
  });

  it.each(["practice", "offline", "unassigned"])("keeps the original round working when %s", async mode => {
    const load = vi.fn(async () => {
      if (mode === "offline") throw new Error("offline");
      return [];
    });
    const h = area(load, mode === "practice");
    await h.press(wrong);
    await h.press(/try again/i);
    expect(load).toHaveBeenCalledTimes(mode === "practice" ? 0 : 1);
    expect(h.koda.count("learning.supportUsed")).toBe(0);
    await h.press(first.answer);
    await h.press("Next");
    expect(h.koda.count("learning.present")).toBe(2);
  });

  it("rotates available methods and never uses an editor's mistake note as feedback", () => {
    const minimal = { ...copy, correction: "", demonstration: "", alternative: "" };
    const methods = [minimal, { ...copy, explanation: "Use a grid." }];
    expect(teachingCue(methods, 0, [], false)).toBeNull();
    expect(teachingCue(methods, 2, ["one", "two"], false)?.lines).toEqual(["two"]);
    expect(teachingCue(methods, 3, ["one", "two", "three"], false)?.lines).toEqual(["three"]);
    expect(teachingCue(methods, 4, [], false)?.lines).toEqual(["Use a grid."]);
    expect(teachingCue([], 1, [], false)).toBeNull();
  });
});
