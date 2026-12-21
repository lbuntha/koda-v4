import { benchSeat, type PublicObject } from "../../skills/kit/world3d/objects/publicObjects";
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
  return town.benches.map(([x, z], i) => ({
    id: `bench-${i}`,
    kind: "bench" as const,
    at: { x, z },
    seat: benchSeat(x, z, { height: 0.54, back: 0.26 }),
  }));
}
