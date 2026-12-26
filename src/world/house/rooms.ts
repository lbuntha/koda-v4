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
/** The stair hall between the first two columns. It comes with the living room, and goes as high as the rooms do. */
export const HALL_W = 2.6;

export const HALL_IDS = ["hall0", "hall1", "hall2"] as const;
export type HallId = (typeof HALL_IDS)[number];
/** Anywhere indoors Koda can stand. */
export type Spot = HouseRoomId | HallId;
export const isHall = (spot: Spot): spot is HallId => spot.startsWith("hall");

/** What Koda does in a room when the child asks. */
export type RoomPlay = "sit" | "study" | "nap" | "bath" | "dance" | "swing" | "stars";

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
  /** Middle of its window on the back wall, and the window's size there. None in the open air. */
  window?: { x: number; scale?: number; y?: number };
  /** Out in the open, on the roof of the room below: a railing, no walls. */
  open?: boolean;
  play?: RoomPlay;
  /** White and blue tiles along the foot of the back wall. */
  tiled?: boolean;
}

export const HOUSE_ROOMS: readonly HouseRoom[] = [
  { id: "bedroom", col: 0, floor: 0, w: ROOM_W, paint: "pink", window: { x: 0.85 },
    things: [{ shape: "wardrobe", x: -1.58, z: -1.12 }, { shape: "bed", x: 0.22, z: -0.88, yaw: Math.PI / 2 }, { shape: "mirror", x: -0.45, z: -1.42 },
      { shape: "desk", x: -1.8, z: 0.3, yaw: Math.PI / 2 }, { shape: "chest", x: 1.74, z: -1.15 }] },
  { id: "living", col: 1, floor: 0, w: ROOM_W, paint: "green", window: { x: 0.75 }, play: "sit",
    things: [{ shape: "sofa", x: -0.7, z: -0.95 }, { shape: "shelf", x: -0.95, z: -1.4 }, { shape: "chest", x: 0.85, z: -1.05 }, { shape: "plant", x: 1.75, z: -1.05 }] },
  { id: "bath", col: 2, floor: 0, w: 3.8, paint: "sky", window: { x: 0.75, scale: 0.62, y: 0.72 }, play: "bath", tiled: true,
    things: [{ shape: "toilet", x: -1.48, z: -0.95 }, { shape: "sink", x: -0.65, z: -1.2 }, { shape: "tub", x: 0.8, z: -0.8 }] },
  { id: "study", col: 0, floor: 1, w: ROOM_W, paint: "blue", window: { x: 0.45 }, play: "study",
    things: [{ shape: "study", x: 0.55, z: -0.95 }, { shape: "shelf", x: -1.35, z: -1.4 }] },
  { id: "guest", col: 1, floor: 1, w: ROOM_W, paint: "violet", window: { x: 0.35 }, play: "nap",
    things: [{ shape: "bed", x: -0.7, z: -0.85, yaw: Math.PI / 2 }, { shape: "mirror", x: 1.45, z: -1.4 }] },
  { id: "studio", col: 0, floor: 2, w: ROOM_W, paint: "red", window: { x: 0.35 }, play: "dance",
    things: [{ shape: "desk", x: 0.95, z: -0.9 }, { shape: "mirror", x: -1.1, z: -1.4 }, { shape: "chest", x: -1.65, z: 0.35, yaw: 0.4 }] },
  { id: "balcony", col: 2, floor: 1, w: 3.8, paint: "green", open: true, play: "swing",
    things: [{ shape: "swing", x: 1.05, z: -0.55, yaw: -0.25 }, { shape: "table", x: -0.2, z: -0.8 }, { shape: "planter", x: -1.35, z: -1.2 }] },
  { id: "terrace", col: 1, floor: 2, w: ROOM_W, paint: "blue", open: true, play: "stars",
    things: [{ shape: "telescope", x: 1.2, z: -0.35 }, { shape: "lounger", x: -0.25, z: -0.6 }, { shape: "planter", x: -1.55, z: -1.2 }] },
];

export const roomById = (id: HouseRoomId): HouseRoom => HOUSE_ROOMS.find((r) => r.id === id)!;

/** The middle of a room's floor, in the house. */
export const roomAt = (r: Pick<HouseRoom, "col" | "floor" | "w">, hall = HALL_W) => ({ x: r.col ? hall + (r.col - 1) * ROOM_W + r.w / 2 : -ROOM_W / 2, y: r.floor * ROOM_H });

/** How the house stands with these rooms: floors in each column, and its right edge. The left edge is always -ROOM_W. */
export function houseShape(built: readonly HouseRoomId[], hallWide = HALL_W) {
  const all = HOUSE_ROOMS.filter((r) => built.includes(r.id));
  const rooms = all.filter((r) => !r.open);
  const floors = [0, 1, 2].map((col) => rooms.filter((r) => r.col === col).length) as [number, number, number];
  const hall = floors[1] ? hallWide : 0;
  const right = floors[2] ? hall + ROOM_W + roomById("bath").w : floors[1] ? hall + ROOM_W : 0;
  /** The house from left to right, column by column: its edges and how many floors stand there. */
  const columns = [
    { left: -ROOM_W, right: 0, n: floors[0] },
    ...(hall ? [{ left: 0, right: hall, n: floors[0] }] : []),
    ...(floors[1] ? [{ left: hall, right: hall + ROOM_W, n: floors[1] }] : []),
    ...(floors[2] ? [{ left: hall + ROOM_W, right, n: floors[2] }] : []),
  ];
  /** `rooms` have walls; `open`: the balcony and the roof terrace; `halls`: a hall on each floor. */
  return { rooms, open: all.filter((r) => r.open), floors, hall, halls: hall ? HALL_IDS.slice(0, floors[0]) : [], columns, right, height: ROOM_H * Math.max(...floors) };
}

/** What the child's house is called as it grows. */
export const houseRank = (built: number): "small" | "family" | "dream" => (built >= 6 ? "dream" : built >= 3 ? "family" : "small");

/** Where a spot stands from left to right (0 … 3, the hall is 1), and its floor. */
export const placeOf = (spot: Spot) => {
  if (isHall(spot)) return { column: 1, floor: Number(spot.slice(4)) };
  const { col, floor } = roomById(spot);
  return { column: col ? col + 1 : 0, floor };
};
/** The door between two columns on a floor: `0|1` is column 0 to the hall, upstairs. */
export const doorBetween = (a: Spot, b: Spot): string => `${Math.min(placeOf(a).column, placeOf(b).column)}|${placeOf(a).floor}`;

/** Every spot in this house, and the ones next to it: through a door, or up and down the stairs. */
export function houseWays(built: readonly HouseRoomId[]): Map<Spot, Spot[]> {
  const { rooms, open, halls } = houseShape(built);
  const spots: Spot[] = [...rooms, ...open].map((r) => r.id as Spot).concat(halls);
  const near = (a: Spot, b: Spot) => {
    const [p, q] = [placeOf(a), placeOf(b)];
    return p.floor === q.floor ? Math.abs(p.column - q.column) === 1 : isHall(a) && isHall(b) && Math.abs(p.floor - q.floor) === 1;
  };
  return new Map(spots.map((a) => [a, spots.filter((b) => near(a, b))]));
}

/** The spots Koda passes from one room to another, the last one included. Empty when there already, or no way. */
export function wayTo(from: Spot, to: Spot, ways: ReadonlyMap<Spot, readonly Spot[]>): Spot[] {
  const came = new Map<Spot, Spot | null>([[from, null]]);
  for (const at of came.keys()) for (const next of ways.get(at) ?? []) if (!came.has(next)) came.set(next, at);
  const way: Spot[] = [];
  for (let at = came.has(to) ? to : null; at && at !== from; at = came.get(at) ?? null) way.unshift(at);
  return way;
}
