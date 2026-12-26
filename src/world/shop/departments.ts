import type { StoreDepartment, StoreDesign, StoreFloor, StoreLook } from "../../lib/storeDesign";
import type { GlassTint } from "../../skills/kit/world3d/ui/glass";
import type { CompanySpot } from "../company/friendsHere";

/**
 * Where things stand in the 3D shop. The owner's design (Shop Studio → 3D shop)
 * says which department takes which place; this file says where the places are
 * and what the looks are. Space: x left–right, z toward the camera; `yaw` is
 * the way a stand faces.
 */
export interface Spot {
  x: number;
  z: number;
  yaw: number;
  /** Which end of the stand Koda waits at, so the things stay in view (-1 or 1, along the stand). */
  side: -1 | 1;
  /** Where two others stand here, when beside Koda is taken up (by the escalator, or by the next stand). */
  others?: readonly [{ x: number; z: number }, { x: number; z: number }];
}
export interface Stand extends Spot {
  id: StoreDepartment;
  floor: StoreFloor;
  colour: string;
}

const LEFT = Math.PI / 2;
const RIGHT = -Math.PI / 2;
const BY_ESCALATOR = [{ x: 2.1, z: -2.35 }, { x: 1.45, z: -2.5 }] as const;

/** The places on each floor, best first: the back wall faces the child, then the sides. */
export const SPOTS: readonly (readonly Spot[])[] = [
  [
    { x: -2.85, z: -5.85, yaw: 0, side: 1 },
    { x: -0.8, z: -5.85, yaw: 0, side: 1 },
    { x: 1.25, z: -5.85, yaw: 0, side: 1, others: [{ x: 2, z: -4.35 }, { x: 2.7, z: -4.3 }] },
    { x: -3.68, z: -3.4, yaw: LEFT, side: -1 },
    { x: -3.68, z: -0.4, yaw: LEFT, side: -1, others: [{ x: -2.35, z: 1.25 }, { x: -1.7, z: 1.65 }] },
    { x: 3.68, z: -3.4, yaw: RIGHT, side: 1, others: BY_ESCALATOR },
  ],
  [
    { x: -2.35, z: -5.85, yaw: 0, side: 1 },
    { x: 0, z: -5.85, yaw: 0, side: 1 },
    { x: 2.35, z: -5.85, yaw: 0, side: -1 },
    { x: -3.68, z: -3.4, yaw: LEFT, side: -1, others: [{ x: -2.35, z: -2.1 }, { x: -1.7, z: -2.2 }] },
    { x: 3.68, z: -3.4, yaw: RIGHT, side: 1, others: BY_ESCALATOR },
  ],
];

/** The stands to build. A hidden one leaves no hole: the next moves up. A full floor sends the last ones to the other. */
export function standsOf(design: StoreDesign): Stand[] {
  const used = [0, 0];
  const out: Stand[] = [];
  for (const { id, floor, colour, hidden } of design.stands) {
    if (hidden) continue;
    const at: StoreFloor = used[floor] < SPOTS[floor].length ? floor : floor === 0 ? 1 : 0;
    const spot = SPOTS[at][used[at]++];
    if (spot) out.push({ ...spot, id, floor: at, colour });
  }
  return out;
}

/** The soft colour behind a department's picture in the glass panels. */
export const DEPARTMENT_TINT: Record<StoreDepartment, GlassTint> = {
  pet: "pink", hat: "sky", hair: "pink", bag: "emerald", glasses: "violet", top: "emerald", pants: "violet", shoes: "pink", companion: "sky", ride: "emerald",
};

export interface LookColours {
  floor: readonly [string, string];
  gap: string;
  wall: string;
  sides: string;
  trim: string;
  carpet: string;
  air: string;
  pot: string;
}

export const LOOKS: Record<StoreLook, LookColours> = {
  violet: { floor: ["#f6f2fe", "#e6dcfa"], gap: "#cdbcf3", wall: "#fbf9ff", sides: "#f3edff", trim: "#a78bfa", carpet: "#c4b5fd", air: "#efe9ff", pot: "#a78bfa" },
  garden: { floor: ["#f2faf4", "#d5eedd"], gap: "#b3dcc1", wall: "#fafffb", sides: "#ebf8ef", trim: "#4aa87a", carpet: "#a7e0bf", air: "#e6f7ec", pot: "#e58aa0" },
  wood: { floor: ["#d6a377", "#c8946a"], gap: "#8f6240", wall: "#fdf6f3", sides: "#f7e9e4", trim: "#a4623f", carpet: "#e2a39a", air: "#f7ebe6", pot: "#b5654a" },
  sea: { floor: ["#f1f9fe", "#d3eafb"], gap: "#acd4f0", wall: "#fafdff", sides: "#e8f5fe", trim: "#38a3dc", carpet: "#9fd8f3", air: "#e3f3fd", pot: "#38a3dc" },
};

/** A point given from a stand's own middle (`along` it, `out` in front of it), on the plan. */
const beside = (d: Spot, along: number, out: number) => ({ x: d.x + Math.cos(d.yaw) * along + Math.sin(d.yaw) * out, z: d.z - Math.sin(d.yaw) * along + Math.cos(d.yaw) * out });
/** Where Koda stands to look at a stand: at one end, so the things stay in view. */
export const kodaSpot = (d: Spot) => beside(d, d.side * 1.24, 0.72);
/**
 * Where others stand at a stand: beside Koda, never in front, half turned to
 * it; then further out in the hall. Never across the things for sale.
 */
export const companySpots = (stands: readonly Stand[]): CompanySpot[] =>
  [[1.85, 0.6], [2.05, 1.95]].flatMap(([along, out], i) => stands.map((d) => ({ ...(d.others?.[i] ?? beside(d, d.side * along, out)), y: 0, yaw: d.yaw - d.side * 0.5, floor: d.floor, place: d.id })));
/** Buddies who are just looking around stand in the hall, clear of where Koda comes in. */
export const HALL_SPOTS = [{ x: -1.15, z: 0.75, yaw: 0.35 }, { x: 1.45, z: 0.1, yaw: -0.3 }, { x: -1.7, z: 2.7, yaw: 0.55 }, { x: -0.4, z: -1.1, yaw: 0.1 }] as const;
