import type { CityPlaceId } from "../../world/city/places";
import type { KodaAvatarId } from "../kodaAvatarIds";
import type { ReadingPlace } from "../libraryDesign";

export interface CityAppearance {
  avatar: KodaAvatarId;
  items: string[];
}

export type PresencePlace = CityPlaceId;

export type CityActivity =
  | { state: "idle" }
  /** `spot`: where they sit in the 3D library. */
  | { state: "walking" | "arrived" | "entered"; place: PresencePlace; spot?: ReadingPlace };

export type OnlineActivity = CityActivity | { state: "online" };

interface FriendIdentity {
  id: string;
  generation: string;
  revision: number;
  appearance?: CityAppearance;
  nickname?: string | null;
  avatarSeed?: string | null;
}

export type CityFriend = FriendIdentity & CityActivity;
export type OnlineFriend = FriendIdentity & OnlineActivity & { away: boolean };
export type PresenceConnection = "ready" | "sharingOff" | "reconnecting" | "unavailable";

export interface CitySnapshot<Friend = CityFriend> {
  version: 1;
  friends: Friend[];
}
