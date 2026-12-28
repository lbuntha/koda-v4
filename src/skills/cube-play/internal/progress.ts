import { solved, turn, type Cube } from "../cube";
import { goalCount, homeCount, piece, type Goal } from "./tricks";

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

/**
 * Where the child is on a route: `at` turns done, and the turns `off` it that
 * would have to be undone. Followed one turn at a time, because a trick done
 * twice can close a side and open it again, which leaves no trace in the cube.
 */
export function follow(plan: readonly number[], history: readonly number[]): { at: number; off: number[] } {
  let at = 0;
  let off: number[] = [];
  for (const move of history) {
    if (!off.length && move === plan[at]) { at++; continue; }
    if (!off.length && at > 0 && move === -plan[at - 1]) { at--; continue; }
    off = tidy([...off, move]);
    // Two turns the other way are the same half turn.
    while (off.length && off[0] === plan[at]) { off = off.slice(1); at++; }
  }
  return { at, off };
}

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
export function routePercent(moves: number[], plan: number[], history: number[], goal?: Goal): number {
  const { at, off } = follow(plan, history);
  const byRoute = percent(at - off.length, plan.length);
  if (!goal) return byRoute;
  const start = moves.reduce(turn, solved);
  const first = goalCount(start, goal);
  const now = goalCount(history.reduce(turn, start), goal);
  // Purple tiles turn up and down inside a trick, so only pieces at home may count.
  if (goal.up || first === goal.count.length) return byRoute;
  return Math.max(byRoute, percent(now - first, goal.count.length - first));
}

/** With no route to measure against: how many of the 20 moving pieces are home. */
export const piecesPercent = (cube: Cube) => percent(homeCount(cube, ALL), ALL.length);
export const movingPieces = ALL.length;
