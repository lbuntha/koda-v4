import { useMemo, useSyncExternalStore } from "react";
import { STAND_COLOURS, STORE_LOOKS, type StoreLook } from "./storeDesign";
import { request } from "./sync/api";
import { accessToken } from "./sync/session";
import { System, cacheSystemSetting } from "./sync/system";

/**
 * How the owner has set out the 3D library (Library Studio → 3D library): its
 * look, the order and colours of its shelves, where a child may read, and how
 * many readers sit there. Data only, kept as the `world.library` setting, so
 * every phone has it offline; the server checks it (models/library_hall.py).
 */
export const LIBRARY_SETTING = "world.library";
/** 0 = the ground floor, then the first and second, up the lift. */
export const LIBRARY_FLOORS = [0, 1, 2] as const;
export type LibraryFloor = (typeof LIBRARY_FLOORS)[number];
/** Places to sit and read, each a corner of its own design. */
export const READING_PLACES = ["table", "tree", "window", "sofa", "cushions", "pod"] as const;
export type ReadingPlace = (typeof READING_PLACES)[number];
export const PLACES_PER_FLOOR = 2;
export const MAX_READERS = 9;
/** Bookcases on each floor: a category each. */
export const SHELVES_PER_FLOOR = 7;
export const SHELF_SPOTS = SHELVES_PER_FLOOR * LIBRARY_FLOORS.length;
/** The shelf of a book its author filed nowhere, as in the Library. */
export const NO_CATEGORY = "Everyday";

export interface LibraryShelf {
  /** The books' own category, as the author wrote it. */
  category: string;
  colour: string;
  floor: LibraryFloor;
  hidden?: boolean;
}
export interface LibraryPlace {
  id: ReadingPlace;
  floor: LibraryFloor;
  hidden?: boolean;
}
export interface LibraryDesign {
  look: StoreLook;
  readers: number;
  places: LibraryPlace[];
  /** In order of the bookcases. A category not named here comes after them by itself. */
  shelves: LibraryShelf[];
}

export const LIBRARY_DEFAULTS: LibraryDesign = {
  look: "wood",
  readers: MAX_READERS,
  places: [{ id: "table", floor: 0 }, { id: "tree", floor: 0 }, { id: "window", floor: 1 }, { id: "sofa", floor: 1 }, { id: "cushions", floor: 2 }, { id: "pod", floor: 2 }],
  shelves: [],
};

const floorOf = (value: unknown): LibraryFloor | undefined => LIBRARY_FLOORS.find((f) => f === value);

export function sanitiseLibrary(raw: unknown): LibraryDesign {
  const given = (raw && typeof raw === "object" ? raw : {}) as Partial<LibraryDesign>;
  const shelves: LibraryShelf[] = [];
  for (const s of Array.isArray(given.shelves) ? given.shelves : []) {
    if (!s || typeof s.category !== "string" || !s.category.trim() || shelves.some((x) => x.category === s.category)) continue;
    shelves.push({
      category: s.category,
      colour: STAND_COLOURS.find((c) => c === s.colour) ?? STAND_COLOURS[shelves.length % STAND_COLOURS.length],
      floor: floorOf(s.floor) ?? 0,
      ...(s.hidden === true ? { hidden: true } : {}),
    });
  }
  /* Every place once: the saved ones in their order, then any added to the app since. */
  let places: LibraryPlace[] = [];
  for (const p of [...(Array.isArray(given.places) ? given.places : []), ...LIBRARY_DEFAULTS.places]) {
    const usual = LIBRARY_DEFAULTS.places.find((x) => x.id === p?.id);
    if (!usual || places.some((x) => x.id === p.id)) continue;
    places.push({ id: p.id, floor: floorOf(p.floor) ?? usual.floor, ...(p.hidden === true ? { hidden: true } : {}) });
  }
  /* Somewhere to sit, always. */
  if (places.every((p) => p.hidden)) places = LIBRARY_DEFAULTS.places;
  const readers = Number(given.readers ?? LIBRARY_DEFAULTS.readers);
  return {
    look: STORE_LOOKS.find((l) => l === given.look) ?? LIBRARY_DEFAULTS.look,
    readers: Number.isFinite(readers) ? Math.max(0, Math.min(MAX_READERS, Math.round(readers))) : LIBRARY_DEFAULTS.readers,
    places,
    shelves,
  };
}

/** Every category there is, in the owner's order; ones the owner has not placed come last, each on the emptiest floor. */
export function shelvesFor(design: Pick<LibraryDesign, "shelves">, categories: Iterable<string>): LibraryShelf[] {
  const all = new Set(categories);
  const out = design.shelves.filter((s) => all.has(s.category));
  const rest = [...all].filter((c) => !out.some((s) => s.category === c)).sort((a, b) => a.localeCompare(b));
  for (const category of rest) {
    const on = LIBRARY_FLOORS.map((f) => out.filter((s) => s.floor === f && !s.hidden).length);
    out.push({ category, colour: STAND_COLOURS[(out.length * 3) % STAND_COLOURS.length], floor: LIBRARY_FLOORS[on.indexOf(Math.min(...on))] });
  }
  return out;
}

/** Which categories stand on which bookcase. More categories than bookcases: the last holds the rest, and has no category of its own. */
export function standShelves(design: Pick<LibraryDesign, "shelves">, categories: Iterable<string>): { category: string | null; colour: string; floor: LibraryFloor; spot: number; holds: string[] }[] {
  const order = shelvesFor(design, categories).filter((s) => !s.hidden);
  const own = order.length > SHELF_SPOTS ? order.slice(0, SHELF_SPOTS - 1) : order;
  const rest = order.slice(own.length);
  const all: { category: string | null; colour: string; floor: LibraryFloor; holds: string[] }[] = own.map(({ category, colour, floor }) => ({ category, colour, floor, holds: [category] }));
  if (rest.length) all.push({ category: null, colour: rest[0].colour, floor: 2, holds: rest.map((s) => s.category) });
  return byFloor(all, SHELVES_PER_FLOOR);
}

/** Give each thing a spot on the floor it asks for, or on the next floor with room. Ones past the last spot are left out. */
export function byFloor<T extends { floor: LibraryFloor; hidden?: boolean }>(things: readonly T[], spots: number): (T & { spot: number })[] {
  const used = LIBRARY_FLOORS.map(() => 0);
  return things.filter((t) => !t.hidden).flatMap((t) => {
    const floor = [t.floor, ...LIBRARY_FLOORS].find((f) => used[f] < spots);
    return floor === undefined ? [] : [{ ...t, floor, spot: used[floor]++ }];
  });
}

function parse(raw: unknown): LibraryDesign {
  try {
    return sanitiseLibrary(typeof raw === "string" && raw ? JSON.parse(raw) : null);
  } catch {
    return LIBRARY_DEFAULTS;
  }
}

export function useLibraryDesign(): LibraryDesign {
  const raw = useSyncExternalStore(System.subscribe, System.snapshot, System.snapshot)[LIBRARY_SETTING];
  return useMemo(() => parse(raw), [raw]);
}

export async function saveLibraryDesign(design: LibraryDesign): Promise<void> {
  const value = JSON.stringify(design);
  const token = await accessToken();
  await request(`/system/settings/${LIBRARY_SETTING}`, { method: "PATCH", token: token ?? undefined, body: { value } });
  cacheSystemSetting(LIBRARY_SETTING, value);
}
