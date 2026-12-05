import { PIECES, PUZZLES, transformed, type Puzzle, type PuzzleId } from "./geometry";
import { mysteryPuzzle, shapeKey } from "./mystery";
import { pick, randInt, seededRandom, shuffle } from "./rng";

/** Which ways round a puzzle may appear: as authored, any quarter turn, or any turn and mirror. */
export type Vary = "none" | "turn" | "all";

/** A pool entry: a hand-made puzzle, or a mystery shape of that many pieces made fresh. */
export type PoolEntry = PuzzleId | `mystery${3 | 4 | 5 | 6 | 7}`;

const PARALLELOGRAM = PIECES.findIndex((piece) => piece.name === "parallelogram");

const slotKey = (puzzle: Puzzle) =>
  [shapeKey(puzzle.target), ...puzzle.slots.map((slot) => [...slot].sort().join(" ")).sort()].join("|");

/** True when the authored answer turns the parallelogram over. */
export const needsFlip = (puzzle: Puzzle) =>
  puzzle.solution.some((pose) => pose.piece === PARALLELOGRAM && pose.flipped);

const cache = new Map<string, Puzzle[]>();

/**
 * Every distinct way round a puzzle can be shown. Two ways count once when they
 * have the same outline and the same inside lines. With `flip`, only the ways
 * whose answer needs the parallelogram turned over.
 */
export function orientations(id: PuzzleId, vary: Vary = "all", flip = false): Puzzle[] {
  const key = `${id}:${vary}:${flip}`;
  const known = cache.get(key);
  if (known) return known;
  const base = PUZZLES[id];
  const seen = new Set<string>();
  const ways: Puzzle[] = [];
  const mirrors = vary === "all" ? [false, true] : [false];
  const turns = vary === "none" ? [0] : [0, 1, 2, 3];
  for (const mirror of mirrors) {
    for (const turn of turns) {
      const way = turn || mirror ? transformed(base, `${id}@${turn}${mirror ? "m" : ""}`, turn, mirror) : base;
      const shape = slotKey(way);
      if (seen.has(shape)) continue;
      seen.add(shape);
      ways.push(way);
    }
  }
  const flipped = ways.filter(needsFlip);
  const result = flip && flipped.length ? flipped : ways;
  cache.set(key, result);
  return result;
}

let handMade: Set<string> | undefined;
/** Shape keys of every hand-made outline, every way round, so a mystery shape is always new. */
function handMadeShapes() {
  handMade ??= new Set((Object.keys(PUZZLES) as PuzzleId[])
    .filter((id) => PUZZLES[id].solution.length)
    .flatMap((id) => orientations(id, "all").map((way) => shapeKey(way.target))));
  return handMade;
}

/**
 * The puzzles of one round. The same seed always gives the same round, so every
 * player in a race sees the same puzzles. No entry repeats until the pool runs
 * out, and the same entry never comes twice in a row when the pool has two.
 */
export function drawPuzzles({ pool, count, vary = "all", flip = false, seed }: {
  pool: readonly PoolEntry[];
  count: number;
  vary?: Vary;
  flip?: boolean;
  seed: string;
}): Puzzle[] {
  const rand = seededRandom(`${seed}:draw`);
  const order: PoolEntry[] = [];
  while (order.length < count) {
    const batch = shuffle(rand, pool);
    if (order.length && batch.length > 1 && batch[0] === order[order.length - 1]) {
      [batch[0], batch[1]] = [batch[1], batch[0]];
    }
    order.push(...batch);
  }
  const used = new Set<string>();
  return order.slice(0, count).map((entry, index) => {
    const match = /^mystery(\d)$/.exec(entry);
    if (match) {
      return mysteryPuzzle(seededRandom(`${seed}:mystery:${index}`), `${entry}-${seed}-${index}`, Number(match[1]), handMadeShapes());
    }
    // A repeated entry comes back a different way round while one is left.
    const ways = orientations(entry as PuzzleId, vary, flip);
    const fresh = ways.filter((way) => !used.has(way.id));
    const chosen = pick(rand, fresh.length ? fresh : ways);
    used.add(chosen.id);
    return chosen;
  });
}

/** Seeded starting turns for the tray, so the child has to work out each angle. */
export function trayTurns(puzzle: Puzzle, seed: string): Record<number, number> {
  const rand = seededRandom(`${seed}:tray:${puzzle.id}`);
  return Object.fromEntries(puzzle.pieces.map((piece) => [piece, randInt(rand, 0, 3)]));
}
