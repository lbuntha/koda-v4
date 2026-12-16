import { describe, expect, it } from "vitest";
import { actFor } from "./acts";
import type { Suggestion } from "./suggest";

const placeOf = (offer: string) => ({ plan: "desk", bed: "bed", wardrobe: "wardrobe", library: "door" } as Record<string, string>)[offer] ?? null;
const s = (need: Suggestion["need"], offer: string): Suggestion => ({ need, offer, values: {} });

describe("Koda acts out a suggestion", () => {
  it("waves for a return and cheers for progress without walking to another activity", () => {
    const idea = s("encouragement", "encourage");
    expect(actFor({ ...idea, values: { kind: "resume" } }, placeOf)).toEqual([{ kind: "wave" }]);
    expect(actFor({ ...idea, values: { kind: "improved" } }, placeOf)).toEqual([{ kind: "cheer" }]);
  });
  it("goes to the desk and points at study time and when the plan should be finished", () => {
    expect(actFor(s("studyTime", "plan"), placeOf)).toEqual([{ kind: "walk", to: "desk" }, { kind: "point" }]);
    expect(actFor(s("finishSoon", "plan"), placeOf)).toEqual([{ kind: "walk", to: "desk" }, { kind: "point" }]);
  });
  it("thinks first about mistakes", () => {
    expect(actFor(s("fixMistakes", "plan"), placeOf)).toEqual([{ kind: "think" }, { kind: "walk", to: "desk" }, { kind: "point" }]);
  });
  it("cheers and jumps when a goal is close", () => {
    expect(actFor(s("goalNear", "plan"), placeOf)).toEqual([{ kind: "cheer" }, { kind: "jump" }]);
  });
  it("stretches and goes to bed at bedtime; waves and goes to bed when time is up", () => {
    expect(actFor(s("bedtime", "bed"), placeOf)).toEqual([{ kind: "stretch" }, { kind: "walk", to: "bed" }]);
    expect(actFor(s("timesUp", "bed"), placeOf)).toEqual([{ kind: "wave" }, { kind: "walk", to: "bed" }]);
  });
  it("does nothing for a rest", () => {
    expect(actFor(s("rest", "play"), placeOf)).toEqual([]);
  });
  it("walks over and points at a fun idea or a liked topic's place", () => {
    expect(actFor(s("fun", "wardrobe"), placeOf)).toEqual([{ kind: "walk", to: "wardrobe" }, { kind: "point" }]);
    expect(actFor(s("interest", "library"), placeOf)).toEqual([{ kind: "walk", to: "door" }, { kind: "point" }]);
  });
  it("leaves out the walk when the place has nowhere for that offer", () => {
    expect(actFor(s("fun", "unknown"), placeOf)).toEqual([{ kind: "point" }]);
    expect(actFor(s("timesUp", "unknown"), placeOf)).toEqual([{ kind: "wave" }]);
  });
});

it("distinguishes effort, returning to finish and completing the day's plan", () => {
  const reaction = (kind: string) => actFor({ ...s("encouragement", "encourage"), values: { kind } }, placeOf);
  expect(reaction("supported")).toEqual([{ kind: "nod" }]);
  expect(reaction("returned")).toEqual([{ kind: "nod" }, { kind: "cheer" }]);
  expect(reaction("finished")).toEqual([{ kind: "cheer" }, { kind: "wave" }]);
});
