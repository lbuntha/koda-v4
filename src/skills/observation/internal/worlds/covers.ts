import type { Flat, Spot } from "../../../kit/world3d/explore";

/** What friends hide in, in the big places. */
export type CoverKind = "log" | "rocks" | "stump" | "bush" | "thicket" | "jar" | "stones" | "crates" | "barrel";
type Cover = Pick<Spot, "edge" | "way"> & { size: number; turn?: number; room?: { w?: number; h?: number; d?: number }; solid: readonly (Flat & { r: number })[] };

const BEHIND = { edge: { x: 0, y: 0.03, z: -0.2 }, way: "behind" } as const;
const BLOCKS: Cover = { edge: { x: -0.53, y: 0.03, z: -0.45 }, way: "left", size: 1, solid: [{ x: -0.2, z: 0, r: 0.32 }, { x: 0.3, z: 0, r: 0.32 }, { x: -0.7, z: -0.45, r: 0.34 }] };
/** How each stands and hides someone, measured from its own middle. Who fits is in `fits.json`, written by worlds.fits.test.ts. */
export const COVERS: Record<CoverKind, Cover> = {
  log: { edge: { x: 0.68, y: 0.05, z: -0.1 }, way: "right", size: 1, turn: -0.2, room: { h: 0.78 }, solid: [{ x: -0.45, z: -0.1, r: 0.42 }, { x: 0.4, z: 0.05, r: 0.42 }, { x: 1, z: -0.1, r: 0.3 }] },
  rocks: BLOCKS,
  stones: BLOCKS,
  crates: BLOCKS,
  stump: { edge: { x: 0, y: 0.96, z: 0 }, way: "up", size: 1.5, room: { w: 1.05, d: 1.1 }, solid: [{ x: 0, z: 0, r: 0.7 }] },
  jar: { edge: { x: 0, y: 1.2, z: 0 }, way: "up", size: 1.45, room: { w: 1.02, d: 1.06 }, solid: [{ x: 0, z: 0, r: 0.62 }] },
  barrel: { edge: { x: 0, y: 1.2, z: 0 }, way: "up", size: 1.45, room: { w: 0.9, d: 0.96 }, solid: [{ x: 0, z: 0, r: 0.6 }] },
  bush: { ...BEHIND, size: 1.05, solid: [{ x: 0, z: 0, r: 0.45 }, { x: 0, z: -0.8, r: 0.4 }] },
  thicket: { ...BEHIND, size: 1, solid: [{ x: 0, z: 0, r: 0.42 }, { x: 0, z: -0.8, r: 0.4 }] },
};
export const COVER_KINDS = Object.keys(COVERS) as CoverKind[];
