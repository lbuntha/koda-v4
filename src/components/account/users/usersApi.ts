import { accessToken, request } from "../../../lib/sync";
import type { BadgeVariant } from "../../../lib/themeSystem";

/** The server's `/admin/users` shapes, and the few words both halves of the page share. */

export type Group = "families" | "staff";
export type Need = "unconfirmed" | "quiet" | "ending" | "suspended";
export type Sort = "newest" | "active" | "quiet" | "name";

export interface Child { id: string; name: string; birthYear: number | null }

export interface Membership {
  familyId: string;
  familyName: string;
  role: string;
  planId: string;
  planName: string;
  live: boolean;
  endsAt: string | null;
}

export interface Person {
  id: string;
  email: string;
  displayName: string | null;
  avatarSeed: string;
  platformRole: string;
  status: "active" | "suspended";
  memberships: Membership[];
  activeSessionCount: number;
  notifiedBrowserCount: number;
  createdAt: string | null;
  lastActiveAt: string | null;
  isYou: boolean;
  emailConfirmed: boolean;
  children: Child[];
  undoIds: string[];
  inviteSent: boolean | null;
}

export interface PeoplePage { users: Person[]; page: number; pageSize: number; total: number; pages: number }
export interface Overview { parents: number; children: number; staff: number; needs: Record<Need, number> }

export interface Change {
  id: string;
  action: string;
  at: string;
  by: string | null;
  userId: string | null;
  person: string | null;
  family: string | null;
  before: string | null;
  after: string | null;
  facts: { reason?: string; months?: number; children?: number; sent?: boolean };
  canUndo: boolean;
  undone: boolean;
}

export interface PersonDetail {
  user: Person;
  children: (Child & { familyId: string; lastPlayedAt: string | null })[];
  otherParents: { id: string; familyId: string; name: string; role: string }[];
  history: Change[];
}

export interface BulkReply { results: { id: string; ok: boolean; error: string | null; code: string | null }[]; undoIds: string[] }
export interface Role { id: string; name: string; description?: string }
export interface Plan { planId: string; name: string; priceCents: number }

export const call = async <T>(path: string, options: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> =>
  request<T>(path, { ...options, token: await accessToken() } as Parameters<typeof request>[1]);

/** Nobody in the team carries the "none" role. */
export const isStaff = (person: Person) => person.platformRole !== "none";

export const nameOf = (person: Pick<Person, "displayName" | "email">) => person.displayName || person.email.split("@")[0];

export const ageOf = (child: Child) => (child.birthYear ? new Date().getFullYear() - child.birthYear : null);

const DAY = 86_400_000;
const midnight = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/** "today", "yesterday", "12 days ago", "2 months ago": by calendar day. Our own words, because browsers have none in Khmer. */
export const daysAgo = (t: (key: string, vars?: Record<string, string | number>) => string, iso: string, now = new Date()): string => {
  const days = Math.max(0, Math.round((midnight(now) - midnight(new Date(iso))) / DAY));
  if (days < 2) return t(days ? "admin.users.ago.yesterday" : "admin.users.ago.today");
  if (days < 30) return t("admin.users.ago.days", { count: days });
  if (days < 365) return t("admin.users.ago.months", { count: Math.floor(days / 30) });
  return t("admin.users.ago.years", { count: Math.floor(days / 365) });
};

/** Whole days left, never below zero. */
export const daysLeft = (iso: string, now = new Date()): number =>
  Math.max(0, Math.ceil((new Date(iso).getTime() - now.getTime()) / DAY));

export const ENDS_SOON_DAYS = 7;

/** The one thing worth saying about an account in a list. */
export const statusOf = (person: Person): { key: "suspended" | "unconfirmed" | "active"; tone: BadgeVariant } =>
  person.status === "suspended" ? { key: "suspended", tone: "danger" }
    : !person.emailConfirmed ? { key: "unconfirmed", tone: "info" }
      : { key: "active", tone: "success" };

/** Why a person came up when neither their name nor email holds the words typed. */
export const matchOf = (person: Person, query: string): { kind: "child" | "family"; name: string } | "other" | null => {
  const words = query.trim().toLowerCase();
  const has = (text: string | null) => (text ?? "").toLowerCase().includes(words);
  if (!words || has(person.displayName) || has(person.email)) return null;
  const child = person.children.find((one) => has(one.name));
  if (child) return { kind: "child", name: child.name };
  const family = person.memberships.find((one) => has(one.familyName));
  return family ? { kind: "family", name: family.familyName } : "other";
};
