// @vitest-environment jsdom
import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { getSkillLessons } from "../../curriculum";
import { skillCanRace } from "../../group/raceable";
import { premiumFrom } from "../../lib/premiumLessons";
import { PracticeProgressAPI } from "../../lib/practiceProgress";
import { SkillStoreAPI } from "../../lib/skillStore";
import { describeActivitySmoke, describeGroupPlay, describeSkillContract } from "../kit/testing";
import { expectStandardRound, renderActivity, type ActivityHarness } from "../kit/testing/renderActivity";
import { skill } from ".";
import { PIECES, PUZZLES, boardWindow, bounds, canPlace, coverage, isConnected, polygonFor, sameCoverage, snapPlacement, type Placement, type Point, type Puzzle, type PuzzleId } from "./internal/geometry";

import { solveFrom } from "./internal/solve";
import { AREA_TASKS, areaQuestion, drawTasks, type AreaId } from "./internal/area";
import { mysteryPuzzle, outlineOf, shapeKey } from "./internal/mystery";
import { seededRandom } from "./internal/rng";
import { drawPuzzles, needsFlip, orientations, trayTurns, type PoolEntry } from "./internal/variety";
import { tangramRound } from "./activities/TangramRound";
import { SETTINGS, SNAP_REACH } from "./internal/settings";
import manifest from "./manifest.json";
import { act } from "@testing-library/react";

describeSkillContract(skill);
describeActivitySmoke(skill);
describeGroupPlay(skill);

const board = skill.activities.board;
const names = ["large triangle 1", "large triangle 2", "medium triangle", "small triangle 1", "small triangle 2", "square", "parallelogram"];

async function place(h: ActivityHarness, puzzle: Puzzle, pose: Placement, start = 0) {
  await h.press(names[pose.piece]);
  if (pose.flipped) await h.press("Flip");
  for (let turn = 0; turn < (pose.turns - start + 4) % 4; turn++) await h.press("Turn");
  const button = h.screen.getByRole("button", { name: "Tangram board" });
  const { left, right, top, bottom } = bounds(puzzle.outline);
  const shape = bounds(polygonFor({ piece: pose.piece, x: 0, y: 0, turns: start, flipped: false }));
  const dx = pose.x - Math.floor((left + right - shape.right) / 2);
  const dy = pose.y - Math.floor((top + bottom - shape.bottom) / 2);
  for (let i = 0; i < Math.abs(dx); i++) fireEvent.keyDown(button, { key: dx < 0 ? "ArrowLeft" : "ArrowRight" });
  for (let i = 0; i < Math.abs(dy); i++) fireEvent.keyDown(button, { key: dy < 0 ? "ArrowUp" : "ArrowDown" });
  await h.press("Tangram board");
}

describe("Tangram geometry", () => {
  it("uses the seven classic pieces and covers each silhouette without overlap", () => {
    const area = (points: readonly Point[]) => Math.abs(points.reduce((sum, [x, y], i) => {
      const [nextX, nextY] = points[(i + 1) % points.length];
      return sum + x * nextY - nextX * y;
    }, 0)) / 2;
    expect(PIECES.map((piece) => area(piece.shape))).toEqual([4, 4, 2, 1, 1, 2, 2]);
    for (const puzzle of Object.values(PUZZLES).filter((p) => p.solution.length)) {
      expect(area(puzzle.outline)).toBe(puzzle.pieces.reduce((sum, piece) => sum + area(PIECES[piece].shape), 0));
      const placed: Placement[] = [];
      for (const pose of puzzle.solution) {
        expect(canPlace(puzzle, pose, placed, false), puzzle.id).toBe(true);
        expect(canPlace(puzzle, pose, placed, true), puzzle.id).toBe(true);
        placed.push(pose);
      }
      expect(new Set(placed.flatMap((p) => [...coverage(polygonFor(p))]))).toEqual(puzzle.target);
    }
  });

  it("allows equal pieces to trade places and rejects overlap and wrong reflection", () => {
    const puzzle = PUZZLES.square;
    const [large, other] = puzzle.solution;
    expect(canPlace(puzzle, { ...large, piece: other.piece }, [], true)).toBe(true);
    expect(canPlace(puzzle, { ...large, piece: other.piece }, [large], false)).toBe(false);
    expect(canPlace(puzzle, { ...puzzle.solution[6], flipped: false }, [], true)).toBe(false);
    expect(canPlace(puzzle, { ...large, x: 0, y: 0 }, [], false)).toBe(false);
    const { left, right, top, bottom } = bounds(polygonFor(large));
    expect(snapPlacement(puzzle, large, [(left + right) / 2 + .3, (top + bottom) / 2 + .2], [], true)).toEqual(large);
  });
});

describe("Tangram activity", () => {
  it("places every lesson in the developer course and hides the draft from learners", () => {
    // Lessons are banded by grade, so every age from 6 to 12 together sees the whole course.
    const seen = new Set([6, 7, 8, 9, 10, 11, 12].flatMap((age) =>
      getSkillLessons("tangram", { age, isDeveloper: true, showAllSkills: false }).map((lesson) => lesson.id)));
    expect([...seen].sort()).toEqual(skill.lessons.map((lesson) => lesson.id).sort());
    expect(getSkillLessons("tangram", { age: 9, isDeveloper: false, showAllSkills: false })).toEqual([]);
  });

  it("ships 31 lessons for Grades 1–6, each with 2–5 questions", () => {
    expect(skill.lessons).toHaveLength(31);
    expect(skill.lessons.filter((lesson) => (lesson.params?.question as { practice?: boolean })?.practice)).toHaveLength(6);
    const known = new Set<string>();
    for (const lesson of skill.lessons) {
      const question = lesson.params?.question as { questionsPerRound: number; pool?: string[]; puzzles?: string[]; tasks?: string[] };
      expect(question.questionsPerRound, lesson.id).toBeGreaterThanOrEqual(2);
      expect(question.questionsPerRound, lesson.id).toBeLessThanOrEqual(5);
      const grade = Number(lesson.curricula?.KH?.slice(1));
      expect(grade, lesson.id).toBeGreaterThanOrEqual(1);
      expect(lesson.ageBand, lesson.id).toEqual([5 + grade, 6 + grade]);
      // A lesson only needs earlier lessons of its own grade.
      for (const need of lesson.requires ?? []) expect(known.has(`${grade}:${need}`), `${lesson.id} needs ${need}`).toBe(true);
      known.add(`${grade}:${lesson.conceptKey}`);
    }
    expect(skill.lessons[0].id).toBe("learn-the-controls");
  });

  it("never asks for a flip before the flip lessons", () => {
    const first = skill.lessons.findIndex((lesson) => lesson.id === "flip-the-slant");
    for (const lesson of skill.lessons.slice(0, first)) {
      const { pool = [], puzzles = [] } = lesson.params?.question as { pool?: PoolEntry[]; puzzles?: PuzzleId[] };
      for (const id of [...pool, ...puzzles] as PuzzleId[]) {
        expect(orientations(id).some(needsFlip), `${lesson.id} ${id}`).toBe(false);
        expect(PUZZLES[id].pieces, `${lesson.id} ${id}`).not.toContain(6);
      }
    }
  });

  it("makes the flip lessons actually need a flip", () => {
    for (const id of ["flip-the-slant", "flip-then-turn", "mirror-the-arrow"]) {
      const params = skill.lessons.find((lesson) => lesson.id === id)!.params!;
      for (const seed of ["a", "b", "c", "d"]) expect(tangramRound(params, seed).every(needsFlip), id).toBe(true);
    }
  });

  it.each(skill.lessons.filter((lesson) => lesson.activity === "tangram/board"))("completes $title through the shared round", async (lesson) => {
    const seed = `test-${lesson.id}`;
    const { practice, starterPieces = 0, trayTurns: turned, tutorial } = lesson.params?.question as { practice?: boolean; starterPieces?: number; trayTurns?: string; tutorial?: boolean };
    const params = { ...lesson.params, seed };
    const puzzles = tangramRound(params, seed);
    let next = 0;
    const h = await expectStandardRound(board, async (harness) => {
      if (practice) expect(harness.screen.queryByRole("button", { name: "Hint" })).toBeNull();
      const index = ++next;
      const puzzle = puzzles[index - 1];
      const starts = turned === "random" && !tutorial ? trayTurns(puzzle, `${seed}:${index}`) : {};
      if (puzzle.solution.length) {
        for (const pose of puzzle.solution.slice(Math.min(starterPieces, puzzle.solution.length - 1))) {
          await place(harness, puzzle, pose, starts[pose.piece] ?? 0);
        }
      } else {
        const source = puzzle.pieces.length === 3 ? PUZZLES.trioSquare : PUZZLES.square;
        for (const pose of source.solution) await place(harness, puzzle, pose);
        await harness.press("Check my shape");
      }
    }, { questions: puzzles.length, params });
    expect(h.results).toHaveLength(1);
    if (practice) expect(h.koda.only("speech.say")).toEqual([]);
  });

  it.each(skill.lessons.filter((lesson) => lesson.activity === "tangram/area"))("completes $title through area choices", async (lesson) => {
    const { tasks, questionsPerRound } = lesson.params?.question as { tasks: AreaId[]; questionsPerRound: number };
    const compare = { left: "Left shape", same: "Same area", right: "Right shape" } as Record<string, string>;
    const drawn = drawTasks(tasks, questionsPerRound, "area-test");
    let next = 0;
    await expectStandardRound(skill.activities.area, async (h) => {
      const task = drawn[next++];
      await h.press(compare[task.answer] ?? task.answer);
    }, { questions: questionsPerRound, params: { ...lesson.params, seed: "area-test" } });
  });

  it("guides a placement using scaled phone coordinates", async () => {
    const h = renderActivity(board, { params: { puzzles: ["pairSquare"], tutorial: true } });
    expect(h.text()).toContain("Pick the highlighted piece");
    await h.press("small triangle 1");
    expect(h.text()).toContain("Tap the highlighted space");
    const surface = h.screen.getByRole("button", { name: "Tangram board" });
    vi.spyOn(surface, "getBoundingClientRect").mockReturnValue({
      x: 12, y: 130, left: 12, top: 130, right: 252, bottom: 370, width: 240, height: 240, toJSON() {},
    });
    const frame = boardWindow(PUZZLES.pairSquare);
    const { left, right, top, bottom } = bounds(polygonFor(PUZZLES.pairSquare.solution[0]));
    fireEvent.click(surface, {
      detail: 1, clientX: 12 + ((left + right) / 2 - frame.x) * 240 / frame.size,
      clientY: 130 + ((top + bottom) / 2 - frame.y) * 240 / frame.size,
    });
    expect(h.text()).toContain("1 of 2 pieces left");
    await h.press("small triangle 2");
    expect(h.text()).toContain("Tap Turn");
  });

  it("supports dragging a piece with a pointer and ignores the click after dropping", async () => {
    const h = renderActivity(board, { params: { puzzles: ["pairSquare"], tutorial: true } });
    const surface = h.screen.getByRole("button", { name: "Tangram board" });
    vi.spyOn(surface, "getBoundingClientRect").mockReturnValue({
      x: 12, y: 130, left: 12, top: 130, right: 252, bottom: 370, width: 240, height: 240, toJSON() {},
    });
    const piece = h.screen.getByRole("button", { name: "small triangle 1" });
    fireEvent.pointerDown(piece, { pointerId: 1, button: 0, clientX: 95, clientY: 405 });
    fireEvent.pointerMove(piece, { pointerId: 1, clientX: 132, clientY: 280 });
    fireEvent.pointerUp(piece, { pointerId: 1, clientX: 132, clientY: 280 });
    fireEvent.click(piece, { detail: 1 });
    expect(h.text()).toContain("1 of 2 pieces left");

    const other = h.screen.getByRole("button", { name: "small triangle 2" });
    fireEvent.pointerDown(other, { pointerId: 2, button: 0, clientX: 155, clientY: 405 });
    fireEvent.pointerMove(other, { pointerId: 2, clientX: 281, clientY: 278 });
    fireEvent.pointerCancel(other, { pointerId: 2 });
    expect(h.koda.only("learning.answered")).toHaveLength(0);
    expect(other.getAttribute("aria-pressed")).toBe("true");
  });

  it("can switch dragging off while retaining keyboard placement", async () => {
    const h = renderActivity(board, { params: { puzzles: ["pairSquare"] }, features: { drag_place: false } });
    const piece = h.screen.getByRole("button", { name: "small triangle 1" });
    fireEvent.pointerDown(piece, { pointerId: 1, button: 0, clientX: 95, clientY: 405 });
    fireEvent.pointerMove(piece, { pointerId: 1, clientX: 132, clientY: 280 });
    fireEvent.pointerUp(piece, { pointerId: 1, clientX: 132, clientY: 280 });
    expect(piece.getAttribute("aria-pressed")).toBe("false");
    await place(h, PUZZLES.pairSquare, PUZZLES.pairSquare.solution[0]);
    expect(h.text()).toContain("1 of 2 pieces left");
  });

  it("honours the sound and vibration switches", async () => {
    for (const on of [false, true]) {
      const h = renderActivity(board, { params: { puzzles: ["pairSquare"] },
        features: { sound_chimes: on, haptic_feedback: on } });
      await place(h, PUZZLES.pairSquare, PUZZLES.pairSquare.solution[0]);
      expect(h.koda.only("sound.play").some((call) => call.args[0] === "clink")).toBe(on);
      expect(h.koda.count("haptics.tap")).toBe(on ? 1 : 0);
      h.unmount();
    }
  });

  it("starts a seeded race at question one and preserves solo practice progress", () => {
    const levelNumber = 777;
    PracticeProgressAPI.save({ levelNumber, answered: 1, correctFirstTry: 1, total: 2 });
    try {
      const h = renderActivity(board, { params: { puzzles: ["pairSquare", "pairTriangle"], practice: true, seed: "race" },
        lesson: { id: "race", title: "Race", levelNumber } });
      expect(h.koda.only("learning.present")[0].args[0]).toMatchObject({ index: 1 });
      expect(PracticeProgressAPI.get(levelNumber)?.answered).toBe(1);
    } finally {
      PracticeProgressAPI.clear(levelNumber);
    }
  });

  it("uses Koda's group eligibility and optional premium settings", () => {
    const eligibility = { signedIn: true, allowed: true };
    expect(skillCanRace("tangram", eligibility)).toBe(true);
    expect(premiumFrom("tangram")).toBe(Infinity);
    SkillStoreAPI.toggleFeature("tangram", "group_play");
    SkillStoreAPI.toggleFeature("tangram", "premium_lessons");
    try {
      expect(skillCanRace("tangram", eligibility)).toBe(false);
      expect(premiumFrom("tangram")).toBe(11);
      SkillStoreAPI.updateSkillSetting("tangram", "freeLessons", 7);
      expect(premiumFrom("tangram")).toBe(8);
    } finally {
      SkillStoreAPI.toggleFeature("tangram", "group_play");
      SkillStoreAPI.toggleFeature("tangram", "premium_lessons");
      SkillStoreAPI.updateSkillSetting("tangram", "freeLessons", 10);
    }
  });

  it("reveals the next piece, then a visual placement hint", async () => {
    const h = renderActivity(board, { params: { puzzles: ["pairSquare"], guided: false } });
    await h.press("Hint");
    await h.press("More help");
    expect(h.text()).toContain("Try placing small triangle 1 next.");
    expect(h.screen.getByRole("button", { name: "small triangle 1" }).className).toContain("ring-violet-500");
    const surface = h.screen.getByRole("button", { name: "Tangram board" });
    expect(surface.querySelector(".tangram-hint-preview")).toBeNull();
    await h.press("More help");
    expect(surface.querySelector(".tangram-hint-preview")).not.toBeNull();
    await h.press("Hide hint");
    expect(surface.querySelector(".tangram-hint-preview")).toBeNull();
  });

  it("finds a valid completion from a noncanonical silhouette arrangement", () => {
    const puzzle = PUZZLES.square;
    const alternate = PUZZLES.squareMirror.solution.find((pose) =>
      !puzzle.slots.some((slot) => sameCoverage(slot, coverage(polygonFor(pose)))),
    )!;
    const tail = solveFrom(puzzle, [alternate]);
    expect(tail).toHaveLength(6);
    const placed = [alternate];
    for (const pose of tail ?? []) {
      expect(canPlace(puzzle, pose, placed, false)).toBe(true);
      placed.push(pose);
    }
    expect(new Set(placed.flatMap((pose) => [...coverage(polygonFor(pose))]))).toEqual(puzzle.target);
    expect(solveFrom(puzzle, [{ ...alternate, x: 0, y: 0 }])).toBeUndefined();
  });

  it("checks free builds for shared edges", () => {
    const pieces = PUZZLES.trioSquare.solution;
    expect(isConnected(pieces)).toBe(true);
    expect(isConnected([pieces[0], { ...pieces[1], x: 0, y: 0 }])).toBe(false);
    expect(isConnected([])).toBe(false);
  });

  it("checks the area answer key including equivalent shapes and fractions", () => {
    const expected = ["2", "2", "2", "3", "4", "4", "8", "same", "same", "same", "same", "left", "left", "right", "left",
      "1/2", "1/2", "1/2", "1/4", "1/4", "1/8", "1/8"];
    expect((Object.keys(AREA_TASKS) as AreaId[]).map((id) => areaQuestion(id).answer)).toEqual(expected);
    for (const id of Object.keys(AREA_TASKS) as AreaId[]) {
      for (const seed of ["a", "b", "c"]) {
        const question = areaQuestion(id, seededRandom(seed));
        expect(question.choices, id).toContain(question.answer);
      }
    }
    // Swapping the sides swaps the answer.
    const sides = new Set(["x", "y", "z", "w", "v"].map((seed) => areaQuestion("moreThree", seededRandom(seed)).answer));
    expect(sides).toEqual(new Set(["left", "right"]));
  });

  it("refuses a bad move without scoring and supports undo and reset", async () => {
    const h = renderActivity(board);
    await h.press("large triangle 1");
    await h.press("Tangram board");
    expect(h.text()).toContain("doesn't fit here");
    expect(h.koda.only("learning.answered")).toEqual([]);
    await place(h, PUZZLES.square, PUZZLES.square.solution[0]);
    expect(h.text()).toContain("6 of 7 pieces left");
    await h.press("Undo");
    expect(h.text()).toContain("7 of 7 pieces left");
    await place(h, PUZZLES.square, PUZZLES.square.solution[0]);
    await place(h, PUZZLES.square, PUZZLES.square.solution[1]);
    await h.press("Reset");
    expect(h.text()).toContain("7 of 7 pieces left");
  });

  it("shows the held piece turning and refuses a bad spot with a shake", async () => {
    const h = renderActivity(board);
    await h.press("large triangle 1");
    await h.press("Turn");
    const surface = h.screen.getByRole("button", { name: "Tangram board" });
    expect(surface.querySelector(".tangram-turn")).not.toBeNull();
    await h.press("Tangram board");
    expect(surface.querySelector(".tangram-nudge")).not.toBeNull();
  });

  it("cheers each piece when the shape is solved", async () => {
    const h = renderActivity(board, { params: { puzzles: ["pairSquare"] } });
    for (const pose of PUZZLES.pairSquare.solution) await place(h, PUZZLES.pairSquare, pose);
    const surface = h.screen.getByRole("button", { name: "Tangram board" });
    expect(surface.querySelectorAll(".tangram-piece-cheer")).toHaveLength(2);
    expect(surface.querySelector(".tangram-solved-glow")).not.toBeNull();
  });

  it("starts tray pieces turned when the lesson asks", () => {
    const params = { pool: ["arrow"] as PoolEntry[], questionsPerRound: 2, trayTurns: "random" as const, seed: "tray" };
    const h = renderActivity(board, { params });
    const puzzle = tangramRound(params, "tray")[0];
    const turns = trayTurns(puzzle, "tray:1");
    expect(Object.values(turns).some((turn) => turn > 0)).toBe(true);
    expect(h.text()).toContain("7 of 7 pieces left");
  });
});

describe("Tangram settings", () => {
  it("ships the same defaults the code falls back to", () => {
    for (const [key, value] of Object.entries(SETTINGS)) {
      expect((manifest.settings as Record<string, unknown>)[key], key).toBe(value);
      const schema = manifest.settingsSchema.find((entry) => entry.key === key) as { options?: { value: string }[] };
      expect(schema.options?.map((option) => option.value), key).toContain(value);
    }
  });

  it("snaps from farther away with gentle help, and only close by when exact", () => {
    const puzzle = PUZZLES.square;
    const pose = puzzle.solution[0];
    const { left, right, top, bottom } = bounds(polygonFor(pose));
    const far: Point = [(left + right) / 2 + 1.4, (top + bottom) / 2];
    expect(snapPlacement(puzzle, pose, far, [], true, SNAP_REACH.normal)).toBeUndefined();
    expect(snapPlacement(puzzle, pose, far, [], true, SNAP_REACH.gentle)).toEqual(pose);
    const near: Point = [(left + right) / 2 + .8, (top + bottom) / 2];
    expect(snapPlacement(puzzle, pose, near, [], true, SNAP_REACH.normal)).toEqual(pose);
    expect(snapPlacement(puzzle, pose, near, [], true, SNAP_REACH.exact)).toBeUndefined();
  });

  it("lets the starting-turns setting override the lesson", () => {
    // A seed whose first large triangle starts turned, so turned and unturned look different.
    const seed = ["t1", "t2", "t3", "t4", "t5", "t6"].find((key) => {
      const puzzle = tangramRound({ pool: ["arrow"] as PoolEntry[], questionsPerRound: 2, seed: key }, key)[0];
      return trayTurns(puzzle, `${key}:1`)[0] !== 0;
    })!;
    const tray = (lessonTurns: "random" | undefined, settings: Record<string, unknown>) => {
      const h = renderActivity(board, { params: { pool: ["arrow"] as PoolEntry[], questionsPerRound: 2, trayTurns: lessonTurns, seed }, settings });
      const art = h.screen.getByRole("button", { name: "large triangle 1" }).querySelector("polygon")!.getAttribute("points");
      h.unmount();
      return art;
    };
    const plain = tray(undefined, {});
    const turned = tray("random", {});
    expect(turned).not.toBe(plain);
    expect(tray("random", { startTurns: "unturned" })).toBe(plain);
    expect(tray(undefined, { startTurns: "turned" })).toBe(turned);
  });

  it("offers the hint after a quiet spell, but never in practice", () => {
    vi.useFakeTimers();
    try {
      const h = renderActivity(board, { params: { puzzles: ["square"] }, settings: { hintOffer: "30" } });
      act(() => vi.advanceTimersByTime(29_000));
      expect(h.text()).not.toContain("Stuck?");
      act(() => vi.advanceTimersByTime(2_000));
      expect(h.text()).toContain("Stuck? Tap Hint for help.");
      h.unmount();
      const off = renderActivity(board, { params: { puzzles: ["square"] } });
      act(() => vi.advanceTimersByTime(120_000));
      expect(off.text()).not.toContain("Stuck?");
      off.unmount();
      const practice = renderActivity(board, { params: { puzzles: ["square"], practice: true }, settings: { hintOffer: "30" } });
      act(() => vi.advanceTimersByTime(120_000));
      expect(practice.text()).not.toContain("Stuck?");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("Tangram round length", () => {
  it("counts the round's questions, not the size of the pool", () => {
    const area = renderActivity(skill.activities.area, { params: { tasks: ["half", "quarter", "eighth"], questionsPerRound: 2, seed: "n" } });
    expect(area.text()).toContain("1/2");
    expect(area.text()).not.toContain("1/3");
    area.unmount();
    const shapes = renderActivity(board, { params: { pool: ["pairSquare", "pairTriangle", "doubleSlant"] as PoolEntry[], questionsPerRound: 2, seed: "n" } });
    expect(shapes.text()).toContain("1/2");
    expect(shapes.text()).not.toContain("1/3");
  });
});

describe("Tangram variety", () => {
  const pool: PoolEntry[] = ["pairTriangle", "pairSquare", "doubleSlant"];

  it("gives the same round for the same seed and a different one for another", () => {
    const ids = (seed: string) => drawPuzzles({ pool, count: 3, seed }).map((puzzle) => puzzle.id).join();
    expect(ids("race-1")).toBe(ids("race-1"));
    const rounds = new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map(ids));
    expect(rounds.size).toBeGreaterThan(3);
  });

  it("does not repeat a puzzle until the pool runs out, and never twice in a row", () => {
    for (const seed of ["1", "2", "3", "4", "5", "6"]) {
      const bases = drawPuzzles({ pool, count: 5, seed }).map((puzzle) => puzzle.id.split("@")[0]);
      expect(new Set(bases.slice(0, 3)).size).toBe(3);
      bases.forEach((base, index) => index && expect(base).not.toBe(bases[index - 1]));
    }
  });

  it("brings a repeated puzzle back a different way round", () => {
    const ids = drawPuzzles({ pool: ["arrow"], count: 4, seed: "again" }).map((puzzle) => puzzle.id);
    expect(new Set(ids).size).toBe(4);
  });

  it("keeps every way round of every puzzle solvable and exactly covered", () => {
    for (const id of Object.keys(PUZZLES) as PuzzleId[]) {
      if (!PUZZLES[id].solution.length) continue;
      for (const way of orientations(id)) {
        const placed: Placement[] = [];
        for (const pose of way.solution) {
          expect(canPlace(way, pose, placed, true), way.id).toBe(true);
          placed.push(pose);
        }
        expect(new Set(placed.flatMap((pose) => [...coverage(polygonFor(pose))])), way.id).toEqual(way.target);
      }
    }
  });

  it("builds mystery shapes that are new, solvable and fit the board", () => {
    const handMade = new Set((Object.keys(PUZZLES) as PuzzleId[])
      .filter((id) => PUZZLES[id].solution.length)
      .flatMap((id) => orientations(id).map((way) => shapeKey(way.target))));
    for (const count of [4, 5, 7]) {
      for (let i = 0; i < 60; i++) {
        const puzzle = mysteryPuzzle(seededRandom(`m${count}-${i}`), `m${i}`, count, handMade);
        const cells = new Set(puzzle.solution.flatMap((pose) => [...coverage(polygonFor(pose))]));
        expect(cells).toEqual(puzzle.target);
        expect(handMade.has(shapeKey(puzzle.target))).toBe(false);
        expect(outlineOf(puzzle.target)).toBeDefined();
        const { left, right, top, bottom } = bounds(puzzle.outline);
        expect(Math.max(right - left, bottom - top)).toBeLessThanOrEqual(8);
        expect(puzzle.pieces).toHaveLength(count);
      }
    }
    const again = (seed: string) => shapeKey(mysteryPuzzle(seededRandom(seed), "x", 7).target);
    expect(again("same")).toBe(again("same"));
  });

  it("finds a hint from any first move on a mystery shape", () => {
    const puzzle = mysteryPuzzle(seededRandom("hint"), "hint", 5);
    expect(solveFrom(puzzle, [puzzle.solution[0]])).toBeDefined();
  });
});
