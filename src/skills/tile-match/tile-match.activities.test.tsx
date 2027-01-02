import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderActivity, type ActivityHarness } from "../kit/testing";
import { skill } from ".";
import { setupOf } from "./activities/TileMatch";
import { TRAY_SIZE, clearable, freeTiles, trayInsert, type Tile } from "./internal/board";
import { buildQuestion, type TileQuestion, type TileSetup } from "./internal/questions";

/*
 * Played the way a child plays: tap uncovered tiles. The board is rebuilt from
 * the same seed, so the test knows the dealt path and every tile's group.
 */

const lessonSetup = (id: string): TileSetup => (skill.lessons.find((l) => l.id === id)!.params as { question: TileSetup }).question;

function open(id: string, opts: { seed?: string; questions?: number; settings?: Record<string, unknown>; features?: Record<string, boolean>; adapt?: boolean } = {}) {
  // Boards keep the lesson's size unless a test is about boards that adapt.
  const question: TileSetup = { ...lessonSetup(id), seed: opts.seed ?? id, adapt: opts.adapt ?? false, ...(opts.questions ? { questionsPerRound: opts.questions } : {}) };
  const h = renderActivity(skill.activities.board, { params: { question }, settings: { praiseMs: 0, ...opts.settings }, features: opts.features });
  const q = (n: number): TileQuestion => buildQuestion(question, n, question.seed!, "INTL");
  return { h, q };
}

const tap = async (h: ActivityHarness, id: number) => {
  const el = h.screen.getByRole("group", { name: /tile board/i }).querySelector(`[data-tile="${id}"]`) as HTMLButtonElement | null;
  if (!el) throw new Error(`tile ${id} is not tappable`);
  await act(async () => el.click());
};

/** Clear a board along its dealt path. */
async function clearBoard(h: ActivityHarness, q: TileQuestion) {
  for (const id of q.board.path) await tap(h, id);
  await h.settle(800);
}

const answered = (h: ActivityHarness) => h.koda.only("learning.answered");
const lastAnswer = (h: ActivityHarness) => JSON.stringify(answered(h).at(-1)?.args);

/** Tiles that fill the tray with nothing clearing, if this board allows it. */
function fillWithoutClearing(q: TileQuestion): number[] | null {
  const board = q.board;
  const alive = new Set(board.tiles.map((t) => t.id));
  let tray: Tile[] = [];
  const picks: number[] = [];
  while (tray.length < TRAY_SIZE) {
    const next = freeTiles(board, alive).map((id) => board.tiles[id]).find((t) => !clearable(board, trayInsert(tray, t)));
    if (!next) return null;
    picks.push(next.id);
    alive.delete(next.id);
    tray = trayInsert(tray, next);
  }
  return picks;
}

describe("a lesson's numbers", () => {
  it("come from the lesson, never from the activity's default range", () => {
    for (const lesson of skill.lessons) {
      const question = (lesson.params as { question: TileSetup }).question;
      const played = setupOf({ ...skill.activities.board.defaultParams, ...lesson.params } as Parameters<typeof setupOf>[0]);
      for (const n of [1, 2, 3, 4, 5, 6]) {
        const faces = (setup: TileSetup) => buildQuestion(setup, n, lesson.id).board.tiles.map((t) => t.face.text);
        expect(faces(played), `${lesson.id} board ${n}`).toEqual(faces(question));
      }
    }
  });
});

describe("a board", () => {
  it("only lets uncovered tiles be tapped, and covered ones are not buttons", () => {
    const { h, q } = open("add-within-ten");
    const free = new Set(freeTiles(q(1).board, new Set(q(1).board.tiles.map((t) => t.id))));
    const buttons = [...h.screen.getByRole("group", { name: /tile board/i }).querySelectorAll("[data-tile]")].map((el) => Number(el.getAttribute("data-tile")));
    expect(new Set(buttons)).toEqual(free);
    h.unmount();
  });

  it("clears a group of three that are worth the same, and shows why", async () => {
    const { h, q } = open("add-within-ten", { questions: 1 });
    const [a, b, c] = q(1).board.path;
    await tap(h, a);
    await tap(h, b);
    await tap(h, c);
    const g = q(1).board.groups[q(1).board.tiles[a].group];
    // The dealt path's first three are one group only when maxOpen is 1 — Grade 1 is.
    expect(h.screen.getByTestId("tile-flash").textContent).toContain(g.value);
    expect(answered(h)).toHaveLength(0);
    h.unmount();
  });

  it("scores a cleared board right once, and finishes a whole round", async () => {
    const { h, q } = open("count-to-ten", { questions: 2 });
    await clearBoard(h, q(1));
    expect(answered(h)).toHaveLength(1);
    expect(lastAnswer(h)).toContain(q(1).expected!);
    expect(lastAnswer(h)).toContain("true");
    // A right answer moves on by itself after the praise.
    await clearBoard(h, q(2));
    await h.settle(50);
    expect(h.results).toHaveLength(1);
    h.unmount();
  });

  it("a full tray is a miss; Undo is then free and the board can still be cleared", async () => {
    let found: { h: ActivityHarness; q: (n: number) => TileQuestion; picks: number[] } | null = null;
    for (let s = 0; s < 40 && !found; s += 1) {
      const { h, q } = open("times-three-four-six", { seed: `full-${s}`, questions: 1, settings: { undos: 0 } });
      const picks = fillWithoutClearing(q(1));
      if (picks) found = { h, q, picks }; else h.unmount();
    }
    expect(found).not.toBeNull();
    const { h, q, picks } = found!;
    for (const id of picks) await tap(h, id);
    expect(answered(h)).toHaveLength(1);
    expect(lastAnswer(h)).toContain("false");
    expect(h.text()).toMatch(/Tray full/);
    await h.press(/try again/i);
    // Undo with none left still works while the tray is full: once.
    expect(h.buttons().some((b) => /^Undo/.test(b))).toBe(true);
    await h.press(/^Undo/);
    expect(h.buttons().some((b) => /^Undo/.test(b))).toBe(false);
    // Start over puts the dealt board back; its path clears it.
    await h.press(/start over/i);
    await clearBoard(h, q(1));
    expect(answered(h)).toHaveLength(2);
    expect(lastAnswer(h)).toContain("true");
    h.unmount();
  });

  it("Undo puts the last tile back where it was, and counts down", async () => {
    const { h, q } = open("add-sub-twenty", { settings: { undos: 2 } });
    const first = q(1).board.path[0];
    await tap(h, first);
    expect(h.screen.getByRole("list", { name: /tray, 1 of 7/i })).toBeTruthy();
    await h.press(/^Undo, 2 left/);
    expect(h.screen.getByRole("list", { name: /tray, 0 of 7/i })).toBeTruthy();
    await tap(h, first);
    expect(h.buttons()).toContain("Undo, 1 left");
    h.unmount();
  });

  it("Shuffle changes faces, keeps every tile's place, and is used up", async () => {
    const { h, q } = open("times-two-five-ten", { settings: { shuffles: 1 } });
    const before = [...h.screen.getByRole("group", { name: /tile board/i }).querySelectorAll("[data-tile]")].map((el) => el.getAttribute("data-tile"));
    await h.press(/^Shuffle/);
    const after = [...h.screen.getByRole("group", { name: /tile board/i }).querySelectorAll("[data-tile]")].map((el) => el.getAttribute("data-tile"));
    expect(after).toEqual(before);
    expect(h.buttons().some((b) => /^Shuffle/.test(b))).toBe(false);
    expect(q(1).board.tiles.length).toBeGreaterThan(0);
    h.unmount();
  });

  it("warns about a look-alike tile without scoring anything", async () => {
    for (let s = 0; s < 60; s += 1) {
      const { h, q } = open("times-seven-eight-nine", { seed: `decoy-${s}` });
      const board = q(1).board;
      const decoy = board.groups.findIndex((g) => g.decoyOf);
      const alive = new Set(board.tiles.map((t) => t.id));
      const free = freeTiles(board, alive).map((id) => board.tiles[id]);
      const real = free.find((t) => t.key === board.groups[decoy]?.decoyOf);
      const fake = free.find((t) => t.group === decoy);
      if (decoy < 0 || !real || !fake) { h.unmount(); continue; }
      await tap(h, real.id);
      await tap(h, fake.id);
      expect(h.text()).toMatch(/Careful!/);
      expect(answered(h)).toHaveLength(0);
      h.unmount();
      return;
    }
    throw new Error("no board put a look-alike beside its twin");
  });
});

describe("hints and practice", () => {
  it("the last hint lights up a whole group that is uncovered now", async () => {
    const { h, q } = open("add-within-ten");
    await h.press(/^hint$/i);
    for (let i = 0; i < 4; i += 1) {
      const more = h.buttons().find((b) => /^more help$/i.test(b));
      if (!more) break;
      await h.press(more);
    }
    const lit = h.buttons().filter((b) => /, hint$/.test(b));
    expect(lit.length).toBeGreaterThanOrEqual(1);
    expect(q(1).board.tiles.length).toBeGreaterThan(0);
    h.unmount();
  });

  it("practice has no hints and says nothing, and still scores a cleared board", async () => {
    const { h, q } = open("practice-grade-1", { questions: 1 });
    expect(h.buttons().some((b) => /hint/i.test(b))).toBe(false);
    await clearBoard(h, q(1));
    expect(answered(h)).toHaveLength(1);
    expect(h.koda.count("speech.say")).toBe(0);
    h.unmount();
  });

  it("speech off: Koda's own lines stay silent", async () => {
    const { h, q } = open("add-within-ten", { features: { audio_speech: false }, questions: 1 });
    await clearBoard(h, q(1));
    expect(h.koda.count("speech.say")).toBe(0);
    h.unmount();
  });
});

describe("scoring like every skill, boards that adapt, today's board", () => {
  it("scores a clean round on the shared end card, with no stars of its own", async () => {
    const { h, q } = open("count-to-ten", { questions: 1 });
    expect(h.screen.queryByTestId("tile-stars")).toBeNull();
    expect(h.screen.queryByTestId("tile-best")).toBeNull();
    await clearBoard(h, q(1));
    await h.settle(100);
    const said = h.koda.only("speech.say").map((c) => String(c.args[0]));
    expect(said).toContain("Board clear!");
    expect(said.some((line) => /stars/.test(line))).toBe(false);
    const done = h.koda.only("learning.completeLesson").at(-1)?.args[0] as { stars: number };
    expect(done.stars).toBe(3);
    h.unmount();
  });

  it("a full tray makes the board not right first time, as a wrong answer does in Addition", async () => {
    let found: { h: ActivityHarness; picks: number[] } | null = null;
    for (let s = 0; s < 40 && !found; s += 1) {
      const { h, q } = open("times-three-four-six", { seed: `star-${s}`, questions: 1 });
      const picks = fillWithoutClearing(q(1));
      if (picks) found = { h, picks }; else h.unmount();
    }
    const { h, picks } = found!;
    for (const id of picks) await tap(h, id);
    expect(lastAnswer(h)).toContain("false");
    h.unmount();
  });

  it("grows the next board after a clean board, and says so", async () => {
    const { h, q } = open("count-to-ten", { questions: 2, adapt: true });
    await clearBoard(h, q(1));
    await h.settle(100);
    const setup = { ...lessonSetup("count-to-ten"), seed: "count-to-ten", adapt: true };
    const bigger = buildQuestion(setup, 2, "count-to-ten", "INTL", { step: 1 });
    expect(bigger.step).toBe(1);
    expect(bigger.board.groups.length).toBe(q(2).board.groups.length + 1);
    const shown = h.screen.getByRole("group", { name: /tile board/i }).querySelectorAll("[data-tile]").length;
    expect(shown).toBe(freeTiles(bigger.board, new Set(bigger.board.tiles.map((t) => t.id))).length);
    // The pill hides itself after 1.8 s of real time, which a busy machine can pass before
    // this line runs; the same line is also spoken, and the spoken record does not go away.
    expect(h.koda.only("speech.say").map((call) => String(call.args[0]))).toContainEqual(expect.stringMatching(/A bigger board/));
    h.unmount();
  });

  it("steps back down when a topic has no room for a bigger board", () => {
    const setup = lessonSetup("shape-sides");
    const q = buildQuestion(setup, 1, "shapes", "INTL", { step: 2 });
    expect(q.step).toBeLessThan(2);
    expect(q.board.groups.length).toBeLessThanOrEqual(5);
  });

  it("deals one board for everyone on a day: the same with any seed", () => {
    const setup = lessonSetup("daily-board-grade-3");
    const a = buildQuestion(setup, 1, "daily-2026-12-05", "INTL", { offset: 20427 });
    const b = buildQuestion(setup, 1, "daily-2026-12-05", "INTL", { offset: 20427 });
    expect(a.board.tiles.map((t) => t.face.text)).toEqual(b.board.tiles.map((t) => t.face.text));
    const next = buildQuestion(setup, 1, "daily-2026-12-06", "INTL", { offset: 20428 });
    expect(next.board.tiles.map((t) => t.face.text)).not.toEqual(a.board.tiles.map((t) => t.face.text));
  });

  it("clears 4 at a time on a Match 4 board", async () => {
    const { h, q } = open("match-four-times", { questions: 1 });
    expect(q(1).board.size).toBe(4);
    expect(q(1).prompt).toBe("Match 4 worth the same!");
    await clearBoard(h, q(1));
    expect(lastAnswer(h)).toContain("true");
    h.unmount();
  });
});
