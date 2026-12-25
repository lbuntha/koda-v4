import type { RoadPoint } from "./roads";

/**
 * A round trip for things that drive: straight roads joined by rounded corners.
 * Everything on it is a distance in metres from the start. `+1` drives the way
 * the corners are listed, `-1` the other way, each on the right of the road.
 * Data only: any place with streets can use it.
 */
export interface DriveLoop {
  readonly length: number;
  /** The same distance, always from 0 up to the length. */
  wrap(s: number): number;
  /** Where a car is, `lane` metres to the right of the road's middle, and the way it faces. */
  at(s: number, way?: 1 | -1, lane?: number): RoadPoint & { yaw: number };
  /** The spot on the road's middle nearest to a point (straight parts only). */
  nearest(p: RoadPoint): number;
  /** Where a path crosses the road (straight parts only). */
  crossedBy(a: RoadPoint, b: RoadPoint): number[];
}

interface Piece { from: number; length: number; start: RoadPoint; dx: number; dz: number; /** A corner: its middle, radius, first angle and which way it turns. */ bend?: { x: number; z: number; r: number; a: number; turn: number } }

export function createDriveLoop(corners: readonly RoadPoint[], radius: number): DriveLoop {
  const pieces: Piece[] = [];
  let length = 0;
  const push = (piece: Omit<Piece, "from">) => {
    pieces.push({ ...piece, from: length });
    length += piece.length;
  };
  const n = corners.length;
  const way = (a: RoadPoint, b: RoadPoint) => {
    const far = Math.hypot(b.x - a.x, b.z - a.z);
    return { dx: (b.x - a.x) / far, dz: (b.z - a.z) / far, far };
  };
  corners.forEach((corner, i) => {
    const next = corners[(i + 1) % n], after = corners[(i + 2) % n];
    const now = way(corner, next), then = way(next, after);
    /* How far before a corner of any angle its bend begins. */
    const cut = (a: typeof now, b: typeof now) => radius * Math.tan(Math.abs(Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz)) / 2);
    const before = cut(way(corners[(i + n - 1) % n], corner), now), end = cut(now, then);
    push({ length: now.far - before - end, start: { x: corner.x + now.dx * before, z: corner.z + now.dz * before }, dx: now.dx, dz: now.dz });
    const angle = Math.atan2(now.dx * then.dz - now.dz * then.dx, now.dx * then.dx + now.dz * then.dz);
    const turn = Math.sign(angle);
    if (!turn) return;
    const start = { x: next.x - now.dx * end, z: next.z - now.dz * end };
    const middle = { x: start.x - now.dz * turn * radius, z: start.z + now.dx * turn * radius };
    push({ length: Math.abs(angle) * radius, start, dx: now.dx, dz: now.dz, bend: { ...middle, r: radius, a: Math.atan2(start.z - middle.z, start.x - middle.x), turn } });
  });
  const wrap = (s: number) => ((s % length) + length) % length;
  const straight = pieces.filter((p) => !p.bend);

  return {
    length,
    wrap,
    at(s, direction = 1, lane = 0) {
      const d = wrap(s);
      const piece = pieces.find((p) => d < p.from + p.length) ?? pieces[pieces.length - 1];
      const along = d - piece.from;
      let { dx, dz } = piece;
      let x = piece.start.x + dx * along, z = piece.start.z + dz * along;
      if (piece.bend) {
        const { r, a, turn } = piece.bend, angle = a + (along / r) * turn;
        x = piece.bend.x + Math.cos(angle) * r;
        z = piece.bend.z + Math.sin(angle) * r;
        dx = -Math.sin(angle) * turn;
        dz = Math.cos(angle) * turn;
      }
      dx *= direction;
      dz *= direction;
      return { x: x - dz * lane, z: z + dx * lane, yaw: Math.atan2(dx, dz) };
    },
    nearest(p) {
      const best = straight.map((piece) => {
        const along = Math.max(0, Math.min(piece.length, (p.x - piece.start.x) * piece.dx + (p.z - piece.start.z) * piece.dz));
        return { s: piece.from + along, far: Math.hypot(piece.start.x + piece.dx * along - p.x, piece.start.z + piece.dz * along - p.z) };
      }).reduce((a, b) => (b.far < a.far ? b : a));
      return best.s;
    },
    crossedBy(a, b) {
      return straight.flatMap((piece) => {
        const side = (p: RoadPoint) => (p.z - piece.start.z) * piece.dx - (p.x - piece.start.x) * piece.dz;
        const from = side(a), to = side(b);
        if (from === to || from * to > 0) return [];
        const t = from / (from - to), x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
        const along = (x - piece.start.x) * piece.dx + (z - piece.start.z) * piece.dz;
        return along >= 0 && along <= piece.length ? [piece.from + along] : [];
      });
    },
  };
}
