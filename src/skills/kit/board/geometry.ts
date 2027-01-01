/*
 * The flat shapes a child draws or walks round, as plain numbers, so they can be judged.
 */
export type Dot = [x: number, y: number];
/** The dots of a board are numbered along the rows. */
export const DOTS = 4;
export const dotAt = (i: number, across = DOTS): Dot => [i % across, Math.floor(i / across)];

const cross = ([ax, ay]: Dot, [bx, by]: Dot, [cx, cy]: Dot) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
const meet = (a: Dot, b: Dot, c: Dot, d: Dot) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;

/** Four dots joined in turn make a shape with four sides: nothing crossed, and no corner lying flat. */
export function hasFourSides(list: readonly number[]): boolean {
  if (list.length !== 4 || new Set(list).size !== 4) return false;
  const p = list.map(dotAt);
  if (p.some((_, i) => cross(p[i], p[(i + 1) % 4], p[(i + 2) % 4]) === 0)) return false;
  return !meet(p[0], p[1], p[2], p[3]) && !meet(p[1], p[2], p[3], p[0]);
}
/** One way to finish a shape from its first side. */
export function finishSides(begin: readonly number[]): number[] {
  for (let c = 0; c < DOTS * DOTS; c += 1) for (let d = 0; d < DOTS * DOTS; d += 1) if (hasFourSides([...begin, c, d])) return [...begin, c, d];
  return [...begin];
}

/** Three dots make a triangle with a square corner between sides this long. */
export function hasLegs(list: readonly number[], legs: readonly [number, number], across = DOTS): boolean {
  if (list.length !== 3) return false;
  const p = list.map((i) => dotAt(i, across)), want = [...legs].sort((a, b) => a - b).map((n) => n * n).join();
  return p.some((corner, i) => {
    const [u, v] = [1, 2].map((k) => p[(i + k) % 3]).map(([x, y]) => [x - corner[0], y - corner[1]]);
    return u[0] * v[0] + u[1] * v[1] === 0 && [u, v].map(([x, y]) => x * x + y * y).sort((a, b) => a - b).join() === want;
  });
}
export function finishLegs(begin: readonly number[], legs: readonly [number, number], across = DOTS): number[] {
  for (let b = 0; b < across * across; b += 1) for (let c = 0; c < across * across; c += 1) if (hasLegs([...begin, b, c], legs, across)) return [...begin, b, c];
  return [...begin];
}

/** The squares of a figure: a rectangle with `bite` squares gone from the end of its top row. */
export const squaresOf = (cols: number, rows: number, bite = 0): Dot[] =>
  Array.from({ length: cols * rows }, (_, i): Dot => [i % cols, Math.floor(i / cols)]).filter(([x, y]) => y > 0 || x < cols - bite);

export interface Edge { id: string; a: Dot; b: Dot; outside: boolean }
/** Every side of every square; the ones only one square has are the outside. */
export function edgesOf(cols: number, rows: number, bite = 0): Edge[] {
  const found = new Map<string, Edge>();
  for (const [x, y] of squaresOf(cols, rows, bite)) {
    for (const [a, b] of [[[x, y], [x + 1, y]], [[x + 1, y], [x + 1, y + 1]], [[x, y + 1], [x + 1, y + 1]], [[x, y], [x, y + 1]]] as [Dot, Dot][]) {
      const id = `${a}-${b}`, known = found.get(id);
      found.set(id, known ? { ...known, outside: false } : { id, a, b, outside: true });
    }
  }
  return [...found.values()];
}

/** Two pieces that make a whole: one stays, and one is turned until it fits. In a 0–4 box; `spin` is the middle it turns about. */
export interface Puzzle { whole: string; stays: string; piece: string; spin: Dot }
export const PUZZLES: readonly Puzzle[] = [
  // Two right triangles, a rectangle.
  { whole: "0,0.5 4,0.5 4,3.5 0,3.5", stays: "0,0.5 0,3.5 4,3.5", piece: "0,0.5 4,0.5 4,3.5", spin: [2.67, 1.5] },
  // Two right triangles, a square.
  { whole: "0,0 4,0 4,4 0,4", stays: "0,0 0,4 4,4", piece: "0,0 4,0 4,4", spin: [2.67, 1.33] },
  // A square with a corner cut off.
  { whole: "0,0 4,0 4,4 0,4", stays: "0,0 2,0 4,2 4,4 0,4", piece: "2,0 4,0 4,2", spin: [3.33, 0.67] },
  // A house: its roof.
  { whole: "2,0 4,2 4,4 0,4 0,2", stays: "0,2 4,2 4,4 0,4", piece: "2,0 4,2 0,2", spin: [2, 1.33] },
  // A small square, and the corner that goes round it.
  { whole: "0,0 4,0 4,4 0,4", stays: "0,2 2,2 2,4 0,4", piece: "0,0 4,0 4,4 2,4 2,2 0,2", spin: [2.4, 1.6] },
  // Two trapezoids, a rectangle.
  { whole: "0,0.5 4,0.5 4,3.5 0,3.5", stays: "0,0.5 1.4,0.5 2.6,3.5 0,3.5", piece: "1.4,0.5 4,0.5 4,3.5 2.6,3.5", spin: [3, 1.9] },
];
