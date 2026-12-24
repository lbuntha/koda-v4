import type { CityPlaceId } from "../city/places";

/** The app's places that stand in the City: chosen from the house or its rooms, Koda walks there. The rest open at once. */
export const WALKED: Readonly<Record<string, CityPlaceId>> = { shop: "shop" };
