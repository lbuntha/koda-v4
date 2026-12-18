import { frontPoint, orientation } from "./buildingGeometry";
import { CITY_ACTIVITIES, type CityActivity, type CityPlaceId } from "./activities";
import type { CityBuilding, CityLayout } from "./cityLayout";
import { resolveCity } from "./cityRegistry";

export type { CityPlaceId, PlaceOpens } from "./activities";
export type { BuildingStyle } from "./cityLayout";

// Existing menus and presence use activity IDs. Keep the local building ID separately.
export interface CityPlace extends Omit<CityBuilding, "id" | "activity">, CityActivity {
  id: CityPlaceId;
  buildingId: string;
}

export function cityPlaces(CITY: CityLayout) {
  const PLAZA = CITY.paths.plaza;
  const ENTRANCE = CITY.spawns.entrance;
  const CITY_PLACES: readonly CityPlace[] = CITY.buildings.map(({ id, activity, ...building }) => ({
    ...building,
    entrance: { ...building.entrance, facing: orientation(building, PLAZA) },
    ...CITY_ACTIVITIES[activity],
    id: activity,
    buildingId: id,
  }));

  function placeById(id: CityPlaceId): CityPlace {
    const place = CITY_PLACES.find((p) => p.id === id);
    if (!place) throw new Error(`No city place ${id}`);
    return place;
  }

  function visitablePlaces(): CityPlace[] {
    return CITY_PLACES.filter((p) => p.opens.kind !== "soon" && p.opens.kind !== "home");
  }
  return { CITY, PLAZA, ENTRANCE, CITY_PLACES, placeById, visitablePlaces };
}

export const { CITY, PLAZA, ENTRANCE, CITY_PLACES, placeById, visitablePlaces } = cityPlaces(resolveCity());

/** Facing in radians. 0 = toward +z. */
export function facingOf(place: CityPlace): number {
  return orientation(place, PLAZA);
}

/** Position relative to the centre of the front wall. */
export function doorFront(place: CityPlace, distance = 0.6) {
  return frontPoint(place, facingOf(place), distance);
}
