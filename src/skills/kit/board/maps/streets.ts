/*
 * A town as streets that cross: crossings are numbered along each row, from the top left. All the
 * rules about walking are here, with nothing drawn.
 */
export interface Plan {
  cols: number; rows: number;
  /** What stands at a crossing: a picture, or a letter. */
  places: { at: number; name?: string; letter?: string }[];
  /** Streets nobody can use, by their two ends. */
  closed?: [number, number][];
  /** Water under row `after`. Only a bridge crosses it, and not one that is under water. */
  river?: { after: number; bridges: number[]; under?: number[] };
  /** How long one block is. */
  metres?: number;
}
const sameStreet = ([a, b]: readonly number[], c: number, d: number) => (a === c && b === d) || (a === d && b === c);

/** Is there a street to walk along between these two? */
export function joined(plan: Plan, a: number, b: number): boolean {
  const { cols, rows, closed = [], river } = plan, [x, y] = [a % cols, Math.floor(a / cols)], [u, v] = [b % cols, Math.floor(b / cols)];
  if (b < 0 || v >= rows || Math.abs(x - u) + Math.abs(y - v) !== 1 || closed.some((s) => sameStreet(s, a, b))) return false;
  return !river || y === v || Math.min(y, v) !== river.after || (river.bridges.includes(x) && !river.under?.includes(x));
}
const around = (plan: Plan, a: number) => [a - plan.cols, a - 1, a + 1, a + plan.cols].filter((b) => joined(plan, a, b));

/** The crossings on a shortest way, without the first; null when there is none. */
export function shortest(plan: Plan, from: number, to: number): number[] | null {
  const before = new Map<number, number>([[from, from]]), queue = [from];
  while (queue.length) {
    const here = queue.shift()!;
    if (here === to) { const way: number[] = []; for (let at = to; at !== from; at = before.get(at)!) way.unshift(at); return way; }
    for (const next of around(plan, here)) if (!before.has(next)) { before.set(next, here); queue.push(next); }
  }
  return null;
}
export interface Trip { plan: Plan; start: number; end: number; /** A place to pass on the way. */ via?: number; /** As short as this. */ most?: number; /** Exactly this long. */ exact?: number }
/** One way that will do, with no crossing used twice. */
export function wayFor({ plan, start, end, via, most, exact }: Trip): number[] | null {
  const limit = exact ?? most ?? plan.cols * plan.rows;
  const go = (way: number[]): number[] | null => {
    const here = way[way.length - 1] ?? start;
    if (here === end) return (exact === undefined || way.length === exact) && (via === undefined || way.includes(via)) ? way : null;
    if (way.length >= limit) return null;
    for (const next of around(plan, here)) if (next !== start && !way.includes(next)) { const found = go([...way, next]); if (found) return found; }
    return null;
  };
  return go([]);
}
/** The shortest way of all that passes `via`. */
export function bestLength(trip: Omit<Trip, "most" | "exact">): number {
  for (let most = 1; most < trip.plan.cols * trip.plan.rows; most += 1) if (wayFor({ ...trip, most })) return most;
  return Infinity;
}
/** One step on, or back to a crossing already passed. */
export function stepTo({ plan, start, end }: Trip, way: readonly number[], to: number): number[] | null {
  if (to === start) return way.length ? [] : null;
  if (way.includes(to)) return way.slice(0, way.indexOf(to) + 1);
  const here = way[way.length - 1] ?? start;
  return here === end || !joined(plan, here, to) ? null : [...way, to];
}
