/**
 * Tests only: a stand-in for the server's `/shop/buy` with the same rules,
 * recording on `<learner>:shop`. Use from a `vi.mock("…/sync/api")` factory.
 */
import type { ApiError as ApiErrorType } from "./sync/api";

export const shopServer = { offline: false, calls: 0 };

export function fakeShopRequest(real: { ApiError: typeof ApiErrorType; request: (...a: never[]) => unknown }) {
  return async (path: string, opts: { body?: unknown } = {}) => {
    if (path !== "/shop/buy") return (real.request as (...a: unknown[]) => unknown)(path, opts);
    shopServer.calls += 1;
    if (shopServer.offline) throw new real.ApiError(0, "api_unreachable", "offline");
    const shop = await import("./shop");
    const { learnerId, itemId } = opts.body as {
      learnerId: string;
      itemId: string;
    };
    const it = shop.ShopAPI.item(itemId);
    if (!it) throw new real.ApiError(409, "not_for_sale", "not for sale");
    const why = shop.buyRefusal(learnerId, it);
    if (why) throw new real.ApiError(409, why, why);
    const key = `${learnerId}:shop`;
    const mine = JSON.parse(localStorage.getItem(`koda_coin_device_v1__${key}`) ?? "{}");
    const body = {
      ...mine,
      spent: (mine.spent ?? 0) + shop.priceOf(it),
      items: { ...mine.items, [itemId]: (mine.items?.[itemId] ?? 0) + 1 },
    };
    return { key, body };
  };
}
