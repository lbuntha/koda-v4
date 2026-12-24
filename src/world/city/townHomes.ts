import { createRoomKit } from "../../skills/kit/world3d/house/roomKit";
import { HOUSE_LOOKS } from "../house/looks";
import { ROOM_D, ROOM_W } from "../house/rooms";
import { createHouseKit } from "../house/shell";
import type { cityBuildings } from "./cityBuildings";
import type { CityKit } from "./cityKit";

/** Next to the City's buildings a whole house would tower: this much of its size. */
export const HOME_SCALE = 0.8;
/** The ground a neighbour's house stands on. */
export const HOME_SIZE = { w: ROOM_W * 2 * HOME_SCALE + 0.4, d: ROOM_D * HOME_SCALE + 0.6 };

/** Neighbours' houses round the child's own, in the same styles as on its street. */
export function townHomes(kit: CityKit, { solids, obstacles }: ReturnType<typeof cityBuildings>) {
  for (const [i, { x, z, look, facing = 0 }] of (kit.CITY.scenery.town?.homes ?? []).entries()) {
    const g = kit.group(x, 0, z);
    g.name = "city-neighbour";
    g.rotation.y = facing;
    g.scale.setScalar(HOME_SCALE);
    createHouseKit(createRoomKit(kit.three, g, false, kit.motions)).drawHouse(g, HOUSE_LOOKS[look], i % 2 ? ["bedroom", "living"] : ["bedroom", "living", "study"], { night: false, far: true });
    solids.push({ x, z, ...HOME_SIZE });
    obstacles.push({ x, z, r: HOME_SIZE.w / 2 });
  }
}
