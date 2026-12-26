/**
 * How a child's house looks: one look is one entry (the outside, the windows,
 * the roof and what stands beside it). To add a look, add an entry; new code is
 * needed only for a new roof, window or wall skin (see shell.ts). No yellow.
 */
export type RoofShape = "gable" | "khmer" | "dome" | "cottage" | "barn" | "mansard" | "castle" | "flat";
export type WindowShape = "square" | "shutters" | "porthole" | "lattice" | "arch" | "glass";
export type WallSkin = "siding" | "planks" | "brick" | "stone" | "panels" | "plaster";
export type Beside = "pool" | "towers" | "silo" | "lamps" | "roses";

export interface HouseLook {
  /** Outside wall, inside wall, floor, frames, roof, the foot of the house, rugs and doors. */
  wall: string; back: string; floor: string; trim: string; roof: string; base: string; rug: string;
  skin: WallSkin;
  top: RoofShape;
  window: WindowShape;
  /** A modern house: floors that reach out over each other, tall glass, wood and stone, glass railings, and a patio. */
  modern?: { wood: string; stone: string };
  /** On stilts, with steps up to the door. */
  stilts?: boolean;
  /** Shows once the house has three rooms: there is garden round it by then. */
  beside?: Beside;
}

export const HOUSE_LOOKS = {
  villa: { skin: "plaster", wall: "#ffffff", back: "#f3f1ee", floor: "#c8a27f", trim: "#39414f", roof: "#ffffff", base: "#d6d3d1", rug: "#b4533c", top: "flat", window: "glass", beside: "pool", modern: { wood: "#a9683f", stone: "#4b5568" } },
  starter: { skin: "siding", wall: "#e9ddff", back: "#f6f0ff", floor: "#d9b48c", trim: "#8b6cf0", roof: "#8b5cf6", base: "#c4b5fd", rug: "#7c3aed", top: "gable", window: "square" },
  khmer: { skin: "planks", wall: "#b67a45", back: "#f3e2cf", floor: "#8b5a2b", trim: "#5c3a1e", roof: "#b5432e", base: "#5c3a1e", rug: "#b91c1c", top: "khmer", window: "shutters", stilts: true },
  cottage: { skin: "plaster", wall: "#fbf3ea", back: "#fdf3f1", floor: "#b98a63", trim: "#6b4a35", roof: "#a98467", base: "#a8a29e", rug: "#e2607a", top: "cottage", window: "lattice", beside: "roses" },
  farm: { skin: "planks", wall: "#c0392f", back: "#f5f1ec", floor: "#c9a27e", trim: "#ffffff", roof: "#4b5563", base: "#a8a29e", rug: "#2563eb", top: "barn", window: "square", beside: "silo" },
  town: { skin: "brick", wall: "#b0573f", back: "#e3ecec", floor: "#a9744f", trim: "#ffffff", roof: "#3f4a5f", base: "#8d8a87", rug: "#0f766e", top: "mansard", window: "arch", beside: "lamps" },
  castle: { skin: "stone", wall: "#cfd2e2", back: "#ecebf7", floor: "#8d90a5", trim: "#7a7f98", roof: "#4f46e5", base: "#8b8fa8", rug: "#be123c", top: "castle", window: "arch", beside: "towers" },
  sea: { skin: "siding", wall: "#d6f3fb", back: "#eefaff", floor: "#e4c9a8", trim: "#0e7490", roof: "#0891b2", base: "#67c5dd", rug: "#0891b2", top: "gable", window: "porthole" },
  space: { skin: "panels", wall: "#cbd5e1", back: "#4c469c", floor: "#94a3b8", trim: "#475569", roof: "#e2e8f0", base: "#475569", rug: "#0891b2", top: "dome", window: "porthole" },
} as const satisfies Record<string, HouseLook>;

export type HouseLookId = keyof typeof HOUSE_LOOKS;
export const HOUSE_LOOK_IDS = Object.keys(HOUSE_LOOKS) as HouseLookId[];
/** The style of a house whose child has not chosen one. */
export const FIRST_LOOK: HouseLookId = "villa";

/** A colour a child can put on a room (inside) or on the whole house (outside): the Shop's stand colours. */
export interface Paint { room: string; rug: string; out: string; roof: string }
export const PAINTS = {
  pink: { room: "#f1a9c9", rug: "#db2777", out: "#e76ca3", roof: "#991b53" },
  red: { room: "#f3a5b6", rug: "#e11d48", out: "#eb6583", roof: "#9e1432" },
  green: { room: "#9bd5c3", rug: "#059669", out: "#55b899", roof: "#04694a" },
  sky: { room: "#9acee9", rug: "#0284c7", out: "#53abd9", roof: "#015c8b" },
  blue: { room: "#a8c1f7", rug: "#2563eb", out: "#6b95f1", roof: "#1a45a4" },
  violet: { room: "#cbb0f8", rug: "#7c3aed", out: "#a679f3", roof: "#5729a6" },
} as const satisfies Record<string, Paint>;
export type PaintId = keyof typeof PAINTS;
export const PAINT_IDS = Object.keys(PAINTS) as PaintId[];

/** The look as painted: outside colour on the walls and roof (a flat roof is a wall). */
export function outside(look: HouseLookId, paint?: PaintId): HouseLook {
  const own: HouseLook = HOUSE_LOOKS[look];
  const c = paint && PAINTS[paint];
  return c ? { ...own, wall: c.out, roof: own.top === "flat" ? c.out : c.roof, rug: c.rug } : own;
}

/** A room as painted: its own colour inside, the house's colour on the wall ends. */
export function inside(look: HouseLookId, room?: PaintId, house?: PaintId): HouseLook {
  const own = outside(look, house);
  const c = room && PAINTS[room];
  return c ? { ...own, back: c.room, rug: c.rug } : own;
}
