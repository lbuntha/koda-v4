import { accessToken, request } from "./sync";

export interface LeaderboardPrivacy {
  learnerId: string;
  sharingEnabled: boolean;
  visibility: "private" | "buddies" | "public";
  nickname: string | null;
  consentedAt: string | null;
  revokedAt: string | null;
  /** Who may cheer this child's shares; absent from an older server means buddies. */
  cheersFrom?: CheersFrom;
  /** What this child's friends see: the chosen name, or a made-up one until a parent chooses. */
  friendName: string;
}

export type CheersFrom = "buddies" | "everyone" | "nobody";

export interface LeaderboardRow {
  rank: number;
  isYou: boolean;
  nickname: string;
  avatarSeed: string | null;
  /** Stars earned since Monday: each lesson's best of each day. */
  weeklyStars: number;
}

export interface WeeklyLeaderboard {
  scope: "buddies" | "public";
  sharingEnabled: boolean;
  weekStart: string;
  weekEnd: string;
  generatedAt: string;
  rows: LeaderboardRow[];
  /** Everyone on the board, beyond the rows sent (the top 20 and you). Absent from an older server. */
  total?: number;
}

export interface Buddy {
  relationshipId: string;
  nickname: string | null;
  avatarSeed: string | null;
  sharingEnabled: boolean;
  connectedAt: string;
  /** "asking" waits for this family's yes; "waiting" for the other family's. */
  status: "accepted" | "asking" | "waiting" | "blocked";
}

/** Everyone a child is connected to. A child's own session gets accepted friends only. */
export interface FriendLists {
  buddies: Buddy[];
  asking: Buddy[];
  waiting: Buddy[];
  blocked: Buddy[];
}

/** Who a friend link is from. */
export interface FriendInviter {
  nickname: string;
  avatarSeed: string | null;
  /** Set when the link belongs to a child of the family looking at it. */
  ownLearnerId: string | null;
}

export interface BuddyInvite {
  id: string;
  code: string | null;
  expiresAt: string;
}

const withToken = async <T>(path: string, options: Parameters<typeof request<T>>[1] = {}) =>
  request<T>(path, { ...options, token: await accessToken() });

export const LeaderboardAPI = {
  privacy: (learnerId: string, signal?: AbortSignal) =>
    withToken<LeaderboardPrivacy>(`/leaderboard/privacy/${learnerId}`, { signal }),

  setPrivacy: (
    learnerId: string,
    visibility: "private" | "buddies" | "public",
    nickname?: string,
    cheersFrom?: CheersFrom,
  ) =>
    withToken<LeaderboardPrivacy>(`/leaderboard/privacy/${learnerId}`, {
      method: "PATCH",
      body: visibility === "private"
        ? { visibility: "private", sharingEnabled: false }
        : {
            visibility,
            nickname,
            confirmed: true,
            publicConfirmed: visibility === "public",
            ...(cheersFrom ? { cheersFrom } : {}),
          },
    }),

  weekly: (learnerId: string, signal?: AbortSignal) =>
    withToken<WeeklyLeaderboard>(
      `/leaderboard/${learnerId}?tzOffsetMinutes=${-new Date().getTimezoneOffset()}`,
      { signal },
    ),

  publicWeekly: (learnerId: string, signal?: AbortSignal) =>
    withToken<WeeklyLeaderboard>(
      `/leaderboard/public/${learnerId}?tzOffsetMinutes=${-new Date().getTimezoneOffset()}`,
      { signal },
    ),

  friends: (learnerId: string, signal?: AbortSignal) =>
    withToken<FriendLists>(`/leaderboard/buddies/${learnerId}`, { signal }),

  setFriendName: (learnerId: string, nickname: string) =>
    withToken<LeaderboardPrivacy>(`/leaderboard/friend-name/${learnerId}`, { method: "PATCH", body: { nickname } }),

  invites: async (learnerId: string) =>
    (await withToken<{ invites: BuddyInvite[] }>(`/leaderboard/buddies/${learnerId}/invites`)).invites,

  cancelInvite: (learnerId: string, inviteId: string) =>
    withToken<void>(`/leaderboard/buddies/${learnerId}/invites/${inviteId}`, { method: "DELETE" }),

  /** Who a link is from, without using it up. */
  lookAtInvite: (code: string) =>
    withToken<FriendInviter>("/leaderboard/buddies/look", { method: "POST", body: { code } }),

  approveBuddy: (learnerId: string, relationshipId: string) =>
    withToken<Buddy>(`/leaderboard/buddies/${learnerId}/${relationshipId}/approve`, { method: "POST" }),

  createInvite: (learnerId: string) =>
    withToken<BuddyInvite>(`/leaderboard/buddies/${learnerId}/invites`, {
      method: "POST",
    }),

  acceptInvite: (learnerId: string, code: string) =>
    withToken<Buddy>("/leaderboard/buddies/accept", {
      method: "POST",
      body: { learnerId, code: code.trim().toUpperCase() },
    }),

  removeBuddy: (learnerId: string, relationshipId: string) =>
    withToken<void>(`/leaderboard/buddies/${learnerId}/${relationshipId}`, {
      method: "DELETE",
    }),

  blockBuddy: (learnerId: string, relationshipId: string) =>
    withToken<void>(`/leaderboard/buddies/${learnerId}/${relationshipId}/block`, {
      method: "POST",
    }),

  unblockBuddy: (learnerId: string, relationshipId: string) =>
    withToken<void>(`/leaderboard/buddies/${learnerId}/${relationshipId}/block`, { method: "DELETE" }),
};
