import { expect, it } from "vitest";
import { fireEvent } from "@testing-library/react";
import { describeSkillContract, describeActivitySmoke, describeSkillLocales, renderActivity } from "../kit/testing";
import { skill } from ".";
import { matched, solved, swipe, turn } from "./cube";
import { describeMove } from "./internal/notation";
import { puzzleFor } from "./internal/tricks";

/** Open the "More" menu on the cube and choose from it. */
async function pickMore(h: ReturnType<typeof renderActivity>, name: string) {
  await h.press("More");
  fireEvent.click(h.screen.getByRole("menuitem", { name }));
  await h.settle();
}

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales("cube-play", { complete: ["km"], source: { dir: "src/skills/cube-play", helper: "tCube" } });

it("lists every spoken line for recording, in English and Khmer", () => {
  for (const lang of ["en","km"]) {
    const lines = skill.voiceLines!(lang);
    expect(lines.length).toBeGreaterThan(25);
    for (const {text,base} of lines) {
      expect(text).not.toMatch(/skills\.|undefined|\{\w+\}/);
      if (lang === "km") expect(text,base).toMatch(/[ក-៿]/);
    }
  }
});
it("asks at least twice, except in a full 25-turn solve", () => {
  for (const {id,params} of skill.lessons) {
    const q = (params as {question:{questionsPerRound:number; depth?:number}}).question;
    expect(q.questionsPerRound,id).toBeGreaterThanOrEqual(q.depth === 25 ? 1 : 2);
  }
});

it("moves an outer row and reverses every turn", () => {
  expect(swipe([2,0,3],0,-40,0,0)).toBe(1);
  expect(swipe([-2,0,3],0,-40,0,0)).toBe(-2);
  for (let m = 1; m <= 6; m++) {
    expect(turn(turn(solved,m),-m)).toEqual(solved);
    expect([m,m,m,m].reduce(turn,solved)).toEqual(solved);
    expect(matched(turn(solved,m))).toBe(2);
  }
});
it("scores only the completed cube", async () => {
  const h = renderActivity(skill.activities.twist, {params:{depth:1,questionsPerRound:1,seed:"a"},settings:{praiseMs:0}});
  const fix = describeMove(puzzleFor({depth:1},1,"a").solution[0]);
  await h.press("Purple"); await h.press("Purple clockwise");
  await h.press("Undo");
  expect(h.koda.count("learning.answered")).toBe(0);
  await h.press(fix.split(" ")[0]);
  await h.press(fix);
  expect(h.results).toHaveLength(1);
  h.unmount();
});

it("finishes mixed practice without hints", async () => {
  const h = renderActivity(skill.activities.twist, { params: { ...skill.lessons[3].params, seed: "a" } });
  expect(h.buttons()).not.toContain("Hint");
  for (const index of [1, 2, 3]) {
    const solution = puzzleFor({ practice: true }, index, "a").solution.map(describeMove);
    for (const label of solution) {
      await h.press(label.split(" ")[0]);
      await h.press(label);
    }
    await h.press(/^(next|finish|continue)$/i);
    await h.settle();
  }
  expect(h.results).toHaveLength(1);
  h.unmount();
}, 15000);

it("lets a learner watch and try a turn without changing their puzzle", async () => {
  const h = renderActivity(skill.activities.twist, { params: { depth: 2, seed: "a" } });
  try {
    await h.press("Blue clockwise");
    await pickMore(h, "How to play");
    expect(h.screen.getByRole("dialog").textContent).toContain("Watch the right column");
    await h.settle(1850);
    expect(h.screen.getByRole("dialog").textContent).toContain("One turn brought");
    await h.press("Try it");
    const demo = h.within(h.screen.getByRole("dialog"));
    fireEvent.click(demo.getByRole("button", {name:"Red"}));
    fireEvent.click(demo.getByRole("button", {name:"Red anticlockwise"}));
    expect(h.screen.getByRole("dialog").textContent).toContain("You did it!");
    await h.press("Play lesson");
    expect(h.text()).toContain("1 turn");
    expect(h.koda.count("learning.answered")).toBe(0);
  } finally {
    h.unmount();
  }
}, 10000);

it("finds shortest solutions from sticker positions alone", async () => {
  const {solveShortCube, machinePuzzle} = await import("./solver");
  expect(solveShortCube([1,5,-5,4].reduce(turn,solved))).toEqual([-4,-1]);
  for (let i=0; i<12; i++) {
    const mixed = machinePuzzle().reduce(turn,solved);
    const path = solveShortCube(mixed)!;
    expect(path.length).toBeLessThanOrEqual(6);
    expect(matched(path.reduce(turn,mixed))).toBe(6);
  }
});

it("times the machine and keeps its solve separate from the learner", async () => {
  const h = renderActivity(skill.activities.twist);
  try {
    await pickMore(h, "Machine solve");
    await h.press("Start solve");
    const demo = h.within(h.screen.getByRole("dialog"));
    await demo.findByText(/Solved! Playback/, {}, { timeout: 5000 });
    expect(demo.getByText(/Search .* ms/)).toBeTruthy();
    expect(demo.getByText("6/6 faces")).toBeTruthy();
    await h.press("Try this cube");
    expect(h.screen.getByRole("dialog").textContent).toContain("Your turn on the same scramble");
    await h.press(/close/i);
    expect(h.koda.count("learning.answered")).toBe(0);
  } finally {
    h.unmount();
  }
}, 10000);
