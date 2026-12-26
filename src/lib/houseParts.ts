/**
 * The rooms of a child's house, and what each costs to build. Coins come only
 * from learning, so the house shows a child's own effort growing.
 *
 * The same list as the server's `HOUSE_ITEMS` and `HOUSE_NEEDS` (services/shop.py):
 * the server checks the price and the order. `needs`: rooms that must stand first
 * (a room upstairs needs the one below it).
 */
export const HOUSE_ROOM_IDS = ["bedroom", "living", "bath", "study", "guest", "balcony", "studio", "terrace"] as const;
export type HouseRoomId = (typeof HOUSE_ROOM_IDS)[number];

export interface HousePart {
  price: number;
  needs: readonly HouseRoomId[];
}

/** The bedroom is where everyone starts: it is free and always there. */
export const HOUSE_PARTS: Record<Exclude<HouseRoomId, "bedroom">, HousePart> = {
  living: { price: 300, needs: ["bedroom"] },
  bath: { price: 350, needs: ["living"] },
  study: { price: 400, needs: ["living"] },
  guest: { price: 500, needs: ["study"] },
  balcony: { price: 450, needs: ["bath", "guest"] },
  studio: { price: 700, needs: ["guest"] },
  terrace: { price: 600, needs: ["studio"] },
};

export const HOUSE_ITEMS = Object.entries(HOUSE_PARTS).map(([room, part]) => ({ id: `house-${room}`, kind: "house" as const, price: part.price, value: room }));

export const houseItemId = (room: HouseRoomId) => `house-${room}`;

/** The rooms standing, in building order, from the item ids a child owns. A room whose lower room is missing waits. */
export function builtRooms(owned: ReadonlySet<string>): HouseRoomId[] {
  const built: HouseRoomId[] = ["bedroom"];
  for (const id of HOUSE_ROOM_IDS) {
    if (id !== "bedroom" && owned.has(houseItemId(id)) && HOUSE_PARTS[id].needs.every((n) => built.includes(n))) built.push(id);
  }
  return built;
}

/** The next room a child can build, or null when the house is finished. */
export const nextRoom = (built: readonly HouseRoomId[]): HouseRoomId | null =>
  HOUSE_ROOM_IDS.find((id) => !built.includes(id) && !missingFor(id, built)) ?? null;

/** The first room still missing below this one, or null when it can be built now. */
export const missingFor = (id: HouseRoomId, built: readonly HouseRoomId[]): HouseRoomId | null =>
  id === "bedroom" ? null : (HOUSE_PARTS[id].needs.find((n) => !built.includes(n)) ?? null);
