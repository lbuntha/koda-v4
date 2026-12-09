/**
 * Parent rewards, on the app side. Online only: the server holds the coins.
 *
 * Koda's admin sets the rewards (`ShopConfig.rewards`); a parent may hide one,
 * change its price or add their own for a child. A child asks: the coins are
 * held. A parent gives (coins stay spent) or says not now (coins come back).
 */
import { useEffect, useState } from "react";
import { ApiError, request } from "./sync/api";
import { applyDoc } from "./sync/apply";
import { withFreshToken } from "./sync/session";

export interface KodaReward {
  id: string;
  name: { en: string; km: string };
  price: number;
}

export interface RewardsRule {
  free: boolean;
  paid: boolean;
  list: KodaReward[];
}

export const REWARDS_DEFAULTS: RewardsRule = {
  free: true,
  paid: true,
  list: [
    { id: "cartoon", name: { en: "30 min cartoon", km: "មើលតុក្កតា ៣០ នាទី" }, price: 200 },
    { id: "story", name: { en: "Bedtime story", km: "និទានរឿងមុនគេង" }, price: 150 },
    { id: "movie", name: { en: "Pick a movie", km: "រើសរឿងមើលម្តង" }, price: 400 },
    { id: "icecream", name: { en: "Ice cream", km: "ការ៉េម" }, price: 500 },
  ],
};

export const MAX_KODA_REWARDS = 20;
export const MAX_OWN_REWARDS = 5;
export const MIN_PRICE = 10;
export const MAX_PRICE = 100_000;
const ID = /^[a-z0-9][a-z0-9-]{1,39}$/;

const clampPrice = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(MAX_PRICE, Math.max(MIN_PRICE, Math.round(v))) : null;
const label = (v: unknown): string => (typeof v === "string" ? v.trim().slice(0, 40) : "");

/** The admin's rewards rule, cleaned; missing means Koda's defaults. */
export const sanitiseRewards = (raw: unknown): RewardsRule => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<RewardsRule>;
  const seen = new Set<string>();
  const list: KodaReward[] = [];
  for (const x of Array.isArray(r.list) ? r.list : REWARDS_DEFAULTS.list) {
    const item = (x ?? {}) as Partial<KodaReward>;
    const price = clampPrice(item.price);
    const en = label(item.name?.en);
    if (typeof item.id !== "string" || !ID.test(item.id) || seen.has(item.id) || price === null || !en) continue;
    seen.add(item.id);
    list.push({ id: item.id, name: { en, km: label(item.name?.km) }, price });
    if (list.length >= MAX_KODA_REWARDS) break;
  }
  return { free: r.free !== false, paid: r.paid !== false, list };
};

/** A reward's name in the app's language (Khmer falls back to English). */
export const rewardName = (name: string | { en?: string; km?: string }, lang: string): string =>
  typeof name === "string" ? name : (lang === "km" && name.km) || name.en || "";

export interface ChildReward {
  id: string;
  name: string | { en: string; km: string };
  price: number;
  own: boolean;
  /** Koda's price, when the parent set their own. */
  koda?: number;
}

export type AskStatus = "waiting" | "given" | "returned";

export interface RewardAsk {
  id: string;
  rewardId: string;
  name: string | { en: string; km: string };
  price: number;
  status: AskStatus;
  askedAt: string;
  answeredAt: string | null;
}

export interface RewardsView {
  enabled: boolean;
  rewards: ChildReward[];
  asks: RewardAsk[];
}

export interface OwnReward {
  id: string;
  name: string;
  price: number;
}

export interface RewardSettings {
  off: boolean;
  hidden: string[];
  prices: Record<string, number>;
  own: OwnReward[];
}

export interface RewardSettingsView extends RewardSettings {
  koda: KodaReward[];
  week: { earned: number; given: number };
}

export type RewardRefusal = "offline" | "failed" | "rewards_off" | "child_off" | "no_parent" | "no_reward" | "waiting" | "short" | "answered";
const KNOWN: readonly RewardRefusal[] = ["rewards_off", "child_off", "no_parent", "no_reward", "waiting", "short", "answered"];

const offline = (): boolean => typeof navigator !== "undefined" && navigator.onLine === false;
const call = <T,>(path: string, method: "GET" | "POST" | "PUT" | "DELETE", body?: unknown): Promise<T> =>
  withFreshToken((token) => request<T>(path, { method, token, body, timeoutMs: 12_000 }));
const refusal = (e: unknown): RewardRefusal =>
  e instanceof ApiError ? (e.isOffline ? "offline" : (KNOWN.find((k) => k === e.code) ?? "failed")) : "offline";

type Record_ = { key: string; rev: number; body: Record<string, unknown> };
/** Keep the server's coin record at once, as a pull would. */
const keep = (r: Partial<Record_>) => {
  if (r.key && typeof r.rev === "number" && r.body) applyDoc({ kind: "coinDevice", key: r.key, rev: r.rev, serverSeq: 0, body: r.body });
};

const listeners = new Set<() => void>();
const tell = () => listeners.forEach((fn) => fn());
const L = (learner: string) => encodeURIComponent(learner);

export const Rewards = {
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  async load(learner: string): Promise<RewardsView | "offline"> {
    if (offline()) return "offline";
    try {
      return await call<RewardsView>(`/rewards/${L(learner)}`, "GET");
    } catch {
      return "offline";
    }
  },
  async ask(learner: string, rewardId: string): Promise<RewardRefusal | null> {
    if (offline()) return "offline";
    try {
      keep(await call<Record_>("/rewards/ask", "POST", { learnerId: learner, rewardId }));
      tell();
      return null;
    } catch (e) {
      return refusal(e);
    }
  },
  /** The child takes an ask back: the coins return. */
  async cancel(learner: string, askId: string): Promise<RewardRefusal | null> {
    if (offline()) return "offline";
    try {
      keep(await call<Record_>(`/rewards/asks/${L(learner)}/${encodeURIComponent(askId)}`, "DELETE"));
      tell();
      return null;
    } catch (e) {
      return refusal(e);
    }
  },
  /** A parent answers. */
  async answer(learner: string, askId: string, answer: "give" | "notNow"): Promise<RewardRefusal | null> {
    if (offline()) return "offline";
    try {
      await call(`/rewards/asks/${L(learner)}/${encodeURIComponent(askId)}`, "POST", { answer });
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

/** The child's rewards and asks, loaded when online and again after any change. `null` while loading. */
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
