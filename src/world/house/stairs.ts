import type { Vec3 } from "../../skills/kit/world3d/physics";
import { HALL_W, ROOM_D, ROOM_H } from "./rooms";

/**
 * The staircase in the hall, in the hall's own space (its middle at x = 0):
 * up the near lane from the left to a landing, then back along the wall to the
 * floor above, so the child sees Koda on every step. The way past the stairs is in front.
 */
export const STAIRS = {
  left: -0.62, right: 0.66,
  near: -0.52, far: -1.12, wide: 0.56, steps: 7,
  /** Where the floor upstairs starts, from the wall at the back. */
  edge: -0.2,
  back: -ROOM_D / 2, end: HALL_W / 2,
} as const;
const ON = -0.96;
const TURN = 0.96;
/** On the floor in front of the first step, where Koda waits to go up or has come down. */
export const STAIR_REST: Vec3 = { x: ON, y: 0, z: 0.4 };
/** From the lower floor to the upper one; the other way round to go down. */
export const STAIR_PATH: readonly Vec3[] = [{ x: ON, y: 0, z: STAIRS.near }, { x: TURN, y: 0, z: STAIRS.near }, { x: TURN, y: 0, z: STAIRS.far }, { x: ON, y: 0, z: STAIRS.far }];

/** How high above the lower floor the stairs are at a point on them. */
export function stairHeight(x: number, z: number): number {
  const half = ROOM_H / 2;
  const along = Math.max(0, Math.min(1, (x - STAIRS.left) / (STAIRS.right - STAIRS.left)));
  /* Paws on top of the steps, not on the line through them. */
  const on = 0.07 * Math.min(1, 10 * along, 10 * (1 - along));
  return (z > (STAIRS.near + STAIRS.far) / 2 ? along * half : ROOM_H - along * half) + on;
}
