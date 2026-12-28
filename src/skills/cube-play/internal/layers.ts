import { face, matched, solved, turn, type Cube } from "../cube";
import {
  GOALS, STAGES, TRICKS, WHITE, PURPLE, homeCount, isDone, layOut, middleEdges, piece, sideOf, tileAt, topOf, viewFrom,
  whiteCorners, whiteEdges, type Hold, type Look, type Part, type PartName, type Puzzle,
} from "./tricks";
import { parseMoves } from "./notation";

/** One go at a trick, on the way to a solved cube. */
export interface Step extends Pick<Puzzle, "parts" | "partOf" | "solution"> {
  /** Index into STAGES. */
  stage: number;
  view: Look;
}

const SIDES = [0, 1, 2, 3];
/** Quarter turns 1, 2, 3 of a face, the short way. */
const quarter = (letter: string, n: number) => n === 3 ? `${letter}'` : n === 2 ? `${letter}2` : letter;

/**
 * Solve a cube the way the lessons teach it: white cross, white corners, middle
 * layer, purple cross, purple top, last pieces. Much longer than the machine's
 * answer, but every turn belongs to a trick the child has met, so the guide can
 * say why. Pieces already home stay home: a child who asks for help half-way
 * keeps what they have done.
 */
export function solveByLayers(start: Cube): Step[] {
  let cube = start;
  const steps: Step[] = [];
  const colour = (i: number) => cube[i].colour + 1;
  const on = (i: number) => face(cube[i].position) + 1;
  function go(stage: number, hold: Hold, parts: Part[]) {
    const laid = layOut(parts, hold, 1);
    cube = laid.solution.reduce(turn, cube);
    steps.push({ ...laid, stage, view: viewFrom(hold, stage) });
  }
  const one = (name: PartName, turns: string): Part => ({ name, moves: parseMoves(turns) });
  /** How many turns of `letter` first make `ok` true, or 0. */
  function turnsUntil(letter: string, hold: Hold, ok: () => boolean): number {
    const kept = cube;
    const [move] = layOut([one("under", letter)], hold).solution;
    try {
      for (let n = 0; n < 4; n++) { if (ok()) return n; cube = turn(cube, move); }
      throw new Error("no turn fits");
    } finally { cube = kept; }
  }
  const lead = (name: PartName, letter: string, n: number) => n ? [one(name, quarter(letter, n))] : [];
  const guard = (n: number) => { if (n > 40) throw new Error("the tricks do not finish this cube"); };

  // 1. White edges: down to the bottom, under their own colour, up.
  for (const k of SIDES) for (let n = 0; homeCount(cube, [whiteEdges[k]]) === 0; n++) {
    guard(n);
    const hold = { k, flip: false };
    const own = sideOf(hold, 0);
    const [white, other] = whiteEdges[k].slice().sort((a) => solved[a].colour === WHITE - 1 ? -1 : 1);
    if (on(white) === PURPLE) {
      go(0, hold, [...lead("under", "D", turnsUntil("D", hold, () => on(other) === own)), ...TRICKS.up]);
      continue;
    }
    if (on(white) === WHITE) { // on top, but over the wrong colour
      go(0, { k: SIDES.find((i) => sideOf({ k: i, flip: false }, 0) === on(other))!, flip: false }, [one("down", "F2")]);
      continue;
    }
    const at = on(white), next = on(other);
    if (next === WHITE || next === PURPLE) { // facing sideways: turn it into the middle first
      go(0, { k: SIDES.find((i) => sideOf({ k: i, flip: false }, 0) === at)!, flip: false }, [one("down", next === WHITE ? "F" : "F'")]);
      if (next === PURPLE) {
        // That turn may have moved a finished edge out of the top. Take this one away, then put the side back.
        const side = SIDES.find((i) => sideOf({ k: i, flip: false }, 0) === at)!;
        bringDown(white, other);
        go(0, { k: side, flip: false }, [one("close", "F")]);
      }
      continue;
    }
    bringDown(white, other);
  }
  /** An edge in the middle layer: its side carries it down, the bottom takes it away, the side returns. */
  function bringDown(white: number, other: number) {
    const side = SIDES.find((i) => sideOf({ k: i, flip: false }, 0) === on(other))!;
    const from = on(white);
    // The trick is written for the side on the right; its white tile faces the front or the back.
    const front = { k: (side + 3) % 4, flip: false };
    go(0, front, [from === sideOf(front, 0) ? one("down", "R' D' R") : one("down", "R D R'")]);
  }

  // 2. White corners: under their place, then open, slide, close until home.
  for (let n = 0; homeCount(cube, whiteCorners) < 4; n++) {
    guard(n);
    const missing = SIDES.filter((k) => homeCount(cube, [whiteCorners[k]]) === 0);
    const low = missing.find((k) => whiteCorners[k].some((i) => on(i) === PURPLE));
    if (low === undefined) { // stuck on top in the wrong place: the same trick takes it out
      go(1, { k: missing[0], flip: false }, TRICKS.corner);
      continue;
    }
    const hold = { k: low, flip: false };
    const under = turnsUntil("D", hold, () => {
      const here = [PURPLE, sideOf(hold, 0), sideOf(hold, 1)];
      return whiteCorners[low].every((i) => here.includes(on(i)));
    });
    go(1, hold, [...lead("under", "D", under), ...TRICKS.corner]);
  }

  // 3. The middle. The cube is upside down from here on.
  for (let n = 0; homeCount(cube, middleEdges) < 4; n++) {
    guard(n);
    const ready = SIDES.map((k) => ({ k, flip: true })).flatMap((hold) => SIDES.flatMap((from) => {
      const side = tileAt(cube, sideOf(hold, from), PURPLE), top = tileAt(cube, PURPLE, sideOf(hold, from));
      return colour(side) === sideOf(hold, 0) && colour(top) !== PURPLE ? [{ hold, side, top }] : [];
    }))[0];
    if (!ready) { // every edge on top has purple: take a wrong one out of the middle
      const k = SIDES.find((i) => {
        const hold = { k: i, flip: true };
        return homeCount(cube, [piece(sideOf(hold, 0), sideOf(hold, 1))]) === 0;
      })!;
      go(2, { k, flip: true }, TRICKS.right);
      continue;
    }
    const { hold, side, top } = ready;
    const meet = turnsUntil("U", hold, () => on(side) === sideOf(hold, 0));
    go(2, hold, [...lead("meet", "U", meet), ...(colour(top) === sideOf(hold, 1) ? TRICKS.right : TRICKS.left)]);
  }

  // 4–6. The top, always from the same side.
  const hold: Hold = { k: 0, flip: true };
  const up = topOf(hold);
  const s = (i: number) => sideOf(hold, (i + 4) % 4);
  const topIs = (...sides: number[]) => colour(tileAt(cube, up, ...sides.map(s))) === PURPLE;

  for (let n = 0; !isDone(cube, GOALS.edges); n++) {
    guard(n);
    const count = SIDES.filter((i) => topIs(i)).length;
    const straight = topIs(0) === topIs(2);
    const turns = count === 0 ? 0 : turnsUntil("U", hold, () => straight ? topIs(1) && topIs(3) : topIs(2) && topIs(3));
    go(3, hold, [...lead("line", "U", turns), ...TRICKS.edges]);
  }
  for (let n = 0; !isDone(cube, GOALS.top); n++) {
    guard(n);
    const count = SIDES.filter((i) => topIs(i, (i + 1) % 4)).length;
    const purpleOn = (side: number, other: number) => colour(tileAt(cube, s(side), up, s(other))) === PURPLE;
    const turns = turnsUntil("U", hold, () => count === 1 ? topIs(3, 0) : count === 0 ? purpleOn(3, 0) : purpleOn(0, 3));
    go(4, hold, [...lead("place", "U", turns), ...TRICKS.top]);
  }
  const corner = (side: number, end: number) => colour(tileAt(cube, s(side), up, s(end)));
  const pair = (side: number) => corner(side, side - 1) === corner(side, side + 1);
  for (let n = 0; !SIDES.every(pair); n++) {
    guard(n);
    const turns = SIDES.some(pair) ? turnsUntil("U", hold, () => pair(3)) : 0;
    go(5, hold, [...lead("place", "U", turns), ...TRICKS.swap]);
  }
  const whole = (side: number) => colour(tileAt(cube, s(side), up)) === corner(side, side + 1);
  for (let n = 0; !SIDES.every(whole); n++) {
    guard(n);
    const turns = SIDES.some(whole) ? turnsUntil("U", hold, () => whole(2)) : 0;
    go(5, hold, [...lead("place", "U", turns), ...TRICKS.three]);
  }
  const last = turnsUntil("U", hold, () => matched(cube) === 6);
  if (last) go(5, hold, lead("match", "U", last));
  return steps;
}

/** The stage a cube is at: the first one still to do, or all of them. */
export const stageOf = (cube: Cube) => solveByLayers(cube)[0]?.stage ?? STAGES.length;
