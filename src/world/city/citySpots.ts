import type { Outing } from "../../skills/kit/world3d/activities/outings";
import { objectPickId, PLAY_MOVES, type PublicObject, type PublicObjectKind } from "../../skills/kit/world3d/objects/publicObjects";
import type { CityHandle } from "./cityScene";
import { visitablePlaces, type CityPlace, type CityPlaceId } from "./places";

/** A place's door, or a thing on the street, that Koda may walk to by itself. */
export type CitySpot = Outing & (
  | { readonly kind: "place"; readonly id: CityPlaceId }
  | { readonly kind: PublicObjectKind; readonly id: string }
);

export interface CityNow {
  isOpen(place: CityPlace): boolean;
  /** Where today's visitor or event is. */
  visitor?: CityPlaceId;
  /** Places nobody has learned at for a while. */
  thirsty: readonly CityPlaceId[];
  /** Where friends are standing or walking to. */
  friends: readonly CityPlaceId[];
}

/** There are many benches and few playgrounds, so one bench pulls less. */
const OBJECT_PULL: Readonly<Record<PublicObjectKind, number>> = { bench: 0.3, sign: 0.5, garden: 0.6, playground: 1.2 };
/** Seconds Koda sits on a bench. */
const SIT = 6;

/** Where Koda may walk now. A friend, a visitor or a place that misses the child pulls Koda there more often. */
export function citySpots(objects: readonly PublicObject[], now: CityNow): CitySpot[] {
  return [
    ...visitablePlaces().filter(now.isOpen).map((place): CitySpot => ({
      kind: "place", id: place.id, at: place.at,
      pull: 1 + (now.friends.includes(place.id) ? 4 : 0) + (now.visitor === place.id ? 3 : 0) + (now.thirsty.includes(place.id) ? 2 : 0),
    })),
    ...objects.map((object): CitySpot => ({ kind: object.kind, id: objectPickId(object), at: object.at, pull: OBJECT_PULL[object.kind] })),
  ];
}

type StreetScene = Pick<CityHandle, "sit" | "getUp" | "lookAt" | "play">;

/** What Koda does at a thing on the street: a rest, a look, or a play. `live` = nobody took over. */
export async function visitSpot(scene: StreetScene, spot: CitySpot, live: () => boolean, random: () => number = Math.random) {
  if (spot.kind === "bench") {
    if (!(await scene.sit(spot.id)) || !live()) return;
    await new Promise((done) => setTimeout(done, SIT * 1000));
    if (live()) scene.getUp();
    return;
  }
  if (!(await scene.lookAt(spot.id)) || !live()) return;
  if (spot.kind === "playground") await scene.play(spot.id, PLAY_MOVES[Math.floor(random() * PLAY_MOVES.length)]);
}
