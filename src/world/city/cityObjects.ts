import { PLAYGROUND_STONES, STONE_HEIGHT, benchSeat, type PublicObject } from "../../skills/kit/world3d/objects/publicObjects";
import type { CityLayout } from "./cityLayout";

/**
 * Koda City's public objects (SC4), read from the map: what is already drawn
 * becomes something a child can use. Benches come first; signs, gardens and
 * playgrounds join as they get their own actions.
 *
 * The bench drawing (townBlocks) puts the backrest 0.26 m along +z and the seat
 * top at 0.54 m, so a seated Koda faces -z.
 */
export function cityObjects(city: CityLayout): PublicObject[] {
  const town = city.scenery.town;
  if (!town) return [];
  const benches = town.benches.map(([x, z], i): PublicObject => ({
    id: `bench-${i}`,
    kind: "bench",
    at: { x, z },
    seat: benchSeat(x, z, { height: 0.54, back: 0.26 }),
  }));
  /* The usual reading spot, 1.1 m in front; the scene reads from the path's side when that differs. */
  const signs = (town.signs ?? []).map(([x, z], i): PublicObject => ({
    id: `sign-${i}`,
    kind: "sign",
    at: { x, z },
    stand: { x, y: 0, z: z + 1.1 },
    facing: Math.PI,
  }));
  /* A flower bed is 10 × 7 m: Koda stops at its edge, clear of the planters. */
  const gardens = town.gardens.map(({ x, z }, i): PublicObject => ({
    id: `garden-${i}`,
    kind: "garden",
    at: { x, z },
    stand: { x, y: 0, z: z + 4.6 },
    facing: Math.PI,
    reach: 5.6,
  }));
  /* A playground pad is 6 × 4.5 m: Koda waits at its edge, then hops on. */
  const playgrounds = (town.playgrounds ?? []).map(([x, z], i): PublicObject => ({
    id: `playground-${i}`,
    kind: "playground",
    at: { x, z },
    stand: { x, y: 0, z: z + 3.4 },
    facing: Math.PI,
    reach: 3.4,
    stones: PLAYGROUND_STONES.map(([dx, dz]) => ({ x: x + dx, y: STONE_HEIGHT, z: z + dz })),
  }));
  return [...benches, ...signs, ...gardens, ...playgrounds];
}
