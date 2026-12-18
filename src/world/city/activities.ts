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
}

export const CITY_ACTIVITIES: Record<CityPlaceId, CityActivity> = {
  school: { label: "world.city.place.school", opens: { kind: "learn" } },
  library: { label: "world.city.place.library", opens: { kind: "books" } },
  art: { label: "world.city.place.art", opens: { kind: "trace" } },
  shop: { label: "world.city.place.shop", opens: { kind: "shop" } },
  home: { label: "world.city.place.home", opens: { kind: "home" } },
  adventure: { label: "world.city.place.adventure", opens: { kind: "skill", skill: "counting-adventure" } },
  science: { label: "world.city.place.science", opens: { kind: "subject", subject: "science" } },
  ai: { label: "world.city.place.ai", opens: { kind: "soon" }, optional: true },
  sports: { label: "world.city.place.sports", opens: { kind: "soon" } },
  funpark: { label: "world.city.place.funpark", opens: { kind: "games" } },
  cafe: { label: "world.city.place.cafe", opens: { kind: "soon" } },
  community: { label: "world.city.place.community", opens: { kind: "friends" } },
  cityhall: { label: "world.city.place.cityhall", opens: { kind: "missions" } },
};
