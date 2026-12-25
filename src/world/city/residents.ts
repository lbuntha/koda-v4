import type { CityPlaceId } from "./activities";
import { seeded } from "./cityKit";
import { neighbours, type CityVisitor } from "./visitors";

export interface ResidentVisit {
  readonly place: CityPlaceId;
  readonly waitSeconds: number;
}

/** Local scenery only. Friend names and presence badges belong to the online roster. */
export interface CityResident extends Pick<CityVisitor, "id" | "tone"> {
  readonly name?: never;
  readonly day: readonly ResidentVisit[];
}

/** Open doors come from the active layout. An empty map still allows strolling.
 * Generate in index order so smaller phone populations keep the same first residents. */
export function residentSchedules(seed: number, count: number, openDoors: readonly CityPlaceId[]): CityResident[] {
  // cityKit's generator needs a nonzero state below its modulus.
  const random = seeded(1 + (seed >>> 0) % 2147483646);
  const places = [...new Set(openDoors)];
  return neighbours(count, seed >>> 0).map(({ id, tone }) => {
    const remaining = places.slice();
    const day: ResidentVisit[] = [];
    const stops = Math.min(remaining.length, 3 + Math.floor(random() * 3));
    for (let i = 0; i < stops; i++) {
      const [place] = remaining.splice(Math.floor(random() * remaining.length), 1);
      day.push({ place, waitSeconds: 4 + Math.floor(random() * 8) });
    }
    return { id, tone, day };
  });
}

/** Another day for the neighbours on every visit to the City. */
export const newDay = () => 1 + Math.floor(Math.random() * 2 ** 30);

/** Keep the cursor per actor, outside the schedule shared by scene instances. */
export function visitLoop(day: readonly ResidentVisit[]) {
  let index = 0;
  return (): ResidentVisit | undefined => {
    if (!day.length) return undefined;
    const stop = day[index];
    index = (index + 1) % day.length;
    return stop;
  };
}

/**
 * SC10-08 · The next stop that is open now: a closed place (the Shop at night)
 * is skipped; when every stop is closed there is no visit, just a stroll.
 */
export function openStop(next: () => ResidentVisit | undefined, isOpen: ((place: CityPlaceId) => boolean) | undefined, tries: number) {
  return (): ResidentVisit | undefined => {
    for (let i = 0; i < Math.max(1, tries); i++) {
      const stop = next();
      if (!stop || (isOpen?.(stop.place) ?? true)) return stop;
    }
    return undefined;
  };
}
