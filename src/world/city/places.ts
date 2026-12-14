/**
 * Koda City: the places round Koda Plaza. Data only: the City Studio will edit
 * these rows (move, rename, show or hide a place); a new place is one more row.
 *
 * City space: x left–right, z toward the camera; Koda Plaza is at the middle
 * (0, 0) and every building faces it. Koda walks in from the front (z > 0).
 */

export type CityPlaceId =
  | "home" | "school" | "science" | "library" | "art" | "shop" | "community"
  | "cityhall" | "funpark" | "adventure" | "cafe" | "sports" | "ai";

/** What a place opens: an existing screen. Skills stay as they are. */
export type PlaceOpens =
  | { kind: "home" }
  | { kind: "learn" }
  | { kind: "subject"; subject: string }
  | { kind: "books" }
  | { kind: "trace" }
  | { kind: "shop" }
  | { kind: "friends" }
  | { kind: "missions" }
  | { kind: "games" }
  | { kind: "skill"; skill: string }
  /** Shown in the city, not open yet ("Opening soon"). */
  | { kind: "soon" };

export type BuildingStyle =
  | "house" | "school" | "library" | "studio" | "shop" | "pavilion" | "hall"
  | "park" | "castle" | "cafe" | "dome" | "lab" | "tower";

export interface CityPlace {
  id: CityPlaceId;
  /** i18n key of its name (button and sign). */
  label: string;
  at: { x: number; z: number };
  style: BuildingStyle;
  /** Width, height, depth of the main block. */
  size: { w: number; h: number; d: number };
  wall: string;
  roof: string;
  opens: PlaceOpens;
  /** Optional for now: shown with "Opening soon" (owner, 2026-12-13: AI & Robotics). */
  optional?: boolean;
}

/**
 * Koda Plaza's middle, and where Koda walks in from. The city is big on
 * purpose: the far places are a long walk (Koda jogs on long trips).
 */
export const PLAZA = { x: 0, z: 0, r: 6 };
export const ENTRANCE = { x: 0, z: 36 };

export const CITY_PLACES: readonly CityPlace[] = [
  { id: "school", label: "world.city.place.school", at: { x: 0, z: -33 }, style: "school", size: { w: 10.5, h: 5.4, d: 5.1 }, wall: "#fde7c8", roof: "#8b5cf6", opens: { kind: "learn" } },
  { id: "library", label: "world.city.place.library", at: { x: -31.5, z: -19.5 }, style: "library", size: { w: 6.9, h: 4.2, d: 4.5 }, wall: "#fde2c4", roof: "#7c3aed", opens: { kind: "books" } },
  { id: "art", label: "world.city.place.art", at: { x: -24, z: -3 }, style: "studio", size: { w: 4.5, h: 3.3, d: 3.9 }, wall: "#ffe4d6", roof: "#f97316", opens: { kind: "trace" } },
  { id: "shop", label: "world.city.place.shop", at: { x: -22.5, z: 12 }, style: "shop", size: { w: 5.1, h: 3.6, d: 3.9 }, wall: "#ffffff", roof: "#a78bfa", opens: { kind: "shop" } },
  { id: "home", label: "world.city.place.home", at: { x: -19.5, z: 28.5 }, style: "house", size: { w: 4.8, h: 3.45, d: 4.2 }, wall: "#fde9cf", roof: "#7c3aed", opens: { kind: "home" } },
  { id: "adventure", label: "world.city.place.adventure", at: { x: -27, z: -42 }, style: "castle", size: { w: 5.1, h: 4.5, d: 3.6 }, wall: "#f5f0ff", roof: "#8b5cf6", opens: { kind: "skill", skill: "counting-adventure" } },
  { id: "science", label: "world.city.place.science", at: { x: 28.5, z: -22.5 }, style: "lab", size: { w: 6, h: 3.9, d: 4.5 }, wall: "#e0f2fe", roof: "#0ea5e9", opens: { kind: "subject", subject: "science" } },
  { id: "ai", label: "world.city.place.ai", at: { x: 42, z: -37.5 }, style: "tower", size: { w: 3.9, h: 7.5, d: 3.9 }, wall: "#dbeafe", roof: "#6366f1", opens: { kind: "soon" }, optional: true },
  { id: "sports", label: "world.city.place.sports", at: { x: 25.5, z: -4.5 }, style: "dome", size: { w: 6, h: 3.3, d: 4.5 }, wall: "#e0e7ff", roof: "#3b82f6", opens: { kind: "soon" } },
  { id: "funpark", label: "world.city.place.funpark", at: { x: 45, z: -12 }, style: "park", size: { w: 6, h: 6.9, d: 3 }, wall: "#fce7f3", roof: "#ec4899", opens: { kind: "games" } },
  { id: "cafe", label: "world.city.place.cafe", at: { x: 22.5, z: 12 }, style: "cafe", size: { w: 4.5, h: 3.3, d: 3.9 }, wall: "#fff1e6", roof: "#ea580c", opens: { kind: "soon" } },
  { id: "community", label: "world.city.place.community", at: { x: 15, z: 27 }, style: "pavilion", size: { w: 4.8, h: 3.3, d: 3.9 }, wall: "#ede9fe", roof: "#8b5cf6", opens: { kind: "friends" } },
  { id: "cityhall", label: "world.city.place.cityhall", at: { x: 34.5, z: 27 }, style: "hall", size: { w: 6.6, h: 4.5, d: 4.5 }, wall: "#fdf4e3", roof: "#6d28d9", opens: { kind: "missions" } },
];

export function placeById(id: CityPlaceId): CityPlace {
  const place = CITY_PLACES.find((p) => p.id === id);
  if (!place) throw new Error(`No city place ${id}`);
  return place;
}

/** Which way a building faces: toward Koda Plaza. 0 = toward +z. */
export function facingOf(place: CityPlace): number {
  return Math.atan2(PLAZA.x - place.at.x, PLAZA.z - place.at.z);
}

/** The spot in front of a building's door, on the plaza side. */
export function doorFront(place: CityPlace, distance = 0.6): { x: number; z: number } {
  const yaw = facingOf(place);
  const out = place.size.d / 2 + distance;
  return { x: place.at.x + Math.sin(yaw) * out, z: place.at.z + Math.cos(yaw) * out };
}

/**
 * The places neighbours may walk into for a visit: open ones, never Koda's own
 * home (it is the child's; no one else comes out of it).
 */
export function visitablePlaces(): CityPlace[] {
  return CITY_PLACES.filter((p) => p.opens.kind !== "soon" && p.opens.kind !== "home");
}
