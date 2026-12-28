import { expect, it, vi } from "vitest";
import { skill } from ".";
import { TOGETHER_RING } from "../kit";
import { renderActivity } from "../kit/testing";
import { matched, solved, turn } from "./cube";
import { drill, techniques } from "./internal/techniques";
import { describeMove, facelets } from "./internal/notation";
import { solveFullCube } from "./internal/fullSolver";
import { personalBests } from "../sdk/personalBests";
import { puzzleFor } from "./internal/tricks";
import * as solver from "./solver";

it("registers working controls and honours a quiet, button-only lesson", async () => {
  expect(skill.features.length).toBe(8);
  expect(skill.settingsSchema.length).toBe(8);
  const params = { ...skill.lessons[1].params, seed: "a" };
  const h = renderActivity(skill.activities.twist,{params, features:{
    machine_demo:false, audio_speech:false, sound_chimes:false, haptic_feedback:false, swipe_turns:false,
  }});
  try {
    await h.press("More");
    expect(h.screen.queryByRole("menuitem", {name:"Machine solve"})).toBeNull();
    expect(h.screen.getByRole("menuitem", {name:"How to play"})).toBeTruthy();
    expect(h.text()).not.toContain("Swipe edges");
    await h.press("Blue clockwise");
    for (const call of ["speech.say","haptics.tap","sound.play"]) expect(h.koda.count(call)).toBe(0);
  } finally { h.unmount(); }
  const active = renderActivity(skill.activities.twist,{params});
  try {
    await active.press("More");
    expect(active.screen.getByRole("menuitem", {name:"Machine solve"})).toBeTruthy();
    await active.press("Blue clockwise");
    expect(active.koda.count("haptics.tap")).toBeGreaterThan(0);
    expect(active.koda.count("sound.play")).toBeGreaterThan(0);
  } finally { active.unmount(); }
});

it("teaches positions with the expected preserved pieces", () => {
  const starts = techniques.map((_,i) => drill(i).moves.reduce(turn,solved));
  expect(starts.map(cube => facelets(cube).slice(0,9))).toEqual([
    "UUDUUDUDD","UUUUUUUUF","UUFUULBRU","RFUUUURRU","RUFUUUUUL","UUUUUUUUU",
  ]);
  for (const cube of starts.slice(2)) expect(facelets(cube).slice(27,36)).toBe("DDDDDDDDD");
  starts.forEach((cube,i) => expect(matched(drill(i).solution.reduce(turn,cube))).toBe(6));
});

// A seed whose first cross faces the usual way: blue in front, red on the right.
const SEED = Array.from({length:40},(_,i) => `s${i}`).find(s => puzzleFor({technique:0},1,s).solution.join() === "5,5,1,1")!;
const oneCube = { ...skill.lessons[4].params, question: { technique: 0, questionsPerRound: 1 }, seed: SEED };
it("guides the cross, allows a detour and restores the guide after undo", async () => {
  const h = renderActivity(skill.activities.twist,{params:oneCube,settings:{praiseMs:0}});
  try {
    expect(h.text()).not.toContain("Turn 1 of 4");
    await h.press("Guide me");
    await h.press("Red"); await h.press("Red clockwise");
    expect(h.text()).toContain("own route");
    await h.press("Undo");
    expect(h.text()).toContain("Turn 1 of 4");
    const glowing = () => h.screen.getAllByRole("button").filter(b => b.className.includes(TOGETHER_RING))
      .map(b => b.getAttribute("aria-label") ?? b.textContent);
    await h.press("Red"); expect(glowing()).toEqual(["Blue"]);
    await h.press("Blue"); expect(glowing()).toEqual(["Blue clockwise"]);
    for (const m of [5,5,1,1]) {
      const label = describeMove(m);
      await h.press(label.split(" ")[0]); await h.press(label);
    }
    expect(h.results).toHaveLength(1);
  } finally { h.unmount(); }
});

it("solves a 25-turn position using only sticker colours", () => {
  const cube = [2,-3,6,4,-1,4,-6,2,3,-1,5,3,2,-4,-6,-2,5,-1,3,6,1,4,-2,5,4].reduce(turn,solved);
  const result = solveFullCube(cube);
  expect(matched(result.path.reduce(turn,cube))).toBe(6);
}, 60000);

it.each(["race","speed","free"])("completes %s through the standard round", async mode => {
  const puzzles = vi.spyOn(solver,"machinePuzzle").mockReturnValue([1]);
  const h = renderActivity(skill.activities.challenge,{params:{mode}, settings:{praiseMs:0,raceTurnMs:3000}});
  try {
    if (mode === "race") {
      expect(h.text()).toContain("3.00 s per turn");
      await h.press("Start race");
    }
    if (mode === "speed") await h.press("Start timer");
    await h.press("Red"); await h.press("Red anticlockwise");
    expect(h.results).toHaveLength(1);
  } finally { h.unmount(); puzzles.mockRestore(); }
});

it("keeps only faster times and isolates learners and race lengths", () => {
  const a = personalBests("cube-play","test-a");
  const b = personalBests("cube-play","test-b");
  expect(a.record("speed-3",4500)).toBe(true);
  expect(a.record("speed-3",4600)).toBe(false);
  expect(a.record("speed-3",2400)).toBe(true);
  expect(a.read("speed-3")).toBe(2400);
  expect(a.read("speed-25")).toBeUndefined();
  expect(b.read("speed-3")).toBeUndefined();
});

it("counts a guided full solve as helped", async () => {
  const puzzles = vi.spyOn(solver,"machinePuzzle").mockReturnValue([1]);
  const h = renderActivity(skill.activities.challenge,{params:{mode:"free"}, settings:{praiseMs:0}});
  try {
    await h.press("Guide me");
    await h.press("Red"); await h.press("Red anticlockwise");
    expect(h.koda.count("learning.supportUsed")).toBe(1);
  } finally { h.unmount(); puzzles.mockRestore(); }
});
