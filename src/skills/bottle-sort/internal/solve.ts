import { isPointless, isSolvedRack, legalPours, pour, signature } from "./pour";
import type { Pour, Rack } from "./types";
import { UNIFORM, type Goal } from "./goal";

/**
 * How few pours a rack can be finished in.
 *
 * Reverse-generation already guarantees a rack is solvable, so this is not a
 * safety net — it is the measure that lets a lesson say "solvable in at most
 * n" instead of hoping, and it is what a move budget is set from. It also
 * gives the deadlock check something independent to be tested against.
 */

/** Beyond this many states the answer is not worth the wait. */
// Lower than it was. A rack a search this wide cannot finish is one the
// generator should redraw rather than wait for, and every rack the lessons
// actually deal solves far inside it.
export const SEARCH_BUDGET = 24_000;
/** Dealing tries many racks in a row, so it drops a slow one early: a phone must not wait. */
export const DEAL_BUDGET = 5_000;

export interface Solution {
  /** The pours of a shortest solution, or `null` when none was found. */
  path: Pour[] | null;
  /** The search ran out of budget: `null` then means "not known", not "impossible". */
  gaveUp: boolean;
  /** States examined. Reported so a slow lesson spec is visible, not mysterious. */
  visited: number;
}

interface Step { rack: Rack; move?: Pour; before?: Step }

const pathTo = (last: Step): Pour[] => {
  const path: Pour[] = [];
  for (let at: Step | undefined = last; at?.move; at = at.before) path.unshift(at.move);
  return path;
};

/**
 * Breadth-first, so the first solution found is the shortest.
 *
 * Bottles are interchangeable unless the lesson makes one special, and
 * `signature` collapses those orderings into a single state — without that the
 * frontier explodes on six colours and the search never returns.
 */
export function solveRack(start: Rack, goal: Goal = UNIFORM, budget = SEARCH_BUDGET): Solution {
  if (isSolvedRack(start, goal)) return { path: [], gaveUp: false, visited: 0 };

  const seen = new Set<string>([signature(start)]);
  let frontier: Step[] = [{ rack: start }];
  let visited = 0;

  while (frontier.length) {
    const nextFrontier: Step[] = [];
    for (const before of frontier) {
      for (const move of legalPours(before.rack, goal)) {
        // A whole bottle tipped into an empty one is the same position wearing
        // different labels; exploring it doubles the search for nothing.
        if (isPointless(before.rack, move.from, move.to, goal)) continue;
        const rack = pour(before.rack, move.from, move.to, goal);
        const key = signature(rack);
        if (seen.has(key)) continue;
        seen.add(key);
        visited += 1;
        const step: Step = { rack, move, before };
        if (isSolvedRack(rack, goal)) return { path: pathTo(step), gaveUp: false, visited };
        if (visited > budget) return { path: null, gaveUp: true, visited };
        nextFrontier.push(step);
      }
    }
    frontier = nextFrontier;
  }
  return { path: null, gaveUp: false, visited };
}

/** The length of a shortest solution, or `null` if none was found. */
export function minimumPours(start: Rack, goal: Goal = UNIFORM, budget = SEARCH_BUDGET): { moves: number | null; visited: number } {
  const { path, visited } = solveRack(start, goal, budget);
  return { moves: path ? path.length : null, visited };
}

/** What Koda knows about the rack on screen: the way to finish it from here. */
export interface Plan extends Solution { rack: Rack }

const sameRack = (a: Rack, b: Rack) =>
  a.length === b.length && a.every((x, i) => x.seg.length === b[i].seg.length && x.seg.every((c, k) => c === b[i].seg[k]));

/** The plan for `rack`. Following the last plan costs nothing; only a surprise is searched again. */
export function nextPlan(last: Plan | null, rack: Rack, goal: Goal): Plan {
  if (last && sameRack(last.rack, rack)) return last;
  const step = last?.path?.[0];
  if (last?.path && step && sameRack(pour(last.rack, step.from, step.to, goal), rack)) {
    return { ...last, rack, path: last.path.slice(1) };
  }
  return { ...solveRack(rack, goal), rack };
}
