import { cityStreets } from "./cityStreets";
import { CITY_ACTIVITIES } from "./activities";
import type { CityLayout } from "./cityLayout";
import { classicV2 } from "./classicV2";
import { classic } from "./classic";

function validateIds(kind: string, ids: readonly string[]) {
  const seen = new Set<string>();
  for (const id of ids) {
    if (!/^[a-z][a-z0-9-]*$/.test(id)) throw new Error(`Invalid ${kind} ID: ${id}`);
    if (seen.has(id)) throw new Error(`Duplicate ${kind} ID: ${id}`);
    seen.add(id);
  }
}

/** Bundled maps are type-checked at build time. Check cross-references before registration. */
export function validateCity(city: CityLayout) {
  if (city.schemaVersion !== 1) throw new Error(`Unsupported city schema: ${city.schemaVersion}`);
  if (!Number.isSafeInteger(city.revision) || city.revision < 1) throw new Error("Invalid city revision");
  validateIds("city", [city.id]);
  validateIds("bridge", city.terrain.bridges.map((b) => b.id));
  validateIds("building", city.buildings.map((b) => b.id));
  const activities = city.buildings.map((b) => b.activity);
  validateIds("activity", activities);
  for (const id of activities) {
    if (!Object.prototype.hasOwnProperty.call(CITY_ACTIVITIES, id)) throw new Error(`Unknown activity: ${id}`);
  }
  for (const id of Object.keys(CITY_ACTIVITIES)) {
    if (!activities.some((activity) => activity === id)) throw new Error(`Missing activity: ${id}`);
  }
  const { roads } = cityStreets(city);
  for (const spot of Object.values(city.spawns)) {
    if (!roads.allows!(spot, spot)) throw new Error("Invalid city spawn");
  }
}

export function createCityRegistry(fallback: CityLayout, ...others: CityLayout[]) {
  const maps = [fallback, ...others];
  validateIds("city", maps.map((city) => city.id));
  maps.forEach(validateCity);
  const byId = new Map(maps.map((city) => [city.id, city]));
  return (id?: unknown, revision?: unknown): CityLayout => {
    const city = typeof id === "string" ? byId.get(id) : undefined;
    return city && (revision === undefined || revision === city.revision) ? city : fallback;
  };
}

// Pin a build to the river-safe layout for a coordinated rollback.
export const resolveCity = createCityRegistry(import.meta.env?.VITE_CITY_CLASSIC_REVISION === "2" ? classicV2 : classic);
