/**
 * What the coin chip says about the Shop: how many things the child can buy
 * now, and whether any of them are new since the Shop was last opened.
 *
 * "New" rather than "any": a child with coins can nearly always buy something,
 * and a dot that never goes away stops meaning anything. So the Shop, when it
 * opens, remembers what was affordable then (`ShopNews.seen`); the dot comes
 * back only when coins or the catalogue put something new within reach.
 * Kept per child on this device: it is a nudge, not a record.
 */
import { useSyncExternalStore } from "react";
import { CoinLedger } from "./coinLedger";
import { KINDS, ShopAPI, offeredTo, priceOf, subscribeShopAndCoins, useShopItems, type ShopItem } from "./shop";

const SEEN = "koda_shop_seen_v1__";
const listeners = new Set<() => void>();
let version = 0;

const readSeen = (learner: string): Set<string> => {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN + learner) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
};

/**
 * Pictures, frames and banners this child could buy now: for sale to them, not owned, within their coins.
 * `items` must include collections' pictures (`useShopItems`); the catalogue's own list does not.
 */
export function affordable(learner: string, age: number | undefined, items: readonly ShopItem[]): ShopItem[] {
  const shop = ShopAPI.current();
  if (!shop.enabled) return [];
  const balance = CoinLedger.balance(learner);
  const owned = CoinLedger.ownedIds(learner);
  // Streak freezes are left out: a top-up, not something new to collect.
  return items.filter(
    (it) => KINDS[it.kind].keep && offeredTo(it, age) && !owned.has(it.id) && priceOf(it) <= balance,
  );
}

export const ShopNews = {
  /** The Shop opened: what is affordable now is no longer news. */
  seen(learner: string, ids: readonly string[]): void {
    const all = readSeen(learner);
    const before = all.size;
    ids.forEach((id) => all.add(id));
    if (all.size === before) return;
    try {
      localStorage.setItem(SEEN + learner, JSON.stringify([...all]));
    } catch {
      /* storage full or blocked: the dot shows again next time, which is harmless */
    }
    version += 1;
    listeners.forEach((fn) => fn());
  },
  subscribe(fn: () => void): () => void {
    listeners.add(fn);
    const off = subscribeShopAndCoins(fn);
    return () => {
      listeners.delete(fn);
      off();
    };
  },
};

/** `count`: things the child can buy now; `fresh`: one of them has not been seen in the Shop yet. */
export function useShopNews(learner: string | null | undefined, age?: number): { count: number; fresh: boolean } {
  const items = useShopItems();
  const key = useSyncExternalStore(
    ShopNews.subscribe,
    () => {
      if (!learner) return "0|0";
      const can = affordable(learner, age, items);
      const seen = readSeen(learner);
      return `${can.length}|${can.some((it) => !seen.has(it.id)) ? 1 : 0}|${version}`;
    },
    () => "0|0",
  );
  const [count, fresh] = key.split("|");
  return { count: Number(count), fresh: fresh === "1" };
}
