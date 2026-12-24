import type { HouseRoomId } from "../../lib/houseParts";
import type { PaintId } from "./looks";

/**
 * The rooms of the house, as data: where each stands, what is in it and what
 * Koda does there. Room space: x left to right, z toward the child, the floor
 * at 0, the back wall at z = -1.5.
 */
export const ROOM_W = 4.4;
export const ROOM_H = 2.75;
export const ROOM_D = 3;
export const WALL_T = 0.12;

/** What Koda does in a room when the child asks. */
export type RoomPlay = "sit" | "study" | "nap" | "bath" | "dance";

export interface Thing { shape: string; x: number; z: number; yaw?: number }

export interface HouseRoom {
  id: HouseRoomId;
  /** Column (0 left … 2 right) and floor (0 ground). */
  col: 0 | 1 | 2;
  floor: 0 | 1 | 2;
  w: number;
  /** Its colour until the child paints it. */
  paint: PaintId;
  things: readonly Thing[];
  /** Middle of its window on the back wall, and the window's size there. */
  window: { x: number; scale?: number; y?: number };
  /** Which side wall Koda comes in by. The bedroom opens as a whole room of its own. */
  door?: "left" | "right";
  play?: RoomPlay;
  /** White and blue tiles along the foot of the back wall. */
  tiled?: boolean;
}

export const HOUSE_ROOMS: readonly HouseRoom[] = [
  { id: "bedroom", col: 0, floor: 0, w: ROOM_W, paint: "pink", window: { x: -0.4 },
    things: [{ shape: "bed", x: -0.75, z: -0.85, yaw: Math.PI / 2 }, { shape: "wardrobe", x: 1.45, z: -0.95 }, { shape: "plant", x: 1.75, z: 0.95 }] },
  { id: "living", col: 1, floor: 0, w: ROOM_W, paint: "green", window: { x: 0.75 }, door: "left", play: "sit",
    things: [{ shape: "sofa", x: -0.7, z: -0.95 }, { shape: "shelf", x: -0.95, z: -1.4 }, { shape: "chest", x: 0.85, z: -1.05 }, { shape: "plant", x: 1.75, z: -1.05 }] },
  { id: "bath", col: 2, floor: 0, w: 3.8, paint: "sky", window: { x: 0.75, scale: 0.62, y: 0.72 }, door: "left", play: "bath", tiled: true,
    things: [{ shape: "toilet", x: -1.48, z: -0.95 }, { shape: "sink", x: -0.65, z: -1.2 }, { shape: "tub", x: 0.8, z: -0.8 }] },
  { id: "study", col: 0, floor: 1, w: ROOM_W, paint: "blue", window: { x: 0.45 }, door: "right", play: "study",
    things: [{ shape: "study", x: 0.55, z: -0.95 }, { shape: "shelf", x: -1.35, z: -1.4 }] },
  { id: "guest", col: 1, floor: 1, w: ROOM_W, paint: "violet", window: { x: 0.35 }, door: "left", play: "nap",
    things: [{ shape: "bed", x: -0.7, z: -0.85, yaw: Math.PI / 2 }, { shape: "mirror", x: 1.45, z: -1.4 }] },
  { id: "studio", col: 0, floor: 2, w: ROOM_W, paint: "red", window: { x: 0.35 }, door: "right", play: "dance",
    things: [{ shape: "desk", x: 0.95, z: -0.9 }, { shape: "mirror", x: -1.1, z: -1.4 }, { shape: "chest", x: -1.65, z: 0.35, yaw: 0.4 }] },
];

export const roomById = (id: HouseRoomId): HouseRoom => HOUSE_ROOMS.find((r) => r.id === id)!;

/** The middle of a room's floor, in the house. */
export const roomAt = (r: HouseRoom) => ({ x: r.col === 2 ? ROOM_W + r.w / 2 : (r.col - 0.5) * ROOM_W, y: r.floor * ROOM_H });

/** How the house stands with these rooms: floors in each column, and its right edge. The left edge is always -ROOM_W. */
export function houseShape(built: readonly HouseRoomId[]) {
  const rooms = HOUSE_ROOMS.filter((r) => built.includes(r.id));
  const floors = [0, 1, 2].map((col) => rooms.filter((r) => r.col === col).length) as [number, number, number];
  const right = floors[2] ? ROOM_W + roomById("bath").w : floors[1] ? ROOM_W : 0;
  return { rooms, floors, right, height: ROOM_H * Math.max(...floors) };
}

/** What the child's house is called as it grows. */
export const houseRank = (built: number): "small" | "family" | "dream" => (built >= HOUSE_ROOMS.length ? "dream" : built >= 3 ? "family" : "small");
