import { OUTDOORS } from "../worldLook";
import type { CityPlaceId } from "./activities";
import type { CityLayout } from "./cityLayout";

/**
 * Koda City (owner's design, 2026-12-24): one street that starts at Koda's
 * house, in districts. Every place stands along a street, its door to it:
 *
 *   far off   the tall city                                        |river|
 *   z -18     CITY STREET: forest · Art · Community · City Hall    |     |
 *             · Science Lab · AI Studio                            |     |
 *   z   0     Koda Plaza and its bus, gardens on both sides       =bridge= the lookout
 *   z  11     NEIGHBOURS' STREET: family houses                    |     |
 *   z  29     HOME STREET: Fun Park · Library · KODA'S HOUSE       =bridge= RIVERSIDE: Café · Sports Center
 *             · Shop · School                                      |     |
 *
 * To move a place, change its `x` (or its `street`) in `sites`. To add one,
 * add a row (and its activity). To add a district, add a street.
 * `validateCity` refuses a map where a door cannot be reached.
 */
const HOME_STREET = { pavement: 28.8, road: 33.2, across: 37.2, front: 24.2 };
const NEIGHBOURS = { pavement: 11.3, road: 14.8, houses: 7 };
const CITY_STREET = { pavement: -17.8, road: -13.7, front: -21.8 };
const WEST = -82, EAST = 74;
/** Two cross streets join Home Street and City Street, so cars drive all the way round. */
const CROSS_STREETS = { west: -78, east: 70, w: 5 };
/** Where the bus stops on City Street, and the lanes that lead there. */
const BUS_KERB = -10.2;
const BUS_LANES = [-56, 56];
/** The river runs north to south; Riverside is Home Street on its far bank. */
const RIVER = { x: 82.4, w: 8, setback: 2.1 };
const FAR_BANK = RIVER.x + RIVER.w / 2 + RIVER.setback + 1;
const RIVERSIDE = { ...HOME_STREET, end: 142 };

const STREETS = { home: HOME_STREET.front, city: CITY_STREET.front, riverside: RIVERSIDE.front };

/** Wide gaps: every place is a building of its own, with trees and lawn around it. */
const sites: Record<CityPlaceId, { street: keyof typeof STREETS; x: number }> = {
  /* Home: what a child uses every day, close by. */
  funpark: { street: "home", x: -61 },
  library: { street: "home", x: -35.5 },
  home: { street: "home", x: 0 },
  shop: { street: "home", x: 39 },
  school: { street: "home", x: 60 },
  /* Discover: places to make and find things out. */
  adventure: { street: "city", x: -67 },
  art: { street: "city", x: -44 },
  community: { street: "city", x: -22 },
  cityhall: { street: "city", x: 0 },
  science: { street: "city", x: 24 },
  ai: { street: "city", x: 49 },
  /* Riverside: over the bridge, for free time. */
  cafe: { street: "riverside", x: 103 },
  sports: { street: "riverside", x: 125 },
};

/** What each place looks like. Where it stands is in `sites`. */
const places: readonly (Omit<CityLayout["buildings"][number], "at" | "entrance"> & { waitingOffset?: number })[] = [
  { id: "school", activity: "school", style: "school", size: { w: 14, h: 5.4, d: 6 }, wall: "#fde7c8", roof: "#8b5cf6" },
  { id: "library", activity: "library", style: "library", size: { w: 13.4, h: 8.4, d: 6 }, wall: "#fde2c4", roof: "#7c3aed" },
  { id: "art", activity: "art", style: "studio", size: { w: 9.5, h: 4.6, d: 6.5 }, wall: "#ffe4d6", roof: "#f97316" },
  { id: "shop", activity: "shop", style: "market", size: { w: 18, h: 10.2, d: 7 }, wall: "#fdf3ea", roof: "#137c79" },
  { id: "home", activity: "home", style: "house", size: { w: 4.8, h: 3.45, d: 4.2 }, wall: "#fde9cf", roof: "#7c3aed", waitingOffset: 1.65 },
  { id: "adventure", activity: "adventure", style: "forest", size: { w: 14, h: 8.5, d: 9 }, wall: "#7a5236", roof: "#3f9560" },
  { id: "science", activity: "science", style: "lab", size: { w: 11.5, h: 5.6, d: 7 }, wall: "#e0f2fe", roof: "#0ea5e9" },
  { id: "ai", activity: "ai", style: "tower", size: { w: 7, h: 17, d: 7 }, wall: "#dbeafe", roof: "#6366f1" },
  { id: "sports", activity: "sports", style: "dome", size: { w: 16, h: 5.4, d: 10 }, wall: "#e0e7ff", roof: "#3b82f6" },
  { id: "funpark", activity: "funpark", style: "park", size: { w: 12.5, h: 10, d: 6 }, wall: "#fce7f3", roof: "#ec4899" },
  { id: "cafe", activity: "cafe", style: "cafe", size: { w: 7, h: 4.6, d: 5 }, wall: "#fff1e6", roof: "#ea580c" },
  { id: "community", activity: "community", style: "pavilion", size: { w: 9.5, h: 4.4, d: 8 }, wall: "#ede9fe", roof: "#8b5cf6" },
  { id: "cityhall", activity: "cityhall", style: "hall", size: { w: 12.5, h: 6.4, d: 8 }, wall: "#fdf4e3", roof: "#6d28d9" },
];

const inOrder = (street: keyof typeof STREETS) =>
  (Object.keys(sites) as CityPlaceId[]).filter((id) => sites[id].street === street).sort((a, b) => sites[a].x - sites[b].x);
/** The places of each street, west to east: the picture map draws them so. */
export const DISTRICTS = {
  home: inOrder("home"),
  city: inOrder("city"),
  riverside: inOrder("riverside"),
};

/** Ways between the streets, in the gaps between the houses. */
const LANES = [-47.2, -24.6, -8, 11.8, 28, 51.2];
const across = (z: number, xs: readonly number[]) => ({ kind: "sidewalk" as const, points: [...new Set(xs)].sort((a, b) => a - b).map((x) => ({ x, z })) });
const along = (x: number, zs: readonly number[]) => ({ kind: "sidewalk" as const, points: zs.map((z) => ({ x, z })) });
const on = (street: keyof typeof STREETS) => Object.values(sites).filter((s) => s.street === street).map((s) => s.x);

export const kodaStreet: CityLayout = {
  id: "classic",
  schemaVersion: 1,
  revision: 4,
  nameKey: "world.city.classic",
  thumbnail: "/city/classic-03.svg",
  bounds: { minX: -92, maxX: 150, minZ: -70, maxZ: 50 },
  camera: { exitYaw: 0.2, exitZoom: 0.92, arrivalZoom: 1.02, labelRange: 40 },
  cameraBounds: { minX: -84, maxX: 144, minZ: -70, maxZ: 50 },
  spawns: { entrance: { x: -8, z: HOME_STREET.across }, avenue: { x: -8, z: HOME_STREET.pavement }, friend: { x: -5, z: HOME_STREET.pavement } },
  terrain: {
    ground: { x: 30, z: -10, w: 380, length: 260, color: OUTDOORS.grass },
    river: { ...RIVER, z: -10, length: 200, bankWidth: 0.4 },
    bridges: [
      { id: "east", z: 6, overhang: 0.6, width: 4.2, railInset: 0.1, deckY: 0.4, thickness: 0.22, rampLength: 1.5 },
      { id: "riverside", z: RIVERSIDE.pavement, overhang: 0.6, width: 4.6, railInset: 0.1, deckY: 0.4, thickness: 0.22, rampLength: 1.5 },
    ],
  },
  paths: {
    plaza: { x: 0, z: 0, r: 6 },
    ring: { r: 7.5, w: 1.4, walkRadius: 4.6 },
    drive: {
      corners: [
        { x: CROSS_STREETS.west, z: CITY_STREET.road }, { x: CROSS_STREETS.east, z: CITY_STREET.road },
        { x: CROSS_STREETS.east, z: HOME_STREET.road }, { x: CROSS_STREETS.west, z: HOME_STREET.road },
      ],
      radius: 4, lane: 1.25, width: 5,
      stops: [
        { id: "art", x: -51.6, z: BUS_KERB }, { id: "cityhall", x: 16.4, z: BUS_KERB }, { id: "science", x: 51.6, z: BUS_KERB },
        { id: "school", x: 57, z: 29.8 }, { id: "shop", x: 40, z: 29.8 }, { id: "home", x: 17.4, z: 29.8 }, { id: "library", x: -32, z: 29.8 }, { id: "funpark", x: -57, z: 29.8 },
      ],
    },
    avenue: { width: 3.6, extension: 6 },
    spokes: { width: 3, pavingOffset: 0.3, approachOffset: 3.2 },
    streets: {
      kind: "network",
      lines: [
        across(HOME_STREET.pavement, [WEST, ...on("home"), ...LANES, EAST]),
        across(HOME_STREET.across, [...LANES, EAST]),
        across(NEIGHBOURS.pavement, [WEST, ...LANES, -12, 0, 12, EAST]),
        across(CITY_STREET.pavement, [WEST, ...on("city"), -12, 12, ...BUS_LANES, EAST]),
        ...LANES.map((x) => along(x, [HOME_STREET.across, HOME_STREET.pavement, NEIGHBOURS.pavement])),
        along(WEST, [HOME_STREET.pavement, NEIGHBOURS.pavement, CITY_STREET.pavement]),
        along(EAST, [HOME_STREET.across, HOME_STREET.pavement, NEIGHBOURS.pavement, 6, 0, CITY_STREET.pavement]),
        across(6, [EAST, 75.4]),
        across(RIVERSIDE.pavement, [FAR_BANK, ...on("riverside"), 114, RIVERSIDE.end]),
        across(RIVERSIDE.across, [114, 125, RIVERSIDE.end]),
        along(114, [RIVERSIDE.pavement, RIVERSIDE.across]),
        along(RIVERSIDE.end, [RIVERSIDE.pavement, RIVERSIDE.across]),
        /* Round the plaza. */
        along(-12, [NEIGHBOURS.pavement, 6, 0, CITY_STREET.pavement]),
        along(12, [NEIGHBOURS.pavement, 6, 0, BUS_KERB, CITY_STREET.pavement]),
        /* Down to the bus stops of City Street. */
        ...BUS_LANES.map((x) => along(x, [0, BUS_KERB, CITY_STREET.pavement])),
        across(BUS_KERB, [-56, -51.6]), across(BUS_KERB, [12, 16.4]), across(BUS_KERB, [51.6, 56]),
        across(6, [-12, 0, 12]),
        along(0, [NEIGHBOURS.pavement, 6, 5]),
        along(0, [-5, CITY_STREET.pavement]),
        across(-5, [-5, 0, 5]),
        across(5, [-5, 0, 5]),
        along(-5, [-5, 0, 5]),
        along(5, [-5, 0, 5]),
        across(0, [12, 34, 56, EAST]),
        across(0, [WEST, -56, -34, -12]),
      ],
    },
  },
  buildings: places.map(({ waitingOffset = 0.95, ...building }) => {
    const { x, street } = sites[building.activity];
    const front = STREETS[street];
    return { ...building, at: { x, z: front - building.size.d / 2 }, entrance: { facing: 0, stop: 1.3, waitingOffset, rowSpacing: 1.45 } };
  }),
  scenery: {
    mountains: [[-80, -120, 40, "#a7c4e0"], [-45, -125, 52, "#b6cde6"], [-12, -130, 34, "#a7c4e0"], [-110, -90, 36, "#b6cde6"]],
    towerSeed: 7,
    towerCount: 18,
    treeSeed: 81,
    town: {
      avenues: [
        { x: -4, z: HOME_STREET.road, w: 153, d: 5 },
        { x: (FAR_BANK + RIVERSIDE.end) / 2 + 2, z: RIVERSIDE.road, w: RIVERSIDE.end - FAR_BANK + 4, d: 5 },
        { x: -4, z: NEIGHBOURS.road, w: 143, d: 4 },
        { x: -4, z: CITY_STREET.road, w: 153, d: 5 },
        ...[CROSS_STREETS.west, CROSS_STREETS.east].map((x) => ({ x, z: (HOME_STREET.road + CITY_STREET.road) / 2, w: CROSS_STREETS.w, d: HOME_STREET.road - CITY_STREET.road - 5 })),
      ],
      lookout: { x: 96.4, z: 6 },
      gardens: [{ x: 34, z: -4.5 }, { x: -34, z: -4.5 }],
      /* The near side of Home Street stays open, so nothing stands between the child and the houses. */
      open: [{ x: 28, z: 48, w: 250, d: 17 }, { x: 3, z: 25, w: 15, d: 5 }],
      treeRows: [
        { x: -73, levels: [20] }, { x: -50.5, levels: [20] }, { x: -26.8, levels: [20.4], kind: "flower" }, { x: -44.4, levels: [20.4], kind: "autumn" }, { x: -44.2, levels: [15.6], kind: "pine" }, { x: -27, levels: [15.6], kind: "birch" }, { x: 26, levels: [20] }, { x: 49, levels: [20] },
        { x: 92.5, levels: [-24, -10, 16, 21] }, { x: 113, levels: [-16, -4, 8, 19] }, { x: 136, levels: [-10, 4, 20] },
      ],
      skyline: { north: { x: -85, z: -58 }, east: { x: 158, z: -58 } },
      benches: [[-13, 39.6], [4, 39.6], [17, 39.6], [31, 39.6], [-7, -7], [7, 9], [65.4, 2.4], [96.4, 9], [95.5, 25.6], [120, 39.6]],
      signs: [[-26.4, 25.4], [29.6, 25.4], [111.5, 25.4], [-9.4, -20.4]],
      playgrounds: [[-28, 42.8]],
      homes: [
        /* The two houses beside Koda's: the same two as in My house (house/street.ts). */
        { x: -16.4, z: 22.4, look: "cottage" }, { x: 19.6, z: 22.4, look: "town" },
        ...([[-66, "castle"], [-54, "farm"], [-34, "khmer"], [20, "sea"], [38, "starter"], [60, "villa"]] as const)
          .map(([x, look]) => ({ x, z: NEIGHBOURS.houses, look })),
      ],
      blocks: [
        [-84, -43, 11, 9, 12], [-58, -42, 10, 9, 10], [-46, -43, 9, 9, 15], [-30, -42, 11, 10, 11], [-13, -42, 10, 9, 14],
        [13, -42, 10, 9, 12], [31, -43, 11, 10, 15], [51, -43, 9, 9, 11],
      ],
    },
  },
};
