import type { Object3D } from "three";
import type { Vec3 } from "../physics";
import type { Solid } from "../avatar/solids";
import type { Obstacle } from "../activities/route";
import type { Bed } from "../activities/activities";

/**
 * Furniture Koda can move about a room (and a child can buy in the Shop).
 *
 * A piece is data plus a way to draw it. Everything a place needs to *use* the
 * piece lives on the piece, in its own frame (front = +z, toward the room), so
 * when the piece moves, its solids, its seat, its bed and the spots on its top
 * move with it: a desk moved across the room is still studied at.
 *
 * A slot is a place in the room a piece can stand: where, and how a piece of
 * each size is turned there. A layout says which piece stands in which slot;
 * pieces in no slot are put away (still owned, waiting in storage).
 */

/** How big a piece is, so it only goes where it fits. */
export type PieceSize = "bed" | "big" | "wall" | "small";

type P = { x: number; z: number };

export interface PieceDef<Ctx = unknown, Built extends BuiltPiece = BuiltPiece> {
  id: string;
  size: PieceSize;
  /** The room corner it is (the desk is "focus"): one piece per role in a room. A piece with a role is never just put away. */
  role?: string;
  /** i18n key for its name. */
  label: string;
  /** What Koda cannot walk through (its footprint), in its own frame. */
  solids?: readonly Solid[];
  /** What Koda walks round, in its own frame (room for Koda's body included). */
  obstacles?: readonly Obstacle[];
  /** Where Koda stands to use it, or to move it, on the floor in front of it. */
  stand: P;
  /** A seat Koda sits on (a desk's stool): its middle (y = height); a place turns Koda as it likes. */
  seat?: Vec3;
  /** A bed: its foot end on the mattress, facing out of the foot (see activities' Bed). */
  bed?: Bed;
  /** Named spots on it, for things put down (glasses on a desk). */
  tops?: Readonly<Record<string, Vec3 & { yaw?: number }>>;
  build(ctx: Ctx): Built;
}

/** A drawn piece: its root (moved and turned by the room) and hooks a place may call. */
export interface BuiltPiece {
  root: Object3D;
  /** 0 day … 1 night. */
  dusk?(amount: number): void;
  /** 0 bed made … 1 tucked in (beds). */
  tuck?(amount: number): void;
}

export interface Slot {
  id: string;
  at: P;
  /** The turn each size gets here; a size missing does not fit. */
  turns: Partial<Record<PieceSize, number>>;
  /** The glowing mark on the floor while arranging: its size and turn. */
  mark: { w: number; d: number; yaw?: number };
}

/** slot id → piece id. */
export type Layout = Readonly<Record<string, string>>;

/**
 * A room's own places and how it first looks. Each room (Koda's Home, a shop,
 * a classroom in the city) brings its own plan, so a new room with different
 * places is data, not code. Its slot count is also its cap on pieces.
 */
export interface RoomPlan {
  id: string;
  slots: readonly Slot[];
  start: Layout;
}

export const fits = (slot: Slot, piece: Pick<PieceDef, "size">) => slot.turns[piece.size] !== undefined;

/** A point in a piece's frame, in the room, for a piece at `at` turned by `yaw` (as three.js turns a group). */
export function toRoom(local: P, at: P, yaw: number): P {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return { x: at.x + local.x * c + local.z * s, z: at.z - local.x * s + local.z * c };
}

/** Where a piece stands in a slot, and everything on it, in room space. */
export interface Placed {
  piece: PieceDef<never, BuiltPiece>;
  slot: Slot;
  at: P;
  yaw: number;
  solids: Solid[];
  obstacles: Obstacle[];
  stand: P;
  seat?: Vec3;
  bed?: Bed;
  tops: Record<string, Vec3 & { yaw: number }>;
}

export function place(piece: PieceDef<never, BuiltPiece>, slot: Slot): Placed {
  const yaw = slot.turns[piece.size] ?? 0;
  const at = slot.at;
  const moved = (p: P) => toRoom(p, at, yaw);
  const lift = (p: Vec3) => ({ ...moved(p), y: p.y });
  return {
    piece,
    slot,
    at,
    yaw,
    solids: (piece.solids ?? []).map((s) => ("r" in s ? { ...moved(s), r: s.r } : { ...moved(s), w: s.w, d: s.d, yaw: (s.yaw ?? 0) + yaw })),
    obstacles: (piece.obstacles ?? []).map((o) => ({ ...moved(o), r: o.r })),
    stand: moved(piece.stand),
    seat: piece.seat && lift(piece.seat),
    bed: piece.bed && { ...piece.bed, foot: lift(piece.bed.foot), facing: piece.bed.facing + yaw },
    tops: Object.fromEntries(Object.entries(piece.tops ?? {}).map(([k, t]) => [k, { ...lift(t), yaw: (t.yaw ?? 0) + yaw }])),
  };
}

/** The slot a piece stands in, if any. */
export const slotOf = (layout: Layout, pieceId: string) => Object.keys(layout).find((s) => layout[s] === pieceId);

export interface MoveResult {
  layout: Layout;
  /** A piece that had to be put away to make room (it fits nowhere it could go back to). */
  putAway?: string;
}

/**
 * Move a piece (from its slot, or out of storage) into a slot. A piece already
 * there swaps to where the moved one was, if it fits there; otherwise it is
 * put away. A room may have two pieces with the same role (two beds), but
 * never none: null when the move would put away the last piece of a role
 * (or the piece does not fit).
 */
export function moveTo(layout: Layout, pieceId: string, slotId: string, pieces: ReadonlyMap<string, Pick<PieceDef, "size" | "role">>, slots: ReadonlyMap<string, Slot>): MoveResult | null {
  const piece = pieces.get(pieceId);
  const slot = slots.get(slotId);
  if (!piece || !slot || !fits(slot, piece)) return null;
  const from = slotOf(layout, pieceId);
  if (from === slotId) return null;
  const next: Record<string, string> = { ...layout };
  if (from) delete next[from];
  const there = layout[slotId];
  next[slotId] = pieceId;
  let putAway: string | undefined;
  if (there) {
    const other = pieces.get(there);
    const back = from ? slots.get(from) : undefined;
    if (other && back && fits(back, other)) next[from!] = there;
    else {
      /* A piece with a role goes only if another piece still does its job (the moved one may be it: a new bed for the old). */
      if (other?.role && !hasRole(next, other.role, pieces)) return null;
      putAway = there;
    }
  }
  return { layout: next, putAway };
}

/** Is some piece in the layout doing this role? */
const hasRole = (layout: Layout, role: string, pieces: ReadonlyMap<string, Pick<PieceDef, "role">>) =>
  Object.values(layout).some((id) => pieces.get(id)?.role === role);

/** Put a piece away (out of the room). Null for the last piece with a role: the room needs its bed. */
export function putAway(layout: Layout, pieceId: string, pieces: ReadonlyMap<string, Pick<PieceDef, "role">>): Layout | null {
  const from = slotOf(layout, pieceId);
  if (!from) return null;
  const next: Record<string, string> = { ...layout };
  delete next[from];
  const role = pieces.get(pieceId)?.role;
  if (role && !hasRole(next, role, pieces)) return null;
  return next;
}

/** The slots a piece could move to now (glowing while the child chooses). */
export function placesFor(layout: Layout, pieceId: string, pieces: ReadonlyMap<string, Pick<PieceDef, "size" | "role">>, slots: ReadonlyMap<string, Slot>): string[] {
  return [...slots.keys()].filter((s) => moveTo(layout, pieceId, s, pieces, slots) !== null);
}

/**
 * A saved layout made safe: unknown slots and pieces, pieces not owned, pieces
 * in two slots and pieces that do not fit are dropped (two beds are fine). If a role the room
 * needs is then missing, the default layout is used instead.
 */
export function sanitiseLayout(saved: unknown, fallback: Layout, pieces: ReadonlyMap<string, Pick<PieceDef, "size" | "role">>, slots: ReadonlyMap<string, Slot>, owned: (pieceId: string) => boolean = () => true): Layout {
  if (!saved || typeof saved !== "object") return fallback;
  const out: Record<string, string> = {};
  const seen = new Set<string>();
  const roles = new Set<string>();
  for (const [slotId, pieceId] of Object.entries(saved as Record<string, unknown>)) {
    if (typeof pieceId !== "string" || seen.has(pieceId)) continue;
    const slot = slots.get(slotId);
    const piece = pieces.get(pieceId);
    if (!slot || !piece || !fits(slot, piece) || !owned(pieceId)) continue;
    if (piece.role) roles.add(piece.role);
    seen.add(pieceId);
    out[slotId] = pieceId;
  }
  const needed = new Set(Object.values(fallback).map((id) => pieces.get(id)?.role).filter(Boolean));
  for (const role of needed) if (!roles.has(role!)) return fallback;
  return out;
}
