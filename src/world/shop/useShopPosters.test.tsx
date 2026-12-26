import { renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import * as shop from "../../lib/shop";
import { useShopPosters } from "./useShopPosters";

afterEach(() => vi.restoreAllMocks());

const item = (id: string, kind: shop.ShopKind, more: Partial<shop.ShopItem> = {}): shop.ShopItem => ({ id, kind, value: "#0284c7", price: 10, names: { en: id, km: id }, ...more });

it("has the mall's name and one poster for each department with something for sale", () => {
  vi.spyOn(shop, "useShop").mockReturnValue({ ...shop.SHOP_DEFAULTS, items: [
    item("a", "hat"), item("b", "hat"), item("c", "ride"), item("d", "companion", { value: "bear" }),
    item("free", "top", { price: 0 }), item("off", "bag", { hidden: true }),
  ] });
  const [sign, ...goods] = renderHook(() => useShopPosters()).result.current;
  expect(sign.sign).toBe(true);
  expect(goods.filter((p) => p.goods).map((p) => p.goods!.kind)).toEqual(["hat", "ride"]);
  /* A character shows its portrait. */
  expect(goods.filter((p) => p.src)).toHaveLength(1);
});
