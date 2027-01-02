import type { FairPairs, HuntScenery } from "../../../kit/world3d/hunt";
import fairJson from "./fairPairs.json";
import { angkor } from "./angkor";
import { jungle } from "./jungle";

/**
 * Every place a child can choose. To add one: its scenery file (six nooks or
 * more), a line here, its name in the locales, its picture in `pictures.ts`,
 * then run the fairness test with UPDATE_FAIR=1.
 */
export const PLACES = { angkor, jungle } satisfies Record<string, HuntScenery>;
export type PlaceId = keyof typeof PLACES;
export const PLACE_IDS = Object.keys(PLACES) as PlaceId[];
export const isPlaceId = (id: unknown): id is PlaceId => typeof id === "string" && id in PLACES;

/** Made by `places.fair.test.ts`; never edit by hand. */
export const FAIR = fairJson as Record<PlaceId, FairPairs>;
