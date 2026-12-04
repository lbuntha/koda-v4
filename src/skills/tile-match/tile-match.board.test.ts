import { describe, expect, it } from "vitest";
import lessonsJson from "./lessons.json";
import { buildBoard, clearable, freeTiles, hintGroup, reshuffle, trayInsert, TRAY_SIZE, type Board, type Tile } from "./internal/board";
import { buildQuestion, specAt, type TileSetup } from "./internal/questions";
import { seededRandom } from "./internal/rng";

const lessons = lessonsJson.lessons as unknown as { id: string; params: { question: TileSetup } }[];

/** Play the dealt path; true when the board clears without the tray filling. */
function playPath(board: Board): boolean {
  const alive = new Set(board.tiles.map((t) => t.id));
  let tray: Tile[] = [];
  for (const id of board.path) {
    if (!freeTiles(board, alive).includes(id)) return false;
    alive.delete(id);
    tray = trayInsert(tray, board.tiles[id]);
    const clear = clearable(board, tray);
    if (clear) tray = tray.filter((t) => !clear.includes(t));
    if (tray.length >= TRAY_SIZE) return false;
  }
  return alive.size === 0 && tray.length === 0;
}

describe("every lesson's boards", () => {
  for (const lesson of lessons) {
    it(`${lesson.id}: deals 40 solvable boards`, () => {
      const boards = (lesson.params.question.questionsPerRound ?? 3);
      for (let s = 0; s < 40; s += 1) {
        const spec = specAt(lesson.params.question, (s % boards) + 1);
        const board = buildBoard(spec, seededRandom(`${lesson.id}-${s}`), s % 2 ? "KH" : "US");
        expect(board.tiles.length).toBe(board.groups.length * board.size);
        expect(playPath(board), `${lesson.id} seed ${s}`).toBe(true);
      }
    });
  }
});

describe("layouts", () => {
  it("a board asked for layers has tiles covered at the start", () => {
    for (const lesson of lessons) {
      const q = lesson.params.question;
      if ((q.layers?.[0] ?? 1) < 2) continue;
      for (let s = 0; s < 20; s += 1) {
        const board = buildBoard(specAt(q, 1), seededRandom(`layers-${lesson.id}-${s}`));
        const alive = new Set(board.tiles.map((t) => t.id));
        const covered = board.tiles.length - freeTiles(board, alive).length;
        expect(covered, `${lesson.id} seed ${s}`).toBeGreaterThanOrEqual(2);
        expect(new Set(board.tiles.map((t) => t.slot.layer)).size, lesson.id).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe("shuffle and hints", () => {
  it("a shuffled board is still solvable from where the child is", () => {
    const spec = specAt(lessons.find((l) => l.id === "times-three-four-six")!.params.question, 1);
    for (let s = 0; s < 30; s += 1) {
      const rand = seededRandom(`shuffle-${s}`);
      const board = buildBoard(spec, rand);
      const alive = new Set(board.tiles.map((t) => t.id));
      // Take two tiles off the dealt path, then shuffle.
      let tray: Tile[] = [];
      for (const id of board.path.slice(0, 2)) { alive.delete(id); tray = trayInsert(tray, board.tiles[id]); }
      const next = reshuffle(board, alive, tray, rand);
      for (const id of next.path) {
        expect(freeTiles(next, alive)).toContain(id);
        alive.delete(id);
        tray = trayInsert(tray, next.tiles[id]);
        const clear = clearable(next, tray);
        if (clear) tray = tray.filter((t) => !clear.includes(t));
        expect(tray.length).toBeLessThan(TRAY_SIZE);
      }
      expect(tray).toEqual([]);
    }
  });

  it("the worked hint names uncovered tiles that finish a group", () => {
    const spec = specAt(lessons.find((l) => l.id === "add-within-ten")!.params.question, 1);
    for (let s = 0; s < 30; s += 1) {
      const board = buildBoard(spec, seededRandom(`hint-${s}`));
      const alive = new Set(board.tiles.map((t) => t.id));
      const ids = hintGroup(board, alive, []);
      expect(ids).not.toBeNull();
      for (const id of ids!) expect(freeTiles(board, alive)).toContain(id);
      if (ids!.length === 3) expect(clearable(board, ids!.map((id) => board.tiles[id]))).not.toBeNull();
    }
  });
});

describe("following the hints", () => {
  it("clears every lesson's board without filling the tray", () => {
    let stuck = 0;
    for (const lesson of lessons) {
      for (let s = 0; s < 2; s += 1) {
        const setup = (lesson.params as { question: TileSetup }).question;
        const q = buildQuestion(setup, 1 + s, `hint-${lesson.id}-${s}`);
        const board = q.board;
        let alive = new Set(board.tiles.map((t) => t.id));
        let tray: Tile[] = [];
        for (let move = 0; move < 400 && alive.size + tray.length > 0; move += 1) {
          const ids = hintGroup(board, alive, tray);
          if (!ids?.length) break;
          for (const id of ids) {
            expect(freeTiles(board, alive), `${lesson.id}: hinted tile is free`).toContain(id);
            alive = new Set(alive);
            alive.delete(id);
            tray = trayInsert(tray, board.tiles[id]);
            const clear = clearable(board, tray);
            if (clear) tray = tray.filter((t) => !clear.some((c) => c.id === t.id));
            expect(tray.length, `${lesson.id}: tray full while following hints`).toBeLessThan(TRAY_SIZE);
          }
        }
        if (alive.size + tray.length > 0) stuck += 1;
        expect(alive.size + tray.length, `${lesson.id} seed ${s}`).toBe(0);
      }
    }
    expect(stuck).toBe(0);
  }, 120_000);
});
