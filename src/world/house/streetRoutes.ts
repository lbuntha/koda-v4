import type { CityPlaceId } from "../city/places";

/**
 * Where the house's street leads, in one list. Each row is a gate Koda can walk
 * to (or a child can tap): add a row and it stands on the street, with its sign,
 * its solid posts and its way on. The page opens the route it names.
 */
export interface StreetRoute {
  id: string;
  /** How far along the street, in the home stretch. */
  x: number;
  /** The words on the gate (an i18n key). */
  label: string;
  color: string;
  /** Koda City, walking to this place; none = the City itself. */
  to?: CityPlaceId;
}

export const STREET_ROUTES: readonly StreetRoute[] = [
  { id: "city", x: 10.9, label: "world.house.route.city", color: "#7c3aed" },
  { id: "library", x: -10.6, label: "world.house.route.library", color: "#0284c7", to: "library" },
];
/** Every further stretch of street has this one, so the City is never far, however far Koda walks. */
export const FAR_ROUTE: StreetRoute = { ...STREET_ROUTES[0], x: 0 };

/** The gate for a place in the City: its own, or the City's. */
export const routeTo = (place?: CityPlaceId) => STREET_ROUTES.find((r) => place && r.to === place) ?? STREET_ROUTES[0];

export const routeById = (id: string) => STREET_ROUTES.find((r) => r.id === id);

/** One stretch of street. The home stretch is number 0; the others repeat for ever to both sides. */
export const STRETCH = 64;
export const stretchAt = (x: number) => Math.round(x / STRETCH);
/** The stretches to draw round Koda: never the home one, which is always there. */
export const stretchesNear = (x: number): number[] => {
  const here = stretchAt(x);
  return [here - 1, here, here + 1].filter((i) => i !== 0);
};
