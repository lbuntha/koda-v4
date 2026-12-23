import { LIBRARY_FLOORS, PLACES_PER_FLOOR, SHELVES_PER_FLOOR, byFloor, type LibraryDesign, type LibraryFloor, type ReadingPlace } from "../../lib/libraryDesign";
import { PLACES, type LocalSeat } from "./readingPlaces";

/**
 * Where everything in the library stands. x left–right, z toward the camera,
 * yaw = the way it faces. Three floors: the upper two are decks at the back, so
 * from the door the child sees all of them, joined by a turning staircase on the left and a glass lift on the right.
 */
export const LEVEL = [0, 3, 6] as const;
export const HALL = { left: -6.6, right: 4.6, back: -6.4, front: 5.6, height: 10.2 } as const;
/** The decks' front edge, and how thick they are. */
export const DECK = { edge: -1.9, thick: 0.14 } as const;
export const LIFT = { x: 3.75, z: -1.2, w: 1.3 } as const;
/** Where one steps out of the lift: at the front downstairs, onto the deck upstairs. */
export const liftDoor = (floor: LibraryFloor) => ({ x: LIFT.x, y: 0, z: floor ? DECK.edge - 0.6 : LIFT.z + LIFT.w / 2 + 0.45 });
/**
 * The staircase: up the inner lane toward the door to a landing half-way, then
 * back up the outer lane onto the deck. The same on both storeys.
 */
export const STAIRS = { inner: -5.1, outer: -6.08, wide: 0.92, back: DECK.edge, turn: 1.1, front: 2.05, steps: 10 } as const;
/** Every storey is this high. */
export const STOREY = LEVEL[1];
/** On the deck (or ground) before the first step up, and after the last. */
export const STAIR_FOOT = { x: STAIRS.inner, y: 0, z: STAIRS.back - 0.45 } as const;
export const STAIR_HEAD = { x: STAIRS.outer, y: 0, z: STAIRS.back - 0.45 } as const;
export const STAIR_PATH = [{ x: STAIRS.inner, y: 0, z: STAIRS.turn + 0.45 }, { x: STAIRS.outer, y: 0, z: STAIRS.turn + 0.45 }] as const;
/** How high above the lower floor the stairs are at a point on them. */
export function stairHeight(x: number, z: number): number {
  const half = STOREY / 2;
  const along = Math.max(0, Math.min(1, (z - STAIRS.back) / (STAIRS.turn - STAIRS.back)));
  /* Paws on top of the steps, not on the line through them. */
  const on = 0.08 * Math.min(1, 10 * along, 10 * (1 - along));
  return (x > (STAIRS.inner + STAIRS.outer) / 2 ? along * half : STOREY - along * half) + on;
}
export const DOOR = { x: 0, y: 0, z: 5 } as const;
export const MIDDLE = { x: 0, y: 0, z: 1.9 } as const;
export const DESK = { x: 0, z: -3, width: 1.7 } as const;

export const CASE = { width: 1.5, rows: 4, depth: 0.32 } as const;
/** The bookcases on every floor, best first. `side`: the end Koda waits at. */
const SPOTS = [
  { x: -1.95, z: -6.2, yaw: 0, side: 1 },
  { x: 1.95, z: -6.2, yaw: 0, side: -1 },
  { x: -3.62, z: -6.2, yaw: 0, side: 1 },
  { x: 3.62, z: -6.2, yaw: 0, side: -1 },
  { x: -6.4, z: -3.9, yaw: Math.PI / 2, side: 1 },
  { x: 4.4, z: -3.9, yaw: -Math.PI / 2, side: -1 },
  { x: -5.3, z: -6.2, yaw: 0, side: 1 },
] as const;
export interface CaseSpot { x: number; z: number; yaw: number; side: number; floor: LibraryFloor }
/** All of them: floor by floor, `SHELVES_PER_FLOOR` each. */
export const CASES: readonly CaseSpot[] = LIBRARY_FLOORS.flatMap((floor) => SPOTS.slice(0, SHELVES_PER_FLOOR).map((s) => ({ ...s, floor })));

/** The middles of the two reading corners on each floor. */
const CORNERS: readonly (readonly { x: number; z: number }[])[] = [
  [{ x: 2.2, z: 1.9 }, { x: -2.6, z: 1.5 }],
  [{ x: 1.3, z: -3.65 }, { x: -2.4, z: -3.65 }],
  [{ x: 1.3, z: -3.65 }, { x: -2.4, z: -3.65 }],
];
export interface PlacedCorner { id: ReadingPlace; floor: LibraryFloor; x: number; z: number }
export const cornersOf = (design: Pick<LibraryDesign, "places">): PlacedCorner[] =>
  byFloor(design.places, PLACES_PER_FLOOR).map(({ id, floor, spot }) => ({ id, floor, ...CORNERS[floor][spot] }));

/** Where a buddy stands who is still choosing a book: by the shelves, off everyone's way. */
export const BROWSING = [{ x: 0.95, z: -1.75, yaw: -0.2 }, { x: -1.15, z: -1.75, yaw: 0.25 }, { x: 3.2, z: -5.1, yaw: -0.3 }, { x: -3.3, z: -5.1, yaw: 0.2 }] as const;

/** A seat in the building (`y` from its own floor). */
export interface Seat extends LocalSeat { place: ReadingPlace; floor: LibraryFloor; from: { x: number; z: number } }
const seatIn = (corner: PlacedCorner, s: LocalSeat): Seat => {
  const from = s.from ?? { x: s.x + Math.sin(s.yaw) * (s.out + 0.55), z: s.z + Math.cos(s.yaw) * (s.out + 0.55) };
  return { ...s, place: corner.id, floor: corner.floor, x: corner.x + s.x, z: corner.z + s.z, from: { x: corner.x + from.x, z: corner.z + from.z } };
};
export const kodaSeat = (corner: PlacedCorner): Seat => seatIn(corner, PLACES[corner.id].seats[0]);
/** Seats for company, spread over the corners, in the order they fill. */
export function readerSeats(corners: readonly PlacedCorner[], count: number): Seat[] {
  const rows = corners.map((c) => PLACES[c.id].seats.slice(1).map((s) => seatIn(c, s)));
  return [0, 1, 2].flatMap((i) => rows.flatMap((r) => r[i] ?? [])).slice(0, count);
}
