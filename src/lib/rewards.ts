/**
 * Parent rewards, on the app side. Online only: the server judges the goals.
 *
 * A child meets a goal (most of today's plan, studied until the time limit, a
 * day with few mistakes, days in a row); Koda tells the parent; the parent
 * gives a reward or says not now. Koda's admin sets the rewards and the goals'
 * numbers (`ShopConfig.rewards`); a parent may switch a goal off, hide a
 * reward or add their own for a child.
 */
import { useEffect, useState } from "react";
import { ApiError, request } from "./sync/api";
import { withFreshToken } from "./sync/session";

export interface KodaReward {
  id: string;
  name: { en: string; km: string };
}

export type GoalId = "plan" | "time" | "careful" | "days";
export const GOAL_IDS: readonly GoalId[] = ["plan", "time", "careful", "days"];

/** Each goal's switch, numbers and the coins Koda pays the child for it. */
export interface GoalsRule {
  plan: { on: boolean; percent: number; coins: number };
  time: { on: boolean; coins: number };
  careful: { on: boolean; mistakes: number; answers: number; coins: number };
  days: { on: boolean; days: number; coins: number };
}

export interface RewardsRule {
  free: boolean;
  paid: boolean;
  list: KodaReward[];
  goals: GoalsRule;
}

export const GOALS_DEFAULTS: GoalsRule = {
  plan: { on: true, percent: 70, coins: 20 },
  time: { on: true, coins: 20 },
  careful: { on: true, mistakes: 5, answers: 20, coins: 30 },
  days: { on: true, days: 5, coins: 50 },
};

export const REWARDS_DEFAULTS: RewardsRule = {
  free: true,
  paid: true,
  list: [
    { id: "cartoon", name: { en: "30 min cartoon", km: "មើលតុក្កតា ៣០ នាទី" } },
    { id: "story", name: { en: "Bedtime story", km: "និទានរឿងមុនគេង" } },
    { id: "movie", name: { en: "Pick a movie", km: "រើសរឿងមើលម្តង" } },
    { id: "icecream", name: { en: "Ice cream", km: "ការ៉េម" } },
  ],
  goals: GOALS_DEFAULTS,
};

export const MAX_KODA_REWARDS = 20;
export const MAX_OWN_REWARDS = 5;
const ID = /^[a-z0-9][a-z0-9-]{1,39}$/;

const label = (v: unknown): string => (typeof v === "string" ? v.trim().slice(0, 40) : "");
const whole = (v: unknown, fallback: number, low: number, high: number): number =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(high, Math.max(low, Math.round(v))) : fallback;

const sanitiseGoals = (raw: unknown): GoalsRule => {
  const g = (raw && typeof raw === "object" ? raw : {}) as Record<string, Record<string, unknown> | undefined>;
  const on = (id: GoalId) => g[id]?.on !== false;
  const coins = (id: GoalId) => {
    const v = g[id]?.coins;
    return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.min(1000, Math.round(v)) : GOALS_DEFAULTS[id].coins;
  };
  return {
    plan: { on: on("plan"), percent: whole(g.plan?.percent, 70, 10, 100), coins: coins("plan") },
    time: { on: on("time"), coins: coins("time") },
    careful: { on: on("careful"), mistakes: whole(g.careful?.mistakes, 5, 1, 100), answers: whole(g.careful?.answers, 20, 1, 1000), coins: coins("careful") },
    days: { on: on("days"), days: whole(g.days?.days, 5, 2, 60), coins: coins("days") },
  };
};

/** The admin's rewards rule, cleaned; missing means Koda's defaults. */
export const sanitiseRewards = (raw: unknown): RewardsRule => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<RewardsRule>;
  const seen = new Set<string>();
  const list: KodaReward[] = [];
  for (const x of Array.isArray(r.list) ? r.list : REWARDS_DEFAULTS.list) {
    const item = (x ?? {}) as Partial<KodaReward>;
    const en = label(item.name?.en);
    if (typeof item.id !== "string" || !ID.test(item.id) || seen.has(item.id) || !en) continue;
    seen.add(item.id);
    list.push({ id: item.id, name: { en, km: label(item.name?.km) } });
    if (list.length >= MAX_KODA_REWARDS) break;
  }
  return { free: r.free !== false, paid: r.paid !== false, list, goals: sanitiseGoals(r.goals) };
};

/** A reward's name in the app's language (Khmer falls back to English). */
export const rewardName = (name: string | { en?: string; km?: string }, lang: string): string =>
  typeof name === "string" ? name : (lang === "km" && name.km) || name.en || "";

export interface ChildReward {
  id: string;
  name: string | { en: string; km: string };
  own: boolean;
}

/** Where the child stands on one goal on their day. Extra numbers depend on the goal. */
export interface GoalStand {
  id: GoalId;
  met: boolean;
  /** Koda's coins for reaching it. */
  coins?: number;
  /** plan */
  done?: number;
  total?: number;
  percent?: number;
  /** time */
  minutes?: number;
  cap?: number | null;
  /** careful */
  answers?: number;
  mistakes?: number;
  minAnswers?: number;
  maxMistakes?: number;
  dayOver?: boolean;
  /** days */
  run?: number;
  need?: number;
}

export type WinStatus = "waiting" | "given" | "notNow";

export interface RewardWin {
  id: string;
  goal: GoalId;
  day: string;
  status: WinStatus;
  reward: { id: string; name: string | { en: string; km: string } } | null;
  /** Koda's coins paid to the child for this goal. */
  coins: number;
  at: string;
  answeredAt: string | null;
}

export interface RewardsView {
  enabled: boolean;
  day: string;
  goals: GoalStand[];
  rewards: ChildReward[];
  wins: RewardWin[];
}

export interface OwnReward {
  id: string;
  name: string;
}

export interface RewardSettings {
  off: boolean;
  hidden: string[];
  own: OwnReward[];
  goalsOff: GoalId[];
}

export interface RewardSettingsView extends RewardSettings {
  koda: KodaReward[];
  goals: GoalsRule;
  week: { won: number; given: number };
}

export type RewardRefusal = "offline" | "failed" | "no_reward" | "answered" | "not_a_parent";
const KNOWN: readonly RewardRefusal[] = ["no_reward", "answered", "not_a_parent"];

const offline = (): boolean => typeof navigator !== "undefined" && navigator.onLine === false;
const call = <T,>(path: string, method: "GET" | "POST" | "PUT", body?: unknown): Promise<T> =>
  withFreshToken((token) => request<T>(path, { method, token, body, timeoutMs: 12_000 }));
const refusal = (e: unknown): RewardRefusal =>
  e instanceof ApiError ? (e.isOffline ? "offline" : (KNOWN.find((k) => k === e.code) ?? "failed")) : "offline";

const listeners = new Set<() => void>();
const tell = () => listeners.forEach((fn) => fn());
const L = (learner: string) => encodeURIComponent(learner);

/** The device's own date, which is the child's day. */
export const localDay = (now: Date = new Date()): string => {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
};

export const Rewards = {
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  async load(learner: string, day: string = localDay()): Promise<RewardsView | "offline"> {
    if (offline()) return "offline";
    try {
      return await call<RewardsView>(`/rewards/${L(learner)}?day=${day}`, "GET");
    } catch {
      return "offline";
    }
  },
  /** A parent answers a met goal: a reward from the child's list, or not now (`null`). */
  async answer(learner: string, winId: string, rewardId: string | null): Promise<RewardRefusal | null> {
    if (offline()) return "offline";
    try {
      const body = rewardId ? { answer: "give", rewardId } : { answer: "notNow" };
      await call(`/rewards/wins/${L(learner)}/${encodeURIComponent(winId)}`, "POST", body);
      tell();
      return null;
    } catch (e) {
      return refusal(e);
    }
  },
  async settings(learner: string): Promise<RewardSettingsView | "offline"> {
    if (offline()) return "offline";
    try {
      return await call<RewardSettingsView>(`/rewards/${L(learner)}/settings`, "GET");
    } catch {
      return "offline";
    }
  },
  async saveSettings(learner: string, s: RewardSettings): Promise<RewardRefusal | null> {
    if (offline()) return "offline";
    try {
      await call(`/rewards/${L(learner)}/settings`, "PUT", s);
      tell();
      return null;
    } catch (e) {
      return refusal(e);
    }
  },
};

/** The child's goals and rewards, loaded when online and again after any change. `null` while loading. */
export function useRewards(learner: string | null | undefined): RewardsView | "offline" | null {
  const [view, setView] = useState<RewardsView | "offline" | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => Rewards.subscribe(() => setTick((t) => t + 1)), []);
  useEffect(() => {
    if (!learner) return;
    let live = true;
    void Rewards.load(learner).then((got) => live && setView(got));
    return () => {
      live = false;
    };
  }, [learner, tick]);
  return view;
}
