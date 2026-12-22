import type { OpenHours } from "../../skills/kit/world3d/time/hours";
export type CityPlaceId =
  | "home" | "school" | "science" | "library" | "art" | "shop" | "community"
  | "cityhall" | "funpark" | "adventure" | "cafe" | "sports" | "ai";

/** What a place opens: an existing screen. Skills stay as they are. */
export type PlaceOpens =
  | { kind: "home" }
  | { kind: "learn" }
  | { kind: "subject"; subject: string }
  | { kind: "books" }
  | { kind: "trace" }
  | { kind: "shop" }
  | { kind: "friends" }
  | { kind: "missions" }
  | { kind: "games" }
  | { kind: "skill"; skill: string }
  /** Shown in the city, not open yet ("Opening soon"). */
  | { kind: "soon" };

export interface CityActivity {
  label: string;
  opens: PlaceOpens;
  optional?: boolean;
  /** SC10-02: fun places only. A learning place never has hours, so the plan is never blocked. */
  hours?: OpenHours;
}

/** Fun places close for the night (owner's SC10 plan): 7:00 to 19:30. */
/** The fun places' hours when the admin has set none (Admin → Koda World). */
export const FUN_HOURS: OpenHours = { open: 7, close: 19.5 };

export const CITY_ACTIVITIES: Record<CityPlaceId, CityActivity> = {
  school: { label: "world.city.place.school", opens: { kind: "learn" } },
  library: { label: "world.city.place.library", opens: { kind: "books" } },
  art: { label: "world.city.place.art", opens: { kind: "trace" } },
  shop: { label: "world.city.place.shop", opens: { kind: "shop" }, hours: FUN_HOURS },
  home: { label: "world.city.place.home", opens: { kind: "home" } },
  adventure: { label: "world.city.place.adventure", opens: { kind: "skill", skill: "counting-adventure" } },
  science: { label: "world.city.place.science", opens: { kind: "subject", subject: "science" } },
  ai: { label: "world.city.place.ai", opens: { kind: "soon" }, optional: true },
  sports: { label: "world.city.place.sports", opens: { kind: "soon" }, hours: FUN_HOURS },
  funpark: { label: "world.city.place.funpark", opens: { kind: "games" }, hours: FUN_HOURS },
  cafe: { label: "world.city.place.cafe", opens: { kind: "soon" } },
  community: { label: "world.city.place.community", opens: { kind: "friends" } },
  cityhall: { label: "world.city.place.cityhall", opens: { kind: "missions" } },
};
