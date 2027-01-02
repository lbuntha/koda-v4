import type { ExploreLand, ExploreWorld } from "../../../kit/world3d/explore";
import { angkor, angkorLook } from "./angkor";
import { castle, castleLook } from "./castle";
import { jungle, jungleLook } from "./jungle";
import { growLand, type LandStyle } from "./land";
import { sceneryOf } from "./scenery";

/** Every endless place. To add one: its style and look, a line here, and its words in `worlds.<id>`. */
export const WORLDS = {
  jungle: { style: jungle, scenery: sceneryOf(jungleLook) },
  angkor: { style: angkor, scenery: sceneryOf(angkorLook) },
  castle: { style: castle, scenery: sceneryOf(castleLook) },
} satisfies Record<string, { style: LandStyle; scenery: ExploreWorld }>;
export type WorldId = keyof typeof WORLDS;
export const WORLD_IDS = Object.keys(WORLDS) as WorldId[];
export const isWorldId = (id: unknown): id is WorldId => typeof id === "string" && id in WORLDS;
/** A new land each visit; the same seed is the same land. */
export const landOf = (id: WorldId, seed: number): ExploreLand => growLand(WORLDS[id].style, seed);
