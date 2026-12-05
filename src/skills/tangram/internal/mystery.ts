import { PIECES, coverage, makePuzzle, placementsTouch, polygonFor, type Placement, type Point, type Pose, type Puzzle } from "./geometry";
import { pick, randInt, shuffle, type Rand } from "./rng";

/* A coverage cell is `x,y,i`: one of the four triangles a unit square's two
   diagonals make (0 top, 1 right, 2 bottom, 3 left). Points are doubled so the
   square's centre is a whole number. */
function triangleEdges(x: number, y: number, i: number): [string, string][] {
  const tl = `${2 * x},${2 * y}`, tr = `${2 * x + 2},${2 * y}`;
  const br = `${2 * x + 2},${2 * y + 2}`, bl = `${2 * x},${2 * y + 2}`;
  const c = `${2 * x + 1},${2 * y + 1}`;
  const corners = [[tl, tr], [tr, br], [br, bl], [bl, tl]][i];
  return [[corners[0], corners[1]], [corners[1], c], [c, corners[0]]];
}

/** The outside edge of a set of cells, or undefined when it has a hole or pieces meet only at a corner. */
export function outlineOf(cells: Set<string>): Point[] | undefined {
  const edges = new Set<string>();
  for (const cell of cells) {
    const [x, y, i] = cell.split(",").map(Number);
    for (const [a, b] of triangleEdges(x, y, i)) edges.add(`${a}>${b}`);
  }
  const next = new Map<string, string>();
  for (const edge of edges) {
    const [a, b] = edge.split(">");
    if (edges.has(`${b}>${a}`)) continue;
    if (next.has(a)) return;
    next.set(a, b);
  }
  const start = next.keys().next().value;
  if (start === undefined) return;
  const loop: Point[] = [];
  let at: string | undefined = start;
  do {
    const [px, py] = at.split(",").map(Number);
    loop.push([px / 2, py / 2]);
    at = next.get(at);
  } while (at !== undefined && at !== start && loop.length <= next.size);
  if (at !== start || loop.length !== next.size) return;
  return loop.filter((point, index) => {
    const [ax, ay] = loop[(index + loop.length - 1) % loop.length];
    const [bx, by] = loop[(index + 1) % loop.length];
    return (point[0] - ax) * (by - point[1]) !== (point[1] - ay) * (bx - point[0]);
  });
}

/** A shape's cells moved so its top-left is the origin: equal keys mean the same shape. */
export function shapeKey(cells: Set<string>): string {
  const parsed = [...cells].map((cell) => cell.split(",").map(Number));
  const minX = Math.min(...parsed.map(([x]) => x));
  const minY = Math.min(...parsed.map(([, y]) => y));
  return parsed.map(([x, y, i]) => `${x - minX},${y - minY},${i}`).sort().join(" ");
}

const MAX_SIDE = 8;

function attempt(rand: Rand, pieces: number[]): Placement[] | undefined {
  const order = shuffle(rand, pieces);
  const placed: Placement[] = [];
  const occupied = new Set<string>();
  for (const piece of order) {
    let done = false;
    for (let tries = 0; tries < 160 && !done; tries++) {
      const pose: Placement = {
        piece, turns: randInt(rand, 0, 3), flipped: PIECES[piece].name === "parallelogram" && rand() < .5, x: 0, y: 0,
      };
      if (placed.length) {
        const anchor = polygonFor(pick(rand, placed));
        const [ax, ay] = pick(rand, anchor);
        pose.x = ax + randInt(rand, -4, 1);
        pose.y = ay + randInt(rand, -4, 1);
      } else {
        pose.x = 4;
        pose.y = 4;
      }
      const cells = coverage(polygonFor(pose));
      if ([...cells].some((cell) => occupied.has(cell))) continue;
      if (placed.length && !placed.some((other) => placementsTouch(other, pose))) continue;
      const xs = [...occupied, ...cells].map((cell) => Number(cell.split(",")[0]));
      const ys = [...occupied, ...cells].map((cell) => Number(cell.split(",")[1]));
      if (Math.max(...xs) - Math.min(...xs) >= MAX_SIDE || Math.max(...ys) - Math.min(...ys) >= MAX_SIDE) continue;
      placed.push(pose);
      cells.forEach((cell) => occupied.add(cell));
      done = true;
    }
    if (!done) return;
  }
  return placed;
}

/**
 * A new outline built by joining `count` pieces edge to edge at random. The
 * pieces that built it are its answer, so every mystery shape can be solved.
 * `avoid` holds shape keys it must not repeat (the hand-made puzzles).
 */
export function mysteryPuzzle(rand: Rand, id: string, count: number, avoid: ReadonlySet<string> = new Set()): Puzzle {
  const all = PIECES.map((_, index) => index);
  for (let build = 0; build < 400; build++) {
    const pieces = count >= all.length ? all : shuffle(rand, all).slice(0, count).sort((a, b) => a - b);
    const placed = attempt(rand, pieces);
    if (!placed) continue;
    const cells = new Set(placed.flatMap((pose) => [...coverage(polygonFor(pose))]));
    const outline = outlineOf(cells);
    if (!outline || avoid.has(shapeKey(cells))) continue;
    const xs = outline.map(([x]) => x);
    const ys = outline.map(([, y]) => y);
    const left = Math.min(...xs), top = Math.min(...ys);
    const fill = cells.size / 4 / ((Math.max(...xs) - left) * (Math.max(...ys) - top));
    if (fill < .4) continue;
    const poses = pieces.map((piece): Pose => {
      const pose = placed.find((p) => p.piece === piece)!;
      return [pose.x - left, pose.y - top, pose.turns, pose.flipped];
    });
    return makePuzzle(id, outline.map(([x, y]): Point => [x - left, y - top]), poses, pieces);
  }
  throw new Error(`No mystery shape for ${id}`);
}
