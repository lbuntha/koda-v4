export type PresencePlace = "school" | "shop";

export type CityActivity =
  | { state: "idle" }
  | { state: "walking" | "arrived" | "entered"; place: PresencePlace };

export type CityFriend = CityActivity & {
  id: string;
  generation: string;
  revision: number;
};

export interface CitySnapshot {
  version: 1;
  friends: CityFriend[];
}
