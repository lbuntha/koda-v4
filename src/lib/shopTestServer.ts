/**
 * Tests only: a stand-in for the server's shop routes with the same rules,
 * recording on `<learner>:shop`. Use from a `vi.mock("…/sync/api")` factory.
 */
import type { ApiError as ApiErrorType } from "./sync/api";

export const shopServer = {
  offline: false,
  calls: 0,
  purchases: 0,
  /** Shares sent with `/shop/shares`. */
  sent: [] as unknown[],
  /** What `GET /shop/shares/…` answers as offers. */
  offers: [] as unknown[],
  /** What `GET /shop/shares/…` answers as the child's own shares. */
  mine: [] as { id: string }[],
  /** Gifts the next buy or claim pays. */
  gifts: [] as unknown[],
  lastBuy: null as Record<string, unknown> | null,
  /** What `GET /shop/shares/…/activity` answers. */
  activity: [] as unknown[],
};

export function fakeShopRequest(real: { ApiError: typeof ApiErrorType; request: (...a: never[]) => unknown }) {
  return async (path: string, opts: { body?: unknown; method?: string } = {}) => {
    if (!path.startsWith("/shop/")) return (real.request as (...a: unknown[]) => unknown)(path, opts);
    shopServer.calls += 1;
    if (path === "/shop/buy") shopServer.purchases += 1;
    if (shopServer.offline) throw new real.ApiError(0, "api_unreachable", "offline");
    const takeGifts = () => {
      const g = shopServer.gifts;
      shopServer.gifts = [];
      return g;
    };
    if (path === "/shop/shares") {
      shopServer.sent.push(opts.body);
      return { id: "s-new" };
    }
    if (path.startsWith("/shop/shares/") && path.endsWith("/activity")) return { activity: shopServer.activity };
    if (path.startsWith("/shop/shares/")) {
      if (opts.method === "DELETE") {
        const id = path.split("/").pop();
        shopServer.mine = shopServer.mine.filter((m) => m.id !== id);
        return null;
      }
      return { offers: shopServer.offers, mine: shopServer.mine };
    }
    if (path === "/shop/gifts/claim") {
      const { learnerId } = opts.body as { learnerId: string };
      return { key: `${learnerId}:shop`, rev: 1, body: {}, gifts: takeGifts() };
    }
    const shop = await import("./shop");
    const { learnerId, itemId, shareId } = opts.body as { learnerId: string; itemId: string; shareId?: string };
    shopServer.lastBuy = opts.body as Record<string, unknown>;
    const it = shop.ShopAPI.item(itemId);
    if (!it) throw new real.ApiError(409, "not_for_sale", "not for sale");
    const why = shop.buyRefusal(learnerId, it, shareId);
    if (why) throw new real.ApiError(409, why, why);
    const key = `${learnerId}:shop`;
    const mine = JSON.parse(localStorage.getItem(`koda_coin_device_v1__${key}`) ?? "{}");
    const offer = shareId ? (shopServer.offers as { id: string; discount: number }[]).find((o) => o.id === shareId) : undefined;
    if (shareId && !offer) throw new real.ApiError(409, "offer_gone", "offer gone");
    const price = offer ? Math.floor((shop.priceOf(it) * (100 - offer.discount)) / 100) : shop.priceOf(it);
    const balance = (await import("./coinLedger")).CoinLedger.balance(learnerId);
    if (balance < price) throw new real.ApiError(409, "short", "short");
    const paid = price > 0;
    const body = {
      ...mine,
      spent: (mine.spent ?? 0) + price,
      items: { ...mine.items, [itemId]: (mine.items?.[itemId] ?? 0) + 1 },
      ...(paid ? { bought: { ...mine.bought, [itemId]: (mine.bought?.[itemId] ?? 0) + 1 } } : {}),
    };
    if (offer) shopServer.offers = shopServer.offers.filter((o) => o !== offer);
    return { key, body, gifts: takeGifts() };
  };
}
