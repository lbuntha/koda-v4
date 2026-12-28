import { describe, expect, it } from "vitest";
import { skill } from ".";
import { matched, solved, turn } from "./cube";
import { describeMove } from "./internal/notation";
import { solveByLayers, stageOf } from "./internal/layers";
import { machinePuzzle } from "./solver";
import { homeCount, isDone, puzzleFor, type PuzzleSetup } from "./internal/tricks";
import { follow, movingPieces, piecesPercent, routePercent, tidy } from "./internal/progress";
import { renderActivity } from "../kit/testing";

const SEEDS = ["a", "b", "c", "race-seed", "k9", "2026", "xyz", "m1"];
const question = (id: string) => (skill.lessons.find((l) => l.id === id)!.params as { question: PuzzleSetup & { questionsPerRound: number } }).question;
const each = (id: string) => SEEDS.flatMap((seed) => {
  const q = question(id);
  return Array.from({ length: q.questionsPerRound }, (_, i) => ({ seed, index: i + 1, p: puzzleFor(q, i + 1, seed) }));
});
const TAUGHT = ["first-turn", "turn-pair", "cube-challenge", "practice-cube", "cross", "corners", "middle", "edges", "sune", "swap", "practice-layers"];

describe("every trick solves its own puzzle", () => {
  it.each(TAUGHT)("%s: finishes on the last turn, never before", (id) => {
    for (const { p, seed, index } of each(id)) {
      let cube = p.moves.reduce(turn, solved);
      expect(isDone(cube, p.goal), `${seed} ${index} starts unsolved`).toBe(false);
      p.solution.forEach((m, i) => {
        cube = turn(cube, m);
        expect(isDone(cube, p.goal), `${seed} ${index} turn ${i + 1}`).toBe(i === p.solution.length - 1);
      });
      expect(matched(cube)).toBe(6);
    }
  });

  it("deals the same cubes for one seed and others for another", () => {
    for (const id of TAUGHT) {
      const deal = (seed: string) => JSON.stringify(Array.from({ length: 3 }, (_, i) => puzzleFor(question(id), i + 1, seed).moves));
      expect(deal("a")).toBe(deal("a"));
      expect(new Set(SEEDS.map(deal)).size, id).toBeGreaterThan(1);
    }
  });

  it("asks three different cubes in a lesson", () => {
    for (const id of TAUGHT.slice(0, 10)) for (const seed of SEEDS) {
      const cubes = [1, 2, 3].map((i) => puzzleFor(question(id), i, seed).moves.join());
      expect(cubes[0]).not.toBe(cubes[1]);
      expect(cubes[1]).not.toBe(cubes[2]);
    }
  });
});

describe("the words are true", () => {
  it("one turn: the mixed stripes go around the face to turn", () => {
    for (const { p } of each("first-turn")) {
      expect(p.look).toHaveLength(12);
      expect(matched(p.moves.reduce(turn, solved))).toBe(2);
    }
  });
  it("two turns: 2/6 faces means the last turn was undone, and only that shows it", () => {
    for (const { p } of each("turn-pair")) {
      const cube = p.moves.reduce(turn, solved);
      const good = [1, 2, 3, 4, 5, 6].flatMap((f) => [f, -f]).filter((m) => matched(turn(cube, m)) === 2);
      expect(good).toEqual([p.solution[0]]);
    }
  });
  it("cross: any order of bringing edges up finishes it", () => {
    for (const { p } of each("cross")) {
      const [slide, ups] = [p.parts.filter((x) => x.name !== "up"), p.parts.filter((x) => x.name === "up")];
      const cube = [...slide, ...ups.slice().reverse()].flatMap((x) => x.moves).reduce(turn, p.moves.reduce(turn, solved));
      expect(isDone(cube, p.goal)).toBe(true);
      expect(homeCount(cube, p.goal!.count)).toBe(4);
    }
  });
  it("the last layers: what to look for is in sight, and stays the same side up", () => {
    for (const id of ["middle", "edges", "sune", "swap"]) for (const { p } of each(id)) {
      expect(p.view!.pitch).toBeGreaterThan(90);
      expect(p.look.length).toBeGreaterThan(0);
      const { pitch, yaw } = p.view!, rad = Math.PI / 180, cube = p.moves.reduce(turn, solved);
      const seen = p.look.filter((i) => {
        const [x, y, z] = cube[i].position.map((v) => Math.abs(v) === 3 ? Math.sign(v) : 0);
        const depth = -x * Math.sin(yaw * rad) + z * Math.cos(yaw * rad);
        return y * Math.sin(pitch * rad) + depth * Math.cos(pitch * rad) > .2;
      });
      expect(seen.length, id).toBeGreaterThan(0);
      if (id !== "middle") expect(seen, id).toEqual(p.look);
    }
  });
  it("corner: seven pieces are already home, and only the glowing one is not", () => {
    for (const { p } of each("corners")) {
      const cube = p.moves.reduce(turn, solved);
      expect(homeCount(cube, p.goal!.count)).toBe(7);
      expect(p.look).toHaveLength(3);
    }
  });
});

describe("help fades across the lesson", () => {
  const press = async (h: ReturnType<typeof renderActivity>, m: number) => {
    const label = describeMove(m);
    await h.press(label.split(" ")[0]);
    await h.press(label);
  };
  const glowing = () => document.querySelectorAll("[data-look=true]").length;

  it("shows the whole trick, then its parts, then nothing", async () => {
    const h = renderActivity(skill.activities.twist, { params: { ...skill.lessons[5].params, seed: "a" } });
    try {
      for (const index of [1, 2, 3]) {
        const p = puzzleFor(question("corners"), index, "a");
        expect(h.text().includes("Open, slide, close"), `tip ${index}`).toBe(index === 1);
        expect(!!h.screen.queryByRole("list", { name: "The parts of the trick" }), `parts ${index}`).toBe(index < 3);
        expect(glowing()).toBe(index < 3 ? 3 : 0);
        for (const m of p.solution) await press(h, m);
        expect(h.text()).toContain("Corner is home!");
        await h.press(/^(next|finish|continue)$/i);
        await h.settle();
      }
      expect(h.koda.count("learning.supportUsed")).toBe(0);
      expect(h.results).toHaveLength(1);
    } finally { h.unmount(); }
  }, 15000);

  it("names the part of the trick in the guide, and counts as help", async () => {
    const h = renderActivity(skill.activities.twist, { params: { ...skill.lessons[5].params, seed: "a" } });
    try {
      await h.press("Guide me");
      expect(h.text()).toContain("Turn 1 of 3");
      expect(document.querySelector('[aria-current="step"]')?.textContent).toContain("Open");
      expect(h.koda.count("learning.supportUsed")).toBe(1);
    } finally { h.unmount(); }
  });

  it("always shows the turns to work back from, in practice too", () => {
    for (const id of ["cube-challenge", "practice-cube"]) for (const { p } of each(id)) expect(!!p.showMix).toBe(p.moves.length === 5);
  });
});

describe("percent solved", () => {
  it("rises on every right turn, from 0 to 100, even while the cube looks worse", () => {
    for (const id of TAUGHT) for (const { p } of each(id)) {
      let last = routePercent(p.moves, p.solution, [], p.goal);
      expect(last).toBe(0);
      p.solution.forEach((_, i) => {
        const now = routePercent(p.moves, p.solution, p.solution.slice(0, i + 1), p.goal);
        expect(now).toBeGreaterThan(last);
        last = now;
      });
      expect(last).toBe(100);
    }
  });
  it("falls on a wrong turn and comes back when it is turned back by hand", () => {
    const p = puzzleFor({ depth: 5 }, 1, "a");
    const two = p.solution.slice(0, 2);
    const wrong = -p.solution[2];
    expect(routePercent(p.moves, p.solution, two)).toBe(40);
    expect(routePercent(p.moves, p.solution, [...two, wrong])).toBe(20);
    expect(routePercent(p.moves, p.solution, [...two, wrong, -wrong])).toBe(40);
  });
  it("counts white edges brought up in any order", () => {
    const p = puzzleFor({ technique: 0 }, 1, "a");
    expect(routePercent(p.moves, p.solution, p.parts[1].moves, p.goal)).toBe(50);
  });
  it("tidies turns without changing the cube", () => {
    for (const h of [[1, -1], [1, 1, 1], [5, 1, -1, 5], [-4, -4], [2, 2, 2, 2, 3], [1, 5, -5, -1, 6]]) {
      expect(tidy(h).reduce(turn, solved)).toEqual(h.reduce(turn, solved));
    }
    expect(tidy([5, 1, -1, 5])).toEqual([5, 5]);
  });
  it("follows a trick done twice, a turn back by hand, and a half turn the other way", () => {
    const twice = puzzleFor({ technique: 3 }, 3, "a").solution;
    twice.forEach((_, i) => expect(follow(twice, twice.slice(0, i))).toEqual({ at: i, off: [] }));
    expect(follow([5, 1], [5, -5])).toEqual({ at: 0, off: [] });
    expect(follow([5, 5, 1], [-5])).toEqual({ at: 0, off: [-5] });
    expect(follow([5, 5, 1], [-5, -5, 1])).toEqual({ at: 3, off: [] });
  });
  it("without a route, counts the twenty moving pieces", () => {
    expect(movingPieces).toBe(20);
    expect(piecesPercent(solved)).toBe(100);
    expect(piecesPercent(turn(solved, 1))).toBe(60);
  });
});

describe("the six tricks solve any cube", () => {
  it("in the taught order, keeping what is already finished", () => {
    for (let i = 0; i < 60; i++) {
      const cube = machinePuzzle(25).reduce(turn, solved);
      const steps = solveByLayers(cube);
      expect(matched(steps.flatMap((s) => s.solution).reduce(turn, cube))).toBe(6);
      steps.forEach((s, n) => { if (n) expect(s.stage).toBeGreaterThanOrEqual(steps[n - 1].stage); });
    }
  });
  it("knows which step a cube is at", () => {
    ["cross", "corners", "middle", "edges", "sune", "swap"].forEach((id, stage) => {
      for (const { p } of each(id)) expect(stageOf(p.moves.reduce(turn, solved)), id).toBe(stage);
    });
    expect(stageOf(solved)).toBe(6);
  });
});
