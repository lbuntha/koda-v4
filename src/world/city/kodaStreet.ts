import { OUTDOORS } from "../worldLook";
import type { CityPlaceId } from "./activities";
import type { CityLayout } from "./cityLayout";

/**
 * Koda City as one street that starts at Koda's house (owner's design,
 * 2026-12-24). Every place stands along a pavement, its door to the street:
 *
 *   far off   the tall city
 *   z -18     City Street: Art Studio, Adventure Zone, City Hall, Science Lab, AI Tower …
 *   z   0     Koda Plaza and its bus, gardens on both sides
 *   z  11     Neighbours' Street: family houses
 *   z  27     HOME STREET: Fun Park · Café · Library · a neighbour · KODA'S HOUSE · a neighbour · Shop · School
 *   z  36     the far pavement, with benches and a playground
 *
 * To move a place, change its `x` below. To add one, add a row (and its
 * activity). `validateCity` refuses a map where a door cannot be reached.
 */
const HOME_STREET = { pavement: 27.5, road: 32, across: 36, front: 24.2 };
const NEIGHBOURS = { pavement: 11.3, road: 14.8, houses: 7 };
const CITY_STREET = { pavement: -17.8, road: -13.7, front: -21.8 };
const WEST = -57, EAST = 48;

const sites: Record<CityPlaceId, { x: number; front: number }> = {
  funpark: { x: -48, front: HOME_STREET.front },
  art: { x: -45, front: CITY_STREET.front },
  library: { x: -26, front: HOME_STREET.front },
  home: { x: 0, front: HOME_STREET.front },
  shop: { x: 27, front: HOME_STREET.front },
  school: { x: 40, front: HOME_STREET.front },
  cafe: { x: -37, front: HOME_STREET.front },
  adventure: { x: -30, front: CITY_STREET.front },
  community: { x: -15, front: CITY_STREET.front },
  cityhall: { x: 0, front: CITY_STREET.front },
  science: { x: 17, front: CITY_STREET.front },
  ai: { x: 29, front: CITY_STREET.front },
  sports: { x: 41, front: CITY_STREET.front },
};

/** What each place looks like. Where it stands is in `sites`. */
const places: readonly (Omit<CityLayout["buildings"][number], "at" | "entrance"> & { waitingOffset?: number })[] = [
  { id: "school", activity: "school", style: "school", size: { w: 10.5, h: 5.4, d: 5.1 }, wall: "#fde7c8", roof: "#8b5cf6" },
  { id: "library", activity: "library", style: "library", size: { w: 6.9, h: 4.2, d: 4.5 }, wall: "#fde2c4", roof: "#7c3aed" },
  { id: "art", activity: "art", style: "studio", size: { w: 4.5, h: 3.3, d: 3.9 }, wall: "#ffe4d6", roof: "#f97316" },
  { id: "shop", activity: "shop", style: "market", size: { w: 7, h: 4.6, d: 4 }, wall: "#ffecd4", roof: "#137c79" },
  { id: "home", activity: "home", style: "house", size: { w: 4.8, h: 3.45, d: 4.2 }, wall: "#fde9cf", roof: "#7c3aed", waitingOffset: 1.65 },
  { id: "adventure", activity: "adventure", style: "castle", size: { w: 5.1, h: 4.5, d: 3.6 }, wall: "#f5f0ff", roof: "#8b5cf6" },
  { id: "science", activity: "science", style: "lab", size: { w: 6, h: 3.9, d: 4.5 }, wall: "#e0f2fe", roof: "#0ea5e9" },
  { id: "ai", activity: "ai", style: "tower", size: { w: 3.9, h: 7.5, d: 3.9 }, wall: "#dbeafe", roof: "#6366f1" },
  { id: "sports", activity: "sports", style: "dome", size: { w: 6, h: 3.3, d: 4.5 }, wall: "#e0e7ff", roof: "#3b82f6" },
  { id: "funpark", activity: "funpark", style: "park", size: { w: 6, h: 6.9, d: 3 }, wall: "#fce7f3", roof: "#ec4899" },
  { id: "cafe", activity: "cafe", style: "cafe", size: { w: 4.5, h: 3.3, d: 3.9 }, wall: "#fff1e6", roof: "#ea580c" },
  { id: "community", activity: "community", style: "pavilion", size: { w: 4.8, h: 3.3, d: 3.9 }, wall: "#ede9fe", roof: "#8b5cf6" },
  { id: "cityhall", activity: "cityhall", style: "hall", size: { w: 6.6, h: 4.5, d: 4.5 }, wall: "#fdf4e3", roof: "#6d28d9" },
];

/** Ways between the streets, in the gaps between the houses. */
const LANES = [-31.5, -20.5, -6.5, 9, 32.6];
const across = (z: number, xs: readonly number[]) => ({ kind: "sidewalk" as const, points: [...new Set(xs)].sort((a, b) => a - b).map((x) => ({ x, z })) });
const along = (x: number, zs: readonly number[]) => ({ kind: "sidewalk" as const, points: zs.map((z) => ({ x, z })) });
const on = (front: number) => Object.values(sites).filter((s) => s.front === front).map((s) => s.x);

export const kodaStreet: CityLayout = {
  id: "classic",
  schemaVersion: 1,
  revision: 4,
  nameKey: "world.city.classic",
  thumbnail: "/city/classic-03.svg",
  bounds: { minX: -70, maxX: 82, minZ: -70, maxZ: 50 },
  camera: { exitYaw: 0.35, exitZoom: 0.95, arrivalZoom: 1.1, labelRange: 34 },
  cameraBounds: { minX: -62, maxX: 82, minZ: -70, maxZ: 50 },
  spawns: { entrance: { x: -6.5, z: HOME_STREET.across }, avenue: { x: -6.5, z: HOME_STREET.pavement }, friend: { x: -4.5, z: HOME_STREET.pavement } },
  terrain: {
    ground: { x: 0, z: -10, w: 260, length: 260, color: OUTDOORS.grass },
    river: { x: 60, z: -10, w: 8, length: 200, bankWidth: 0.4, setback: 2.1 },
    bridges: [{ id: "east", z: 6, overhang: 0.6, width: 4.2, railInset: 0.1, deckY: 0.4, thickness: 0.22, rampLength: 1.5 }],
  },
  paths: {
    plaza: { x: 0, z: 0, r: 6 },
    ring: { r: 7.5, w: 1.4, walkRadius: 4.6 },
    avenue: { width: 3.6, extension: 6 },
    spokes: { width: 3, pavingOffset: 0.3, approachOffset: 3.2 },
    streets: {
      kind: "network",
      lines: [
        across(HOME_STREET.pavement, [WEST, ...on(HOME_STREET.front), ...LANES, EAST]),
        across(HOME_STREET.across, [...LANES, EAST]),
        across(NEIGHBOURS.pavement, [WEST, ...LANES, -12, 0, 12, EAST]),
        across(CITY_STREET.pavement, [WEST, ...on(CITY_STREET.front), -12, 12, EAST]),
        ...LANES.map((x) => along(x, [HOME_STREET.across, HOME_STREET.pavement, NEIGHBOURS.pavement])),
        along(WEST, [HOME_STREET.pavement, NEIGHBOURS.pavement, CITY_STREET.pavement]),
        along(EAST, [HOME_STREET.across, HOME_STREET.pavement, NEIGHBOURS.pavement, 6, 0, CITY_STREET.pavement]),
        across(6, [EAST, 53]),
        /* Round the plaza. */
        along(-12, [NEIGHBOURS.pavement, 6, 0, CITY_STREET.pavement]),
        along(12, [NEIGHBOURS.pavement, 6, 0, CITY_STREET.pavement]),
        across(6, [-12, 0, 12]),
        along(0, [NEIGHBOURS.pavement, 6, 5]),
        along(0, [-5, CITY_STREET.pavement]),
        across(-5, [-5, 0, 5]),
        across(5, [-5, 0, 5]),
        along(-5, [-5, 0, 5]),
        along(5, [-5, 0, 5]),
        across(0, [12, 34, EAST]),
        across(0, [-34, -12]),
      ],
    },
  },
  buildings: places.map(({ waitingOffset = 0.95, ...building }) => {
    const { x, front } = sites[building.activity];
    return { ...building, at: { x, z: front - building.size.d / 2 }, entrance: { facing: 0, stop: 1.3, waitingOffset, rowSpacing: 1.45 } };
  }),
  scenery: {
    mountains: [[-80, -120, 40, "#a7c4e0"], [-45, -125, 52, "#b6cde6"], [-12, -130, 34, "#a7c4e0"], [-110, -90, 36, "#b6cde6"]],
    towerSeed: 7,
    towerCount: 18,
    treeSeed: 81,
    town: {
      avenues: [
        { x: -5, z: HOME_STREET.road, w: 112, d: 5 },
        { x: -5, z: NEIGHBOURS.road, w: 112, d: 4 },
        { x: -5, z: CITY_STREET.road, w: 112, d: 5 },
      ],
      lookout: { x: 74, z: 6 },
      gardens: [{ x: 34, z: -4.5 }, { x: -34, z: -4.5 }],
      /* The near side of Home Street stays open, so nothing stands between the child and the houses. */
      open: [{ x: -5, z: 46, w: 140, d: 17 }],
      treeRows: [
        { x: -42, levels: [21] }, { x: 22, levels: [20] },
        { x: 51.5, levels: [-24, -9, 20, 26] }, { x: 77, levels: [-28, -20, -10, 2, 12, 21, 28] },
      ],
      skyline: { north: { x: -67, z: -56 }, east: { x: 99, z: -58 } },
      benches: [[-13, 38.4], [4, 38.4], [17, 38.4], [31, 38.4], [-7, -7], [7, 9], [51.4, 3], [74, 9]],
      signs: [[-18.7, 25], [22, 25], [-33.4, 25], [-9.4, -20.4]],
      playgrounds: [[-22, 41.4]],
      homes: [
        /* The two houses beside Koda's: the same two as in My house (house/street.ts). */
        { x: -14, z: 22, look: "cottage" }, { x: 15.2, z: 22, look: "town" },
        ...([[-51, "castle"], [-41, "farm"], [-21, "khmer"], [21, "sea"], [31, "starter"], [41, "villa"]] as const)
          .map(([x, look]) => ({ x, z: NEIGHBOURS.houses, look })),
      ],
      blocks: [
        [-52, -39, 11, 9, 12], [-38, -40, 10, 9, 9], [-24, -39, 11, 10, 14], [-10, -40, 9, 9, 10],
        [4, -39, 11, 10, 13], [18, -40, 10, 9, 9], [32, -39, 11, 10, 15], [45, -40, 9, 9, 10],
      ],
    },
  },
};
