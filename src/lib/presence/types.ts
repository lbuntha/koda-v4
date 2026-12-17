export type PresencePlace = "school" | "shop";

export type CityActivity =
  | { state: "idle" }
  | { state: "walking" | "arrived" | "entered"; place: PresencePlace };

export type OnlineActivity = CityActivity | { state: "online" };

interface FriendIdentity {
  id: string;
  generation: string;
  revision: number;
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
