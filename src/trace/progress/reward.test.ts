import { describe, expect, it } from "vitest";
import { SCORING_DEFAULTS } from "../../lib/scoring";
import { defaultPlan } from "./ladder";
import { colourXp, paidSteps, stepXp } from "./reward";

const scoring = { ...SCORING_DEFAULTS, xpPerLevel: 40, twoStarShare: 0.7, oneStarShare: 0.4 };
const writing = defaultPlan({ kind: "letter" } as never);
const drawing = defaultPlan({ kind: "drawing" } as never);

describe("Trace pays one lesson per letter or picture", () => {
  it("counts the steps that pay", () => {
    expect(paidSteps(writing, false)).toBe(5);
    expect(paidSteps(drawing, false)).toBe(3);
    expect(paidSteps(drawing, true)).toBe(4);
  });

  it("a letter's steps add up to one lesson's XP at three stars", () => {
    const steps = paidSteps(writing, false);
    const total = ["up", "up", "up", "up", "canDo"].reduce((sum, e) => sum + stepXp(e as never, 3, null, scoring, steps), 0);
    expect(total).toBe(40);
    expect(stepXp("up", 2, null, scoring, steps)).toBe(6);
  });

  it("a traced and coloured picture adds up to one lesson", () => {
    const steps = paidSteps(drawing, true);
    const total = ["up", "up", "canDo"].reduce((sum, e) => sum + stepXp(e as never, 3, null, scoring, steps), 0) + colourXp(3, null, scoring, steps);
    expect(total).toBe(40);
    expect(colourXp(3, null, scoring, null)).toBe(20); // colour-only: a quick one, half a lesson
    expect(colourXp(2, null, scoring, null)).toBe(14);
  });

  it("a check-up is a small review share; a collection's own XP is per item", () => {
    expect(stepXp("rechecked", 3, null, scoring, 5)).toBe(10);
    expect(stepXp("learned", 3, null, scoring, 5)).toBe(10);
    expect(stepXp("up", 3, 60, scoring, 3)).toBe(20);
  });

  it("pays nothing for a try that passed no step, or a collection that pays none", () => {
    expect(stepXp("stay", 3, null, scoring, 5)).toBe(0);
    expect(stepXp("down", 1, null, scoring, 5)).toBe(0);
    expect(stepXp(null, 3, null, scoring, 5)).toBe(0);
    expect(stepXp("up", 0, null, scoring, 5)).toBe(0);
    expect(stepXp("up", 3, 0, scoring, 5)).toBe(0);
  });
});
