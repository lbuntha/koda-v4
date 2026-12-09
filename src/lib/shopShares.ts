/**
 * Buddy shares and collection gifts, on the app side.
 *
 * A child shares a picture they bought with a buddy at 25, 50 or 100 % off;
 * the buddy buys their own copy through `buyItem(…, shareId)`. Everything here
 * is online-only: the server keeps the shares and pays the gifts.
 *
 * `GiftInbox` holds gifts the server paid (a buy that finished a set, or a
 * claim when the Shop opens) until the child has opened the box, so a gift is
 * shown once even if the app closes in between.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { ApiError, request } from "./sync/api";
import { applyDoc } from "./sync/apply";
import { withFreshToken } from "./sync/session";
import { setGiftSink, type ShopGift } from "./shop";

export type Discount = 25 | 50 | 100;
export const DISCOUNTS: readonly Discount[] = [25, 50, 100];

export interface ShareOffer {
  id: string;
  itemId: string;
  discount: Discount;
  /** The sharer as they show on the leaderboard; nulls when they share nothing there. */
  from: { nickname: string | null; avatarSeed: string | null };
}

export interface MyShare {
  id: string;
  itemId: string;
  discount: Discount;
  relationshipId: string;
}

export interface ShareActivity {
  id: string;
  itemId: string;
  discount: Discount;
  direction: "in" | "out";
  /** The buddy's leaderboard nickname, only when they share it. */
  who: string | null;
  /** `theyHave`: the buddy got it another way, so it can never be taken. */
  state: "waiting" | "taken" | "stopped" | "theyHave";
  at: string;
}

export type ShareRefusal = "offline" | "failed" | "not_buddies" | "not_yours" | "not_shareable" | "too_many" | "sharing_off" | "they_have_it";

/** What a buddy pays: the discount off today's price, rounded down. */
export const sharePrice = (price: number, discount: number): number => Math.max(0, Math.floor((price * (100 - discount)) / 100));

const offline = (): boolean => typeof navigator !== "undefined" && navigator.onLine === false;

const KNOWN: readonly ShareRefusal[] = ["not_buddies", "not_yours", "not_shareable", "too_many", "sharing_off", "they_have_it"];

const call = <T,>(path: string, method: "GET" | "POST" | "DELETE", body?: unknown): Promise<T> =>
  withFreshToken((token) => request<T>(path, { method, token, body, timeoutMs: 12_000 }));

const listeners = new Set<() => void>();
const tell = () => listeners.forEach((fn) => fn());

export const ShopShares = {
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  async send(learner: string, relationshipId: string, itemId: string, discount: Discount): Promise<ShareRefusal | null> {
    if (offline()) return "offline";
    try {
      await call("/shop/shares", "POST", { learnerId: learner, relationshipId, itemId, discount });
      tell();
      return null;
    } catch (e) {
      if (e instanceof ApiError) return e.isOffline ? "offline" : (KNOWN.find((k) => k === e.code) ?? "failed");
      return "offline";
    }
  },
  async load(learner: string): Promise<{ offers: ShareOffer[]; mine: MyShare[] } | "offline"> {
    if (offline()) return "offline";
    try {
      return await call<{ offers: ShareOffer[]; mine: MyShare[] }>(`/shop/shares/${encodeURIComponent(learner)}`, "GET");
    } catch {
      return "offline";
    }
  },
  /** Shares to and from this child in the last 30 days, newest first. */
  async activity(learner: string): Promise<ShareActivity[] | "offline"> {
    if (offline()) return "offline";
    try {
      return (await call<{ activity: ShareActivity[] }>(`/shop/shares/${encodeURIComponent(learner)}/activity`, "GET")).activity;
    } catch {
      return "offline";
    }
  },
  async cancel(learner: string, id: string): Promise<boolean> {
    if (offline()) return false;
    try {
      await call(`/shop/shares/${encodeURIComponent(learner)}/${encodeURIComponent(id)}`, "DELETE");
      tell();
      return true;
    } catch {
      return false;
    }
  },
};

/** The best offer per item (biggest discount) for this child, loaded when online. */
export function useShareOffers(learner: string | null | undefined): Map<string, ShareOffer> {
  const [offers, setOffers] = useState<Map<string, ShareOffer>>(() => new Map());
  const [tick, setTick] = useState(0);
  useEffect(() => ShopShares.subscribe(() => setTick((t) => t + 1)), []);
  useEffect(() => {
    if (!learner) return;
    let live = true;
    void ShopShares.load(learner).then((got) => {
      if (!live || got === "offline") return;
      const best = new Map<string, ShareOffer>();
      for (const o of got.offers) if ((best.get(o.itemId)?.discount ?? 0) < o.discount) best.set(o.itemId, o);
      setOffers(best);
    });
    return () => {
      live = false;
    };
  }, [learner, tick]);
  return offers;
}

/** This child's sharing activity, loaded when online and again after a share changes. `null` while loading. */
export function useShareActivity(learner: string | null | undefined): ShareActivity[] | "offline" | null {
  const [list, setList] = useState<ShareActivity[] | "offline" | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => ShopShares.subscribe(() => setTick((t) => t + 1)), []);
  useEffect(() => {
    if (!learner) return;
    let live = true;
    void ShopShares.activity(learner).then((got) => live && setList(got));
    return () => {
      live = false;
    };
  }, [learner, tick]);
  return list;
}

/** Ask the share lists again (after a buy used an offer). */
export const refreshShares = (): void => tell();

// ---- Gift inbox ----------------------------------------------------------

const INBOX = "koda_gift_inbox_v1__";
let inbox: Record<string, ShopGift[]> = {};
const inboxListeners = new Set<() => void>();

const readInbox = (learner: string): ShopGift[] => {
  if (!(learner in inbox)) {
    try {
      const raw = JSON.parse(localStorage.getItem(INBOX + learner) ?? "[]");
      inbox[learner] = Array.isArray(raw) ? raw.filter((g) => g && typeof g.collection === "string" && g.coins > 0) : [];
    } catch {
      inbox[learner] = [];
    }
  }
  return inbox[learner];
};

const writeInbox = (learner: string, gifts: ShopGift[]): void => {
  inbox[learner] = gifts;
  try {
    localStorage.setItem(INBOX + learner, JSON.stringify(gifts));
  } catch {
    /* a full store: the gift still shows this session */
  }
  inboxListeners.forEach((fn) => fn());
};

export const GiftInbox = {
  add(learner: string, gifts: readonly ShopGift[]): void {
    const now = readInbox(learner);
    const fresh = gifts.filter((g) => !now.some((n) => n.collection === g.collection));
    if (fresh.length) writeInbox(learner, [...now, ...fresh]);
  },
  next(learner: string): ShopGift | null {
    return readInbox(learner)[0] ?? null;
  },
  seen(learner: string, collection: string): void {
    writeInbox(
      learner,
      readInbox(learner).filter((g) => g.collection !== collection),
    );
  },
  subscribe(fn: () => void): () => void {
    inboxListeners.add(fn);
    return () => inboxListeners.delete(fn);
  },
  /** Pay gifts for sets finished before (e.g. the owner added the gift later). Quiet when offline. */
  async claim(learner: string): Promise<void> {
    if (offline()) return;
    try {
      const done = await call<{ key: string; rev: number; body: Record<string, unknown>; gifts: ShopGift[] }>(
        "/shop/gifts/claim",
        "POST",
        { learnerId: learner },
      );
      if (done.gifts?.length) {
        applyDoc({ kind: "coinDevice", key: done.key, rev: done.rev, serverSeq: 0, body: done.body });
        GiftInbox.add(learner, done.gifts);
      }
    } catch {
      /* try again next time the Shop opens */
    }
  },
  /** Tests: forget the cache (as an app restart would). */
  reload(): void {
    inbox = {};
  },
  reset(): void {
    inbox = {};
  },
};

setGiftSink((learner, gifts) => GiftInbox.add(learner, gifts));

export function useNextGift(learner: string | null | undefined): ShopGift | null {
  return useSyncExternalStore(
    GiftInbox.subscribe,
    () => (learner ? GiftInbox.next(learner) : null),
    () => null,
  );
}
