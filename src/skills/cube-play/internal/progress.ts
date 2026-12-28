import { solved, turn, type Cube } from "../cube";
import { homeCount, piece } from "./tricks";

/**
 * The turns so far, tidied: a turn and its opposite cancel, and three turns one
 * way are one turn the other way. So a child who turns back by hand is back on
 * the route, just as if they had tapped Undo.
 */
export function tidy(history: readonly number[]): number[] {
  const runs: { face: number; n: number }[] = [];
  for (const move of history) {
    const last = runs[runs.length - 1];
    if (last?.face === Math.abs(move)) {
      last.n = (last.n + Math.sign(move) + 4) % 4;
      if (!last.n) runs.pop();
    } else runs.push({ face: Math.abs(move), n: move > 0 ? 1 : 3 });
  }
  return runs.flatMap(({ face, n }) => n === 3 ? [-face] : Array<number>(n).fill(face));
}

/** Turns in common with the route from its start. */
const together = (path: readonly number[], plan: readonly number[]) => {
  let n = 0;
  while (n < path.length && path[n] === plan[n]) n++;
  return n;
};

const FACES = [1, 2, 3, 4, 5, 6];
const EDGES = FACES.flatMap((a) => FACES.filter((b) => b > a).map((b) => piece(a, b))).filter((p) => p.length === 2);
const CORNERS = [1, 2].flatMap((a) => [3, 4].flatMap((b) => [5, 6].map((c) => piece(a, b, c))));
const ALL = [...EDGES, ...CORNERS];

const percent = (part: number, whole: number) => Math.max(0, Math.min(100, Math.round(part / whole * 100)));

/**
 * How far this puzzle has come, 0–100, when a route home is known.
 *
 * Counted in turns, not in matching colours: in the middle of a trick the cube
 * looks worse although the child is doing it right. A turn off the route counts
 * back, because it has to be undone. A goal reached piece by piece (the white
 * cross, in any order) counts its pieces instead when that is further.
 */
export function routePercent(moves: number[], plan: number[], history: number[], goalPieces?: number[][]): number {
  const path = tidy(history);
  const shared = together(path, plan);
  const left = plan.length - shared + (path.length - shared);
  const byRoute = percent(plan.length - left, plan.length);
  if (!goalPieces) return byRoute;
  const start = moves.reduce(turn, solved);
  const first = homeCount(start, goalPieces);
  const now = homeCount(history.reduce(turn, start), goalPieces);
  return Math.max(byRoute, percent(now - first, goalPieces.length - first));
}

/** With no route to measure against: how many of the 20 moving pieces are home. */
export const piecesPercent = (cube: Cube) => percent(homeCount(cube, ALL), ALL.length);
export const movingPieces = ALL.length;
