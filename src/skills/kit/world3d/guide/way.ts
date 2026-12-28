import type { Object3D, PerspectiveCamera } from "three";
import type { Vec3 } from "../physics";

/**
 * Showing a child the way: a picture over the place Koda is going to, an arrow
 * at the edge of the screen while it is out of view, and one direction word at
 * a turn. A place (a city, a house, a school) only says where things are; the
 * parts beside this file draw the rest, so every new place gets it for free.
 */
export interface WaySource {
  /** Koda's feet, in the world. */
  koda(): Vec3;
  /** Where the picture of this destination floats; null when it has none. */
  spot(id: string): Vec3 | null;
  /** Where a point is on the screen: 0..1 from the top left (outside that = out of view). */
  see(at: Vec3): Seen;
  /** A step across the ground as the child sees it: to the right of the screen, and away from the child. */
  turn(x: number, z: number): { right: number; away: number };
}
export interface Seen {
  x: number;
  y: number;
  /** False when it is behind the eye. */
  ahead: boolean;
}

/** The two halves of a WaySource that only need the camera. */
export function createWayEye(three: typeof import("three"), camera: PerspectiveCamera): Pick<WaySource, "see" | "turn"> {
  const point = new three.Vector4();
  return {
    see(at) {
      camera.updateMatrixWorld();
      point.set(at.x, at.y, at.z, 1).applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
      const w = Math.abs(point.w) < 1e-6 ? 1e-6 : point.w;
      return { x: (point.x / w + 1) / 2, y: (1 - point.y / w) / 2, ahead: w > 0 };
    },
    turn(x, z) {
      const e = camera.matrixWorld.elements;
      const flat = Math.hypot(e[8], e[10]) || 1;
      return { right: x * e[0] + z * e[2], away: -(x * e[8] + z * e[10]) / flat };
    },
  };
}

/** A point of a place that is built in a group of its own, in the world. */
export const inWorld = (space: Object3D, at: Vec3): Vec3 => ({ x: at.x + space.position.x, y: at.y + space.position.y, z: at.z + space.position.z });

/** Metres that count as another floor. */
const STOREY = 2.6;
/** Which way a destination lies from Koda, for an arrow: degrees clockwise from "up the screen", in eighths. `upright`: a place seen from the front, where up means upstairs. */
export function wayArrow(source: Pick<WaySource, "koda" | "spot" | "turn">, id: string, upright = false): number {
  const from = source.koda(), to = source.spot(id);
  if (!to) return 0;
  const { right, away } = source.turn(to.x - from.x, to.z - from.z);
  /* A picture floats above the floor: only a whole storey counts as up. */
  const up = Math.round((to.y - from.y) / STOREY) * STOREY;
  return (Math.round((Math.atan2(right, upright ? up : away) * 4) / Math.PI) * 45 + 360) % 360;
}

export interface Box { width: number; height: number }
/** Pixels kept clear at the edges: the header and its chips above, the buttons below, and over a card the zoom buttons that stand on it. */
const CLEAR = { side: 46, top: 124, bottom: 84, card: 138 };

/** Where the picture stands: over its place, or at the edge of the screen on that side with `angle` pointing out to it (radians, 0 = right). `covered`: the part of the screen's foot under a card. */
export function placePin(target: Seen, koda: Seen, box: Box, covered = 0): { x: number; y: number; angle: number | null } {
  const x = target.x * box.width, y = target.y * box.height;
  const top = Math.min(CLEAR.top, box.height * 0.3), bottom = Math.max(top + 1, box.height - Math.max(Math.min(CLEAR.bottom, box.height * 0.2), covered ? covered * box.height + CLEAR.card : 0));
  if (target.ahead && x >= CLEAR.side && x <= box.width - CLEAR.side && y >= top && y <= bottom) return { x, y, angle: null };
  const back = target.ahead ? 1 : -1;
  const dx = (x - koda.x * box.width) * back, dy = (y - koda.y * box.height) * back;
  const middle = { x: box.width / 2, y: (top + bottom) / 2 };
  const reach = Math.min((middle.x - CLEAR.side) / Math.max(1, Math.abs(dx)), (middle.y - top) / Math.max(1, Math.abs(dy)));
  return { x: middle.x + dx * reach, y: middle.y + dy * reach, angle: Math.atan2(dy, dx) };
}

export type WayWord = "left" | "right" | "straight" | "up" | "down";
/** Koda must have gone this far for a word: a shuffle on the spot says nothing. */
const WORD_STEP = 0.4;
const STAIR_STEP = 0.18;

/**
 * The direction word for the way Koda just went. Always the child's own side of
 * the screen, never Koda's: when Koda faces the child, the two are opposite.
 * `sides` false (indoors, seen from the front): only the stairs have words.
 */
export function wayWord(source: Pick<WaySource, "turn">, from: Vec3, to: Vec3, sides = true): WayWord | null {
  const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
  if (Math.hypot(d.x, d.y, d.z) < WORD_STEP) return null;
  if (Math.abs(d.y) > STAIR_STEP) return d.y > 0 ? "up" : "down";
  if (!sides) return null;
  const { right, away } = source.turn(d.x, d.z);
  if (Math.abs(right) > Math.abs(away) * 1.15) return right < 0 ? "left" : "right";
  /* Toward the child has no word of its own that a young child knows. */
  return away > 0 ? "straight" : null;
}
