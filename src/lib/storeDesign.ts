import { WEARABLES } from "./wardrobe";

/**
 * How the owner has set out the 3D shop (Shop Studio → 3D shop): its look, its
 * music, and which department stands on which floor, in what colour. Data only:
 * the building is made from it, the server checks it (dress_up.check_store),
 * and what is for sale stays in the catalogue.
 */
export const STORE_LOOKS = ["violet", "garden", "wood", "sea"] as const;
export type StoreLook = (typeof STORE_LOOKS)[number];

/** Tunes made on the device (`SHOP_TUNES`), or none. */
export const STORE_MUSIC = ["stroll", "sunny", "jazz", "off"] as const;
export type StoreMusic = (typeof STORE_MUSIC)[number];

export const STORE_DEPARTMENTS = [...WEARABLES, "companion", "ride"] as const;
export type StoreDepartment = (typeof STORE_DEPARTMENTS)[number];

/** 0 = the ground floor, 1 = the first floor, up the escalator. */
export type StoreFloor = 0 | 1;
export const STORE_FLOORS = [0, 1] as const;

/** Sign colours to pick from. White drawings stand on them; no yellow (hard to read). */
export const STAND_COLOURS = ["#2563eb", "#0284c7", "#0f766e", "#059669", "#7c3aed", "#4f46e5", "#db2777", "#be123c"] as const;

export interface StoreStand {
  id: StoreDepartment;
  floor: StoreFloor;
  colour: string;
  hidden?: boolean;
}
export interface StoreDesign {
  look: StoreLook;
  music: StoreMusic;
  /** In order of the places on each floor: the back wall first, then the sides. */
  stands: StoreStand[];
}

export const STORE_DEFAULTS: StoreDesign = {
  look: "violet",
  music: "stroll",
  stands: [
    { id: "hat", floor: 0, colour: "#2563eb" },
    { id: "glasses", floor: 0, colour: "#7c3aed" },
    { id: "top", floor: 0, colour: "#059669" },
    { id: "hair", floor: 0, colour: "#be123c" },
    { id: "ride", floor: 0, colour: "#0f766e" },
    { id: "pants", floor: 1, colour: "#4f46e5" },
    { id: "shoes", floor: 1, colour: "#db2777" },
    { id: "companion", floor: 1, colour: "#0284c7" },
    { id: "bag", floor: 1, colour: "#0f766e" },
    { id: "pet", floor: 1, colour: "#db2777" },
  ],
};

/** A saved design made whole: unknown stands dropped, missing ones (a department added later) put last. */
export function sanitiseStore(raw: unknown): StoreDesign {
  const given = (raw && typeof raw === "object" ? raw : {}) as Partial<StoreDesign>;
  const stands: StoreStand[] = [];
  for (const s of [...(Array.isArray(given.stands) ? given.stands : []), ...STORE_DEFAULTS.stands]) {
    if (!s || !STORE_DEPARTMENTS.includes(s.id) || stands.some((x) => x.id === s.id)) continue;
    const usual = STORE_DEFAULTS.stands.find((x) => x.id === s.id)!;
    stands.push({
      id: s.id,
      floor: s.floor === 0 || s.floor === 1 ? s.floor : usual.floor,
      colour: STAND_COLOURS.find((c) => c === s.colour) ?? usual.colour,
      ...(s.hidden === true ? { hidden: true } : {}),
    });
  }
  return {
    look: STORE_LOOKS.find((l) => l === given.look) ?? STORE_DEFAULTS.look,
    music: STORE_MUSIC.find((m) => m === given.music) ?? STORE_DEFAULTS.music,
    stands,
  };
}
