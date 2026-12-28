import { axis, face, matched, names, solved, turn, type Cube } from "../cube";
import { seededRandom } from "../../kit";
import { parseMoves } from "./notation";

/** The short name of one part of a trick. Its words live in locales (`trick.part`). */
export type PartName = "under" | "up" | "down" | "open" | "slide" | "close" | "back"
  | "meet" | "away" | "pick" | "turn" | "drop" | "line" | "place" | "go" | "first" | "over" | "second" | "swing" | "twist" | "finish" | "match";
export interface Part { name: PartName; moves: number[] }
export interface Look { pitch: number; yaw: number }

/** What finishes a puzzle, when that is less than the whole cube. */
export interface Goal {
  /** Tiles that must be home. */
  home: number[];
  /** Tiles that only have to face up. */
  up?: number[];
  /** What the counter under the cube counts. */
  count: number[][];
}

export interface Puzzle {
  /** The turns that mix the cube. */
  moves: number[];
  /** One way home, turn by turn. */
  solution: number[];
  /** The tiles this trick is about. */
  look: number[];
  /** The trick, in the order it is done. It may repeat. */
  parts: Part[];
  /** For each turn of the solution, which part it belongs to. */
  partOf: number[];
  /** Without it, the whole cube must match. */
  goal?: Goal;
  /** Show the mixing turns: they are the puzzle's information, not help. */
  showMix?: boolean;
  /** Which words ask for this puzzle and praise it. */
  kind: "cube" | "cross" | "corner" | "middle" | "edges" | "top";
  /** Its trick has not been shown yet in this lesson, so it is shown in full. */
  isNew?: boolean;
  /** Where to stand: the side with the trick faces the child. */
  view?: Look;
}

export const HOME: Look = { pitch: -26, yaw: -34 };
/** The same place in the room, with the cube turned upside down. */
export const flipView = ({ pitch, yaw }: Look): Look => ({ pitch: pitch > 90 ? pitch - 180 : pitch + 180, yaw: 180 - yaw });
export const isFlipped = (view: Look) => view.pitch > 90;
export const PURPLE = 3;
export const WHITE = 4;

const ring = [5, 1, 6, 2]; // blue, red, green, orange: once around the cube
const over = [0, 2, 1, 4, 3, 5, 6]; // what each face becomes when the cube is upside down

/**
 * Where a trick is done: `k` sides around the cube, and either way up. Tricks
 * are written once, for a child looking at the front with the trick on the
 * right. White is on top for its own layer; then the cube is flipped, and
 * purple is on top for the rest, as on a real cube.
 */
export interface Hold { k: number; flip: boolean }
export const place = (moves: number[], { k, flip }: Hold) => moves.map((m) => {
  const at = ring.indexOf(Math.abs(m));
  const f = at < 0 ? Math.abs(m) : ring[(at + k) % 4];
  return Math.sign(m) * (flip ? over[f] : f);
});
/** The side `i` steps from the front: 0 front, 1 right, 2 back, 3 left. */
export const sideOf = ({ k, flip }: Hold, i: number) => {
  const f = ring[(i + k) % 4];
  return flip ? over[f] : f;
};
export const topOf = ({ flip }: Hold) => flip ? PURPLE : WHITE;
const inverse = (moves: number[]) => moves.slice().reverse().map((m) => -m);
/**
 * Where the child stands for a trick of this stage, so what they look for is in
 * sight. Side on for the first layers; almost straight on for the purple cross,
 * where "left to right" has to look like it; and a side further round for the
 * last two, whose corner is then the nearest one.
 */
export const viewFrom = ({ k, flip }: Hold, stage: number): Look => {
  const from = stage >= 4 ? (k + 3) % 4 : k;
  const base = stage === 3 ? { pitch: -40, yaw: -16 } : HOME;
  // Never more than half a turn from the usual place, so the cube does not spin far.
  const view = { pitch: base.pitch, yaw: base.yaw - 90 * (from === 3 ? -1 : from) };
  return flip ? flipView(view) : view;
};

const clamp = (p: number[]) => p.map((v) => Math.max(-2, Math.min(2, v)));
/** The tiles of the piece that belongs between these faces. */
export function piece(...faces: number[]): number[] {
  const at = [0, 0, 0];
  for (const f of faces) at[axis(f)] = f % 2 ? 2 : -2;
  return solved.flatMap((tile, i) => clamp(tile.position).join() === at.join() ? [i] : []);
}
const isHome = (cube: Cube, i: number) => cube[i].position.join() === solved[i].position.join();
const facesUp = (cube: Cube, i: number) => face(cube[i].position) === cube[i].colour;
export const homeCount = (cube: Cube, pieces: number[][]) => pieces.filter((p) => p.every((i) => isHome(cube, i))).length;
/** How much of the goal's count is reached. */
export const goalCount = (cube: Cube, goal: Goal) => goal.up
  ? goal.count.filter((p) => p.every((i) => facesUp(cube, i))).length : homeCount(cube, goal.count);
export const isDone = (cube: Cube, goal?: Goal) => goal
  ? goal.home.every((i) => isHome(cube, i)) && (goal.up ?? []).every((i) => facesUp(cube, i))
  : matched(cube) === names.length;

const pairs = ring.map((f, i) => [f, ring[(i + 1) % 4]]);
export const whiteEdges = ring.map((f) => piece(WHITE, f));
export const whiteCorners = pairs.map(([a, b]) => piece(WHITE, a, b));
export const middleEdges = pairs.map(([a, b]) => piece(a, b));
const colourOf = (tiles: number[], f: number) => tiles.filter((i) => solved[i].colour === f - 1);
const topEdges = ring.map((f) => colourOf(piece(PURPLE, f), PURPLE));
const topCorners = pairs.map(([a, b]) => colourOf(piece(PURPLE, a, b), PURPLE));

export const GOALS = {
  cross: { home: whiteEdges.flat(), count: whiteEdges },
  corner: { home: [...whiteEdges, ...whiteCorners].flat(), count: [...whiteEdges, ...whiteCorners] },
  middle: { home: [...whiteEdges, ...whiteCorners, ...middleEdges].flat(), count: middleEdges },
  edges: { home: [...whiteEdges, ...whiteCorners, ...middleEdges].flat(), up: topEdges.flat(), count: topEdges },
  top: { home: [...whiteEdges, ...whiteCorners, ...middleEdges].flat(), up: [...topEdges, ...topCorners].flat(), count: [...topEdges, ...topCorners] },
} satisfies Record<string, Goal>;

const part = (name: PartName, turns: string): Part => ({ name, moves: parseMoves(turns) });

/** Every trick, once. The lessons, the guide and the trick card all read these. */
export const TRICKS = {
  up: [part("up", "F2")],
  corner: [part("open", "R'"), part("slide", "D'"), part("close", "R"), part("back", "D")],
  right: [part("away", "U"), part("pick", "R U' R'"), part("turn", "U'"), part("drop", "F' U F")],
  left: [part("away", "U'"), part("pick", "L' U L"), part("turn", "U"), part("drop", "F U' F'")],
  edges: [part("open", "F"), part("go", "R U R' U'"), part("close", "F'")],
  top: [part("first", "R U R'"), part("over", "U"), part("second", "R U2 R'")],
  swap: [part("go", "R U R' U'"), part("swing", "R' F R2"), part("twist", "U' R' U'"), part("finish", "R U R' F'")],
  // The trick for the top, on the right and then, mirrored, in front.
  three: [part("first", "R U R'"), part("over", "U"), part("second", "R U2 R'"), part("first", "F' U' F"), part("over", "U'"), part("second", "F' U2 F")],
} satisfies Record<string, Part[]>;

/** Lay a trick out turn by turn. The very last "slide back" is not needed: the piece is already home. */
export function layOut(parts: Part[], hold: Hold, repeat = 1): Pick<Puzzle, "solution" | "partOf" | "parts"> {
  const turned = parts.map((p) => ({ ...p, moves: place(p.moves, hold) }));
  const solution: number[] = [];
  const partOf: number[] = [];
  for (let n = 0; n < repeat; n++) turned.forEach((p, i) => {
    if (p.name === "back" && n === repeat - 1) return;
    for (const m of p.moves) { solution.push(m); partOf.push(i); }
  });
  return { solution, partOf, parts: repeat > 1 ? turned : turned.filter((p) => p.name !== "back") };
}

const STAGE_OF = { cross: 0, corner: 1, middle: 2, edges: 3, top: 4, cube: 5 };

function puzzle(kind: Puzzle["kind"], hold: Hold, parts: Part[], look: number[] | ((cube: Cube) => number[]), repeat = 1): Puzzle {
  const laid = layOut(parts, hold, repeat);
  const moves = inverse(laid.solution);
  return {
    ...laid, moves, kind, goal: kind === "cube" ? undefined : GOALS[kind], view: viewFrom(hold, STAGE_OF[kind]),
    look: typeof look === "function" ? look(moves.reduce(turn, solved)) : look,
  };
}

/** The tile showing on face `on`, at the place between these faces. */
export function tileAt(cube: Cube, on: number, ...others: number[]): number {
  const at = [0, 0, 0];
  for (const f of [on, ...others]) at[axis(f)] = (f % 2 ? 1 : -1) * (f === on ? 3 : 2);
  return cube.findIndex((t) => t.position.join() === at.join());
}

const turnTo = (name: PartName, turns: string, parts: Part[]) => [part(name, turns), ...parts];

/** Lesson 5. White edges to bring up; to slide under their colour first; three of them; one stuck at the side. */
function crossPuzzle(step: number, k: number): Puzzle {
  const hold = { k, flip: false };
  const at = (i: number) => piece(WHITE, sideOf(hold, i));
  if (step === 1) return puzzle("cross", hold, [part("up", "F2"), part("up", "R2")], [at(0), at(1)].flat());
  if (step === 2) return puzzle("cross", hold, [part("under", "D"), part("up", "F2"), part("up", "R2")], [at(0), at(1)].flat());
  if (step === 3) return puzzle("cross", hold, [part("under", "D'"), part("up", "L2"), part("up", "F2"), part("up", "R2")], [at(3), at(0), at(1)].flat());
  return { ...puzzle("cross", hold, [part("down", "R' D' R"), part("up", "F2")], at(0)), isNew: true };
}

/** Lesson 6. Open, slide, close; then a corner to bring under first; then one that needs it three times. */
function cornerPuzzle(step: number, k: number): Puzzle {
  const hold = { k, flip: false };
  const corner = piece(WHITE, sideOf(hold, 0), sideOf(hold, 1));
  if (step === 1) return puzzle("corner", hold, TRICKS.corner, corner);
  if (step === 2) return puzzle("corner", hold, turnTo("under", "D", TRICKS.corner), corner);
  return puzzle("corner", hold, TRICKS.corner, corner, 3);
}

/** Lesson 7. An edge that goes right; one that goes left; one that has to meet its colour first. */
function middlePuzzle(step: number, k: number): Puzzle {
  const hold = { k, flip: true };
  const edge = piece(sideOf(hold, 0), sideOf(hold, step === 2 ? 3 : 1));
  if (step === 1) return puzzle("middle", hold, TRICKS.right, edge);
  if (step === 2) return puzzle("middle", hold, TRICKS.left, edge);
  return puzzle("middle", hold, turnTo("meet", "U'", TRICKS.right), edge);
}

const purpleOnTop = (cube: Cube, tiles: number[][]) => tiles.flat().filter((i) => facesUp(cube, i));

/** Lesson 8. The line; the line lying the wrong way; the corner shape, which becomes a line. */
function edgesPuzzle(step: number, k: number): Puzzle {
  const hold = { k, flip: true };
  const line = (cube: Cube) => purpleOnTop(cube, topEdges);
  if (step === 1) return puzzle("edges", hold, TRICKS.edges, line);
  if (step === 2) return puzzle("edges", hold, turnTo("line", "U", TRICKS.edges), line);
  return puzzle("edges", hold, TRICKS.edges, line, 2);
}

/** Lesson 9. One purple corner at the front left; one to bring there; none on top, so the trick is done twice. */
function topPuzzle(step: number, k: number): Puzzle {
  const hold = { k, flip: true };
  const corner = (cube: Cube) => purpleOnTop(cube, topCorners);
  if (step === 1) return puzzle("top", hold, TRICKS.top, corner);
  if (step === 2) return puzzle("top", hold, turnTo("place", "U", TRICKS.top), corner);
  return puzzle("top", hold, TRICKS.top, (cube) => [tileAt(cube, sideOf(hold, 3), topOf(hold), sideOf(hold, 0))], 2);
}

/** Lesson 10. Swap two corners; bring the matching corners to the left first; move the last three edges. */
function swapPuzzle(step: number, k: number): Puzzle {
  const hold = { k, flip: true };
  const [front, right, back, left] = [0, 1, 2, 3].map((i) => sideOf(hold, i));
  const pair = (side: number, ...ends: number[]) => (cube: Cube) => ends.map((f) => tileAt(cube, side, topOf(hold), f));
  if (step === 1) return puzzle("cube", hold, TRICKS.swap, pair(left, front, back));
  if (step === 2) return puzzle("cube", hold, turnTo("place", "U", TRICKS.swap), pair(front, left, right));
  // The finished side hides at the back; these are two of the three edges still to move.
  return { ...puzzle("cube", hold, TRICKS.three, (cube) => [tileAt(cube, left, topOf(hold)), tileAt(cube, front, topOf(hold))]), isNew: true };
}

/** The six steps of a full solve, in order. Lesson params name a trick by its place here. */
export const STAGES = ["cross", "corners", "middle", "edges", "sune", "swap"] as const;
export type Stage = typeof STAGES[number];
const MAKERS = [crossPuzzle, cornerPuzzle, middlePuzzle, edgesPuzzle, topPuzzle, swapPuzzle];
/** The tricks of a stage, as the card shows them. */
export const cardFor = (stage: number) => stage === 5 ? [swapPuzzle(1, 0), swapPuzzle(3, 0)] : [MAKERS[stage](1, 0)];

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
  const step = setup.practice ? 2 : index;
  if (technique !== undefined) return MAKERS[technique](step, k);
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
