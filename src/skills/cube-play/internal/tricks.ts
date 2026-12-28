import { axis, matched, names, solved, turn, type Cube } from "../cube";
import { seededRandom } from "../../kit";
import { parseMoves } from "./notation";
import { drill } from "./techniques";

/** The short name of one part of a trick. Its words live in locales (`trick.part`). */
export type PartName = "under" | "up" | "open" | "slide" | "close" | "back";
export interface Part { name: PartName; moves: number[] }
export interface Look { pitch: number; yaw: number }

export interface Puzzle {
  /** The turns that mix the cube. */
  moves: number[];
  /** One way home, turn by turn. */
  solution: number[];
  /** The tiles this trick is about. */
  look: number[];
  /** The trick, in the order it is done. The last parts may repeat. */
  parts: Part[];
  /** For each turn of the solution, which part it belongs to. */
  partOf: number[];
  /** Tiles that must be home. Without it, the whole cube must match. */
  goal?: number[];
  /** Pieces in the goal, for the counter. */
  goalPieces?: number[][];
  /** Show the mixing turns: they are the puzzle's information, not help. */
  showMix?: boolean;
  /** Which word set asks for this puzzle and praises it. */
  kind: "cube" | "cross" | "corner";
  /** Where to stand: the side with the trick faces the child. */
  view?: Look;
}

export const HOME: Look = { pitch: -26, yaw: -34 };
const ring = [5, 1, 6, 2]; // blue, red, green, orange: once around the cube
const WHITE = 4;

/** The same turns, done from the side `k` steps around the cube. */
export const around = (moves: number[], k: number) => moves.map((m) => {
  const at = ring.indexOf(Math.abs(m));
  return at < 0 ? m : Math.sign(m) * ring[(at + k) % 4];
});
const inverse = (moves: number[]) => moves.slice().reverse().map((m) => -m);
/** Rotated views stay within half a turn of the usual one, so the cube never spins far. */
const viewFrom = (k: number): Look => ({ pitch: HOME.pitch, yaw: HOME.yaw - 90 * (k === 3 ? -1 : k) });

const clamp = (p: number[]) => p.map((v) => Math.max(-2, Math.min(2, v)));
/** The tiles of the piece that belongs between these faces. */
export function piece(...faces: number[]): number[] {
  const at = [0, 0, 0];
  for (const f of faces) at[axis(f)] = f % 2 ? 2 : -2;
  return solved.flatMap((tile, i) => clamp(tile.position).join() === at.join() ? [i] : []);
}
const isHome = (cube: Cube, i: number) => cube[i].position.join() === solved[i].position.join();
export const homeCount = (cube: Cube, pieces: number[][]) => pieces.filter((p) => p.every((i) => isHome(cube, i))).length;
export const isDone = (cube: Cube, goal?: number[]) => goal ? goal.every((i) => isHome(cube, i)) : matched(cube) === names.length;

const whiteEdges = ring.map((f) => piece(WHITE, f));
const whiteCorners = ring.map((f, i) => piece(WHITE, f, ring[(i + 1) % 4]));

function trick(parts: Part[], k: number, look: number[][], goalPieces: number[][], kind: Puzzle["kind"], repeat = 1): Puzzle {
  const turned = parts.map((p) => ({ ...p, moves: around(p.moves, k) }));
  const solution: number[] = [];
  const partOf: number[] = [];
  for (let n = 0; n < repeat; n++) turned.forEach((p, i) => {
    // The very last "slide back" is not needed: the piece is already home.
    if (p.name === "back" && n === repeat - 1) return;
    if (p.name === "under" && n > 0) return;
    for (const m of p.moves) { solution.push(m); partOf.push(i); }
  });
  return {
    moves: inverse(solution), solution, partOf, kind,
    parts: repeat > 1 ? turned : turned.filter((p) => p.name !== "back"),
    look: look.flat(), goalPieces, goal: goalPieces.flat(), view: viewFrom(k),
  };
}
const part = (name: PartName, turns: string): Part => ({ name, moves: parseMoves(turns) });

/** Lesson 5. Edges under their place, then edges to slide there first, then three of them. */
export function crossPuzzle(step: number, k: number): Puzzle {
  const at = (i: number) => piece(WHITE, ring[(i + k) % 4]);
  if (step === 1) return trick([part("up", "F2"), part("up", "R2")], k, [at(0), at(1)], whiteEdges, "cross");
  if (step === 2) return trick([part("under", "D"), part("up", "F2"), part("up", "R2")], k, [at(0), at(1)], whiteEdges, "cross");
  return trick([part("under", "D'"), part("up", "L2"), part("up", "F2"), part("up", "R2")], k, [at(3), at(0), at(1)], whiteEdges, "cross");
}

/** Lesson 6. Open, slide, close; then a corner to bring under first; then one that needs it three times. */
export function cornerPuzzle(step: number, k: number): Puzzle {
  const corner = [piece(WHITE, ring[k], ring[(k + 1) % 4])];
  const goal = [...whiteEdges, ...whiteCorners];
  const move = [part("open", "R'"), part("slide", "D'"), part("close", "R")];
  if (step === 1) return trick(move, k, corner, goal, "corner");
  if (step === 2) return trick([part("under", "D"), ...move], k, corner, goal, "corner");
  return trick([...move, part("back", "D")], k, corner, goal, "corner", 3);
}

/** Lessons 1–4. `depth` turns, never two in a row on the same pair of faces. */
export function mixPuzzle(depth: number, random: () => number, visible = false): Puzzle {
  const moves: number[] = [];
  while (moves.length < depth) {
    const faces = (visible && !moves.length ? [1, 4, 5] : [1, 2, 3, 4, 5, 6])
      .filter((f) => !moves.length || axis(f) !== axis(moves[moves.length - 1]));
    moves.push(faces[Math.floor(random() * faces.length)] * (random() < .5 ? 1 : -1));
  }
  const cube = moves.reduce(turn, solved);
  return {
    moves, solution: inverse(moves), parts: [], partOf: [], kind: "cube", showMix: depth > 2,
    look: depth === 1 ? cube.flatMap((_, i) => isHome(cube, i) || sameFace(cube, i) ? [] : [i]) : [],
  };
}
const sameFace = (cube: Cube, i: number) => {
  const a = axis(cube[i].colour + 1);
  return cube[i].position[a] === solved[i].position[a];
};

export interface PuzzleSetup { technique?: number; mixed?: number[]; depth?: number; practice?: boolean }

/** Question `index` of a round. The same seed always gives the same cubes. */
export function puzzleFor(setup: PuzzleSetup, index: number, seed: string): Puzzle {
  const technique = setup.mixed?.[index - 1] ?? setup.technique;
  // Each question starts from another side, so the turns cannot simply be copied.
  const k = (Math.floor(seededRandom(`${seed}:side`)() * 4) + index) % 4;
  const step = setup.practice ? 2 : Math.min(3, index);
  if (technique === 0) return crossPuzzle(step, k);
  if (technique === 1) return cornerPuzzle(step, k);
  if (technique !== undefined) {
    const task = drill(technique);
    return { moves: task.moves, solution: task.solution, parts: [], partOf: [], look: [], kind: "cube" };
  }
  const depth = setup.practice ? [1, 2, 5][(index - 1) % 3] : setup.depth ?? 1;
  let puzzle: Puzzle;
  let last = "";
  // Never the same cube twice running.
  for (let n = 1; ; n++) {
    const random = seededRandom(`${seed}:${n}`);
    let tries = 0;
    do puzzle = mixPuzzle(depth, random, n === 1); while (puzzle.moves.join() === last && ++tries < 9);
    last = puzzle.moves.join();
    if (n === index) return puzzle;
  }
}
