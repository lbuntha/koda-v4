import { PIECES, bounds, coverage, polygonFor, type Placement, type Puzzle } from "./geometry";

interface Candidate {
  pose: Placement;
  cells: bigint;
}

interface SearchBoard {
  cells: Map<string, bigint>;
  target: bigint;
  candidates: Candidate[][];
}

const searchBoards = new WeakMap<Puzzle, SearchBoard>();

function searchBoard(puzzle: Puzzle): SearchBoard {
  const cached = searchBoards.get(puzzle);
  if (cached) return cached;

  const cells = new Map([...puzzle.target].map((cell, index) => [cell, 1n << BigInt(index)]));
  const target = (1n << BigInt(cells.size)) - 1n;
  const candidates: Candidate[][] = [...cells].map(() => []);
  const { left, top, right, bottom } = bounds(puzzle.outline);
  for (const piece of puzzle.pieces) {
    const seen = new Set<bigint>();
    for (const flipped of PIECES[piece].name === "parallelogram" ? [false, true] : [false]) {
      for (let turns = 0; turns < 4; turns++) {
        const pose = { piece, x: 0, y: 0, turns, flipped };
        const shape = bounds(polygonFor(pose));
        for (let y = top; y <= bottom - shape.bottom; y++) {
          for (let x = left; x <= right - shape.right; x++) {
            const placement = { ...pose, x, y };
            const mask = maskFor(cells, placement);
            if (!mask || seen.has(mask)) continue;
            seen.add(mask);
            const candidate = { cells: mask, pose: placement };
            for (let index = 0; index < candidates.length; index++) {
              if (mask & (1n << BigInt(index))) candidates[index].push(candidate);
            }
          }
        }
      }
    }
  }

  const result = { cells, target, candidates };
  searchBoards.set(puzzle, result);
  return result;
}

function maskFor(cells: Map<string, bigint>, pose: Placement): bigint {
  let mask = 0n;
  for (const cell of coverage(polygonFor(pose))) {
    const bit = cells.get(cell);
    if (!bit) return 0n;
    mask |= bit;
  }
  return mask;
}

/** Find one completion of the current silhouette using only the unplaced pieces. */
export function solveFrom(puzzle: Puzzle, placed: Placement[]): Placement[] | undefined {
  if (!puzzle.solution.length) return;
  const board = searchBoard(puzzle);
  let occupied = 0n;
  let remaining = puzzle.pieces.reduce((mask, piece) => mask | (1 << piece), 0);
  for (const pose of placed) {
    const mask = maskFor(board.cells, pose);
    const piece = 1 << pose.piece;
    if (!mask || (occupied & mask) || !(remaining & piece)) return;
    occupied |= mask;
    remaining &= ~piece;
  }

  let budget = 12000;
  function search(filled: bigint, pieces: number): Placement[] | undefined {
    if (filled === board.target) return pieces ? undefined : [];
    if (!pieces || --budget <= 0) return;

    // Start with the most constrained empty cell so tight corners are resolved first.
    let options: Candidate[] | undefined;
    for (let cell = 0; cell < board.candidates.length; cell++) {
      if (filled & (1n << BigInt(cell))) continue;
      const fits = board.candidates[cell].filter(({ pose, cells }) => (pieces & (1 << pose.piece)) && !(filled & cells));
      if (!fits.length) return;
      if (!options || fits.length < options.length) options = fits;
    }

    for (const candidate of options ?? []) {
      const tail = search(filled | candidate.cells, pieces & ~(1 << candidate.pose.piece));
      if (tail) return [candidate.pose, ...tail];
      if (budget <= 0) return;
    }
  }

  return search(occupied, remaining);
}
