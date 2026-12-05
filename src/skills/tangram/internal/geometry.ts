export type Point = readonly [x: number, y: number];
export type Polygon = readonly Point[];

export const BOARD_SIZE = 10;

const LARGE_TRIANGLE = [[0, 0], [4, 0], [2, 2]] as const;
const SMALL_TRIANGLE = [[0, 0], [2, 0], [1, 1]] as const;

export const PIECES = [
  { name: "largeOne", color: "#a78bfa", edge: "#7044cb", shape: LARGE_TRIANGLE },
  { name: "largeTwo", color: "#65b8ff", edge: "#2378d1", shape: LARGE_TRIANGLE },
  { name: "medium", color: "#62dfb3", edge: "#16866b", shape: [[0, 0], [2, 0], [0, 2]] },
  { name: "smallOne", color: "#ff8f87", edge: "#d2454b", shape: SMALL_TRIANGLE },
  { name: "smallTwo", color: "#ffa2bf", edge: "#cb4e82", shape: SMALL_TRIANGLE },
  { name: "square", color: "#77e3ed", edge: "#2292a6", shape: [[1, 0], [2, 1], [1, 2], [0, 1]] },
  { name: "parallelogram", color: "#ffb579", edge: "#cc653d", shape: [[1, 0], [3, 0], [2, 1], [0, 1]] },
] as const satisfies readonly { name: string; color: string; edge: string; shape: Polygon }[];

export interface Placement {
  piece: number;
  x: number;
  y: number;
  turns: number;
  flipped: boolean;
}

export function bounds(polygon: Polygon) {
  const xs = polygon.map(([x]) => x);
  const ys = polygon.map(([, y]) => y);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

export function polygonFor({ piece, x, y, turns, flipped }: Placement): Polygon {
  let polygon: Polygon = PIECES[piece].shape.map(([px, py]) => [flipped ? -px : px, py]);
  for (let turn = 0; turn < turns; turn++) polygon = polygon.map(([px, py]) => [-py, px]);
  const { left, top } = bounds(polygon);
  return polygon.map(([px, py]) => [px - left + x, py - top + y]);
}

function contains(polygon: Polygon, x: number, y: number): boolean {
  let inside = false;
  for (let i = 0; i < polygon.length; i++) {
    const [ax, ay] = polygon[i];
    const [bx, by] = polygon[(i + 1) % polygon.length];
    if ((ay > y) !== (by > y) && x < ax + (y - ay) * (bx - ax) / (by - ay)) inside = !inside;
  }
  return inside;
}

// Every edge follows a grid line or a cell diagonal. The four samples are
// strictly inside the atomic triangles made by a unit cell's two diagonals.
const SAMPLES = [[3, 1], [5, 3], [3, 5], [1, 3]] as const;
export function coverage(polygon: Polygon): Set<string> {
  const cells = new Set<string>();
  const { left, top, right, bottom } = bounds(polygon);
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      SAMPLES.forEach(([dx, dy], index) => {
        if (contains(polygon, x + dx / 6, y + dy / 6)) cells.add(`${x},${y},${index}`);
      });
    }
  }
  return cells;
}

export const sameCoverage = (a: Set<string>, b: Set<string>) =>
  a.size === b.size && [...a].every((cell) => b.has(cell));

const subset = (a: Set<string>, b: Set<string>) => [...a].every((cell) => b.has(cell));

export interface Puzzle {
  id: string;
  outline: Polygon;
  solution: Placement[];
  target: Set<string>;
  pieces: number[];
  slots: Set<string>[];
}

export type Pose = readonly [x: number, y: number, turns: number, flipped?: boolean];

export function makePuzzle(id: string, outline: Polygon, poses: readonly Pose[], pieces = PIECES.map((_, index) => index)): Puzzle {
  const { left, top, right, bottom } = bounds(outline);
  const dx = Math.floor((BOARD_SIZE - right - left) / 2);
  const dy = Math.floor((BOARD_SIZE - bottom - top) / 2);
  const centered: Polygon = outline.map(([x, y]) => [x + dx, y + dy]);
  const solution = poses.map(([x, y, turns, flipped = false], index) => ({
    piece: pieces[index], x: x + dx, y: y + dy, turns, flipped,
  }));
  return { id, outline: centered, solution, pieces, target: coverage(centered), slots: solution.map((p) => coverage(polygonFor(p))) };
}

const square = makePuzzle("square", [[0, 0], [4, 0], [4, 4], [0, 4]], [
  [0, 0, 0], [2, 0, 1], [0, 2, 3], [1, 2, 2], [0, 0, 3], [0, 1, 0], [1, 3, 0, true],
]);
const arrow = makePuzzle("arrow", [[0, 0], [2, 2], [4, 0], [6, 2], [4, 4], [0, 4]], [
  [2, 2, 0], [2, 0, 2], [0, 2, 3], [1, 2, 2], [0, 0, 3], [0, 1, 0], [1, 3, 0, true],
]);
const triangle = makePuzzle("triangle", [[4, 0], [8, 4], [0, 4]], [
  [2, 0, 1], [0, 2, 2], [4, 2, 3], [5, 2, 2], [4, 0, 3], [4, 1, 0], [5, 3, 0, true],
]);

export function canPlace(puzzle: Puzzle, placement: Placement, placed: Placement[], guided: boolean): boolean {
  const cells = coverage(polygonFor(placement));
  if (!puzzle.pieces.includes(placement.piece)) return false;
  if (guided ? !puzzle.slots.some((slot) => sameCoverage(cells, slot)) : !subset(cells, puzzle.target)) return false;
  return placed.every((other) => other.piece !== placement.piece &&
    [...coverage(polygonFor(other))].every((cell) => !cells.has(cell)));
}

/** The nearest spot within `reach` board units of the drop where the piece fits. */
export function snapPlacement(puzzle: Puzzle, pose: Placement, point: Point, placed: Placement[], guided: boolean, reach = 1.1) {
  const { left, right, top, bottom } = bounds(polygonFor(pose));
  const x = point[0] - (right - left) / 2;
  const y = point[1] - (bottom - top) / 2;
  const steps = Array.from({ length: 2 * Math.ceil(reach) + 1 }, (_, index) => index - Math.ceil(reach));
  const candidates = steps.flatMap((dy) => steps.map((dx) => {
    const candidate = { ...pose, x: Math.round(x) + dx, y: Math.round(y) + dy };
    return { candidate, distance: Math.hypot(candidate.x - x, candidate.y - y) };
  }));
  return candidates
    .filter(({ distance }) => distance <= reach)
    .sort((a, b) => a.distance - b.distance)
    .find(({ candidate }) => canPlace(puzzle, candidate, placed, guided))?.candidate;
}

/** The same puzzle turned a number of quarter turns, mirrored first when asked. */
export function transformed(source: Puzzle, id: string, turns: number, mirror = false): Puzzle {
  function transform(polygon: Polygon): Polygon {
    let next: Polygon = polygon.map(([x, y]) => [mirror ? -x : x, y]);
    for (let turn = 0; turn < turns; turn++) next = next.map(([x, y]) => [-y, x]);
    return next;
  }
  const poses = source.solution.map((placement): Pose => {
    const polygon = transform(polygonFor(placement));
    const { left, top } = bounds(polygon);
    const flipped = placement.piece === 6 && mirror !== placement.flipped;
    const target = coverage(polygon);
    const turn = [0, 1, 2, 3].find((turns) => sameCoverage(target, coverage(polygonFor({
      piece: placement.piece, x: left, y: top, turns, flipped,
    }))));
    if (turn === undefined) throw new Error(`Invalid transformed piece in ${id}`);
    return [left, top, turn, flipped];
  });
  return makePuzzle(id, transform(source.outline), poses, source.pieces);
}

const pairSquare = makePuzzle("pairSquare", [[1, 0], [2, 1], [1, 2], [0, 1]], [
  [0, 1, 0], [0, 0, 2],
], [3, 4]);
const pairTriangle = makePuzzle("pairTriangle", [[0, 0], [2, 0], [0, 2]], [
  [0, 0, 0], [0, 0, 3],
], [3, 4]);
const trioSquare = makePuzzle("trioSquare", [[0, 0], [2, 0], [2, 2], [0, 2]], [
  [0, 0, 0], [0, 1, 2], [1, 0, 1],
], [2, 3, 4]);
const slant = makePuzzle("slant", [[0, 0], [2, 0], [3, 1], [1, 1]], [
  [0, 0, 0, true],
], [6]);
const doubleSlant = makePuzzle("doubleSlant", [[0, 0], [2, 0], [3, 1], [1, 1]], [
  [0, 0, 0], [1, 0, 2],
], [3, 4]);
const duoLarge = makePuzzle("duoLarge", [[0, 0], [4, 0], [4, 4]], [
  [0, 0, 0], [2, 0, 1],
], [0, 1]);
const band = makePuzzle("band", [[0, 0], [4, 0], [8, 4], [4, 4]], [
  [0, 0, 0], [2, 0, 1], [4, 2, 3], [5, 2, 2], [4, 0, 3], [4, 1, 0], [5, 3, 0, true],
]);
const trioTriangle = makePuzzle("trioTriangle", [[0, 0], [4, 0], [2, 2]], [
  [0, 0, 1], [2, 0, 0], [2, 0, 3],
], [2, 3, 4]);
const trioSlant = makePuzzle("trioSlant", [[0, 0], [2, 0], [4, 2], [2, 2]], [
  [0, 0, 1], [2, 0, 3], [2, 1, 2],
], [2, 3, 4]);
const duoDiamond = makePuzzle("duoDiamond", [[2, 0], [4, 2], [2, 4], [0, 2]], [
  [0, 0, 1], [2, 0, 3],
], [0, 1]);
const duoSlant = makePuzzle("duoSlant", [[0, 0], [4, 0], [6, 2], [2, 2]], [
  [0, 0, 0], [2, 0, 2],
], [0, 1]);
const slantTriangle = makePuzzle("slantTriangle", [[0, 0], [4, 0], [2, 2]], [
  [0, 0, 0], [1, 1, 0], [1, 0, 0],
], [3, 4, 6]);
const trapThree = makePuzzle("trapThree", [[1, 0], [3, 0], [4, 1], [0, 1]], [
  [0, 0, 2], [1, 0, 0, true],
], [3, 6]);
const hexagon = makePuzzle("hexagon", [[2, 0], [4, 0], [6, 2], [4, 4], [2, 4], [0, 2]], [
  [2, 0, 1], [4, 0, 3], [2, 0, 0], [2, 3, 2], [0, 1, 1], [1, 2, 0], [1, 0, 1, true],
]);
const rightTrap = makePuzzle("rightTrap", [[0, 0], [2, 0], [6, 4], [0, 4]], [
  [0, 0, 3], [0, 2, 2], [0, 0, 1], [2, 0, 3], [3, 2, 2], [2, 1, 0], [3, 3, 0, true],
]);
const freeTrio = makePuzzle("freeTrio", [[0, 0], [10, 0], [10, 10], [0, 10]], [], [2, 3, 4]);
const free = makePuzzle("free", [[0, 0], [10, 0], [10, 10], [0, 10]], []);

export const PUZZLES = {
  square, arrow, triangle, pairSquare, pairTriangle, trioSquare, slant, doubleSlant, duoLarge, band, freeTrio, free,
  trioTriangle, trioSlant, duoDiamond, duoSlant, slantTriangle, trapThree, hexagon, rightTrap,
  pairTurn: transformed(pairTriangle, "pairTurn", 1),
  pairHalf: transformed(pairTriangle, "pairHalf", 2),
  trioTurn: transformed(trioSquare, "trioTurn", 1),
  slantTurn: transformed(slant, "slantTurn", 1),
  slantMirror: transformed(slant, "slantMirror", 0, true),
  arrowUp: transformed(arrow, "arrowUp", 3),
  arrowBack: transformed(arrow, "arrowBack", 0, true),
  triangleDown: transformed(triangle, "triangleDown", 2),
  triangleSide: transformed(triangle, "triangleSide", 1),
  squareMirror: transformed(square, "squareMirror", 0, true),
} as const;

export function boardWindow(puzzle: Pick<Puzzle, "outline">) {
  const { left, right, top, bottom } = bounds(puzzle.outline);
  const size = Math.min(BOARD_SIZE, Math.max(right - left, bottom - top) + 2);
  return { x: (left + right - size) / 2, y: (top + bottom - size) / 2, size };
}

export function placementsTouch(a: Placement, b: Placement): boolean {
  const pa = polygonFor(a);
  const pb = polygonFor(b);
  return pa.some(([ax, ay], i) => {
    const [bx, by] = pa[(i + 1) % pa.length];
    const dx = bx - ax;
    const dy = by - ay;
    const project = ([x, y]: Point) => (x - ax) * dx + (y - ay) * dy;
    const lengthSquared = dx * dx + dy * dy;
    return pb.some((c, j) => {
      const d = pb[(j + 1) % pb.length];
      const onLine = ([x, y]: Point) => dx * (y - ay) === dy * (x - ax);
      if (!onLine(c) || !onLine(d)) return false;
      const u = project(c);
      const v = project(d);
      return Math.max(0, Math.min(u, v)) < Math.min(lengthSquared, Math.max(u, v));
    });
  });
}

export function isConnected(placed: Placement[]): boolean {
  if (placed.length === 0) return false;
  const visited = new Set([placed[0]]);
  for (const placement of visited) {
    for (const other of placed) {
      if (!visited.has(other) && placementsTouch(placement, other)) visited.add(other);
    }
  }
  return visited.size === placed.length;
}
export type PuzzleId = keyof typeof PUZZLES;
