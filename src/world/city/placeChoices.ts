import type { BubbleChoice } from "../../skills/kit/world3d/ui/ChoiceBubble";
import { CITY_PLACES, type CityPlaceId } from "./places";

/** The city's places as choices for the kit's thought bubble (in the child's language). */
export function placeChoices(t: (key: string) => string, skip?: CityPlaceId): BubbleChoice<CityPlaceId>[] {
  return CITY_PLACES.filter((p) => p.id !== skip).map((place) => {
    const soon = place.opens.kind === "soon";
    return { id: place.id, label: t(place.label), color: place.roof, muted: soon, note: soon ? t("world.city.soon") : undefined };
  });
}
