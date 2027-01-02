import { pushOut, type Area, type Solid } from "../avatar/solids";
import type { Vec3 } from "../physics";

type Point = Pick<Vec3, "x" | "z">;

export interface Ways {
  /** The way round everything to `to`, or as near as Koda can get. Never empty. */
  route(from: Point, to: Point): Vec3[];
  /** How far Koda walks from one to the other. */
  length(from: Point, to: Point): number;
}

const CELL = 0.4;
const BUCKET = 2;
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Routes in a big place. Ground is looked at only where a route needs it, so a
 * new piece of land costs nothing until the child taps. Shortest way first
 * (A*), then corners that are not needed go.
 */
export function createWays(solids: readonly Solid[], area: Area, radius: number): Ways {
  const cols = Math.ceil((area.right - area.left) / CELL);
  const rows = Math.ceil((area.front - area.back) / CELL);
  const total = cols * rows;
  const at = (i: number) => ({ x: area.left + ((i % cols) + 0.5) * CELL, z: area.back + (Math.floor(i / cols) + 0.5) * CELL });
  const cellOf = (p: Point) => Math.max(0, Math.min(rows - 1, Math.floor((p.z - area.back) / CELL))) * cols + Math.max(0, Math.min(cols - 1, Math.floor((p.x - area.left) / CELL)));

  /* What stands near a point, so a look asks a few things and not hundreds. */
  const near = new Map<string, Solid[]>();
  const bucket = (x: number, z: number) => `${Math.floor(x / BUCKET)},${Math.floor(z / BUCKET)}`;
  for (const solid of solids) {
    const reach = ("r" in solid ? solid.r : Math.hypot(solid.w, solid.d) / 2) + radius + 0.1;
    for (let x = Math.floor((solid.x - reach) / BUCKET); x <= Math.floor((solid.x + reach) / BUCKET); x++) for (let z = Math.floor((solid.z - reach) / BUCKET); z <= Math.floor((solid.z + reach) / BUCKET); z++) {
      const key = `${x},${z}`;
      const list = near.get(key);
      if (list) list.push(solid);
      else near.set(key, [solid]);
    }
  }
  const free = (p: Point, r = radius) => !pushOut(p, r, near.get(bucket(p.x, p.z)) ?? [], area).hit;
  /** 0 not looked at yet, 1 open, 2 taken. */
  const seen = new Uint8Array(total);
  const open = (i: number) => (seen[i] ||= free(at(i), radius + 0.05) ? 1 : 2) === 1;

  /** The open cell nearest to a point, looking outwards ring by ring. */
  const nearest = (p: Point): number => {
    const middle = cellOf(p);
    const [c0, r0] = [middle % cols, Math.floor(middle / cols)];
    let best = -1;
    let least = Infinity;
    for (let ring = 0; ring < Math.max(cols, rows); ring++) {
      if (best >= 0 && (ring - 1) * CELL > least) break;
      for (let r = r0 - ring; r <= r0 + ring; r++) for (let c = c0 - ring; c <= c0 + ring; c += r === r0 - ring || r === r0 + ring || !ring ? 1 : 2 * ring) {
        if (r < 0 || c < 0 || r >= rows || c >= cols || !open(r * cols + c)) continue;
        const d = far(at(r * cols + c), p);
        if (d < least) [best, least] = [r * cols + c, d];
      }
    }
    return Math.max(0, best);
  };
  const clear = (a: Point, b: Point) => {
    const n = Math.max(1, Math.ceil(far(a, b) / 0.12));
    for (let i = 1; i < n; i++) if (!free({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n })) return false;
    return true;
  };
  const around = (i: number): number[] => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const list: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if ((!dr && !dc) || c + dc < 0 || c + dc >= cols || r + dr < 0 || r + dr >= rows) continue;
      // No squeezing between two corners.
      if (open((r + dr) * cols + c + dc) && open(r * cols + c + dc) && open((r + dr) * cols + c)) list.push((r + dr) * cols + c + dc);
    }
    return list;
  };

  const route = (from: Point, to: Point): Vec3[] => {
    if (free(to) && clear(from, to)) return [{ x: to.x, y: 0, z: to.z }];
    const start = nearest(from);
    let goal = nearest(to);
    const cost = new Float32Array(total).fill(Infinity);
    const back = new Int32Array(total).fill(-1);
    const done = new Uint8Array(total);
    /* Waiting cells in rows of equal estimate: quick, and no heap to keep. */
    const rowsOf: number[][] = [];
    const wait = (i: number) => {
      const k = Math.floor((cost[i] + far(at(i), at(goal))) / 0.1);
      (rowsOf[k] ??= []).push(i);
    };
    cost[start] = 0;
    wait(start);
    for (let k = 0; k < rowsOf.length && !done[goal]; k++) {
      const row = rowsOf[k];
      while (row?.length) {
        const i = row.pop()!;
        if (done[i]) continue;
        done[i] = 1;
        for (const n of around(i)) {
          const c = cost[i] + far(at(i), at(n));
          if (c >= cost[n] - 1e-6) continue;
          cost[n] = c;
          back[n] = i;
          wait(n);
        }
      }
    }
    /* Shut in, like an island: as near as Koda can walk. */
    if (!done[goal]) {
      let least = Infinity;
      for (let i = 0; i < total; i++) if (done[i] && far(at(i), to) < least) [goal, least] = [i, far(at(i), to)];
    }
    const end = free(to) && far(at(goal), to) < CELL * 1.5 ? to : at(goal);
    const cells: Point[] = [end];
    for (let i = goal; i >= 0; i = back[i]) cells.push(at(i));
    cells.push(from);
    cells.reverse();
    const path: Vec3[] = [];
    for (let i = 0; i < cells.length - 1;) {
      let next = cells.length - 1;
      while (next > i + 1 && !clear(cells[i], cells[next])) next--;
      path.push({ x: cells[next].x, y: 0, z: cells[next].z });
      i = next;
    }
    return path;
  };
  return {
    route,
    length: (from, to) => route(from, to).reduce<{ d: number; p: Point }>(({ d, p }, q) => ({ d: d + far(p, q), p: q }), { d: 0, p: from }).d,
  };
}
