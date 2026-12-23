import { beforeEach, expect, it, vi } from "vitest";
import { CoinLedger } from "./coinLedger";
import { applyDoc } from "./sync/apply";
import { SessionAPI } from "./sync/session";
import {
  ShopAPI, availableCharacters, buyRefusal, ownsItem, resetStarterClothes,
  sanitiseItem, sanitiseShop, starterItems, wearItem, wornItem, withStarter, type ShopItem,
} from "./shop";

const fox: ShopItem = { id: "fox-model", kind: "companion", value: "fox", price: 150 };
const top: ShopItem = { id: "blue-top", kind: "top", value: "#0000ff", price: 0, access: "free" };
const cap: ShopItem = { id: "red-cap", kind: "hat", value: "#ff0000", price: 100 };

function sync(items: ShopItem[], legacy = false) {
  applyDoc({ kind: "coinDevice", serverSeq: 0, key: "mia:shop", rev: 1, body: {
    starter: { version: 1, items, legacy }, items: Object.fromEntries(items.map(it => [it.id, 1])),
  } });
}

beforeEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  ShopAPI.reset();
  ShopAPI.update({ items: [fox, top, cap] });
});

it("requires explicit free access and validates model and slot IDs", () => {
  expect(sanitiseItem(top)).toEqual(top);
  expect(sanitiseItem({ ...top, access: undefined })).toBeNull();
  expect(sanitiseItem({ ...fox, value: "unknown" })).toBeNull();
  expect(sanitiseShop({ items: [fox, top], starter: { version: 1,
    slots: { companion: fox.id, top: top.id, pants: top.id, shoes: top.id } } }).starter).toBeUndefined();
});

it("shows a complete offline fallback, then respects the server grant and explicit removals", () => {
  vi.spyOn(SessionAPI, "current").mockReturnValue({ learnerId: "mia" } as ReturnType<typeof SessionAPI.current>);
  const fallback = starterItems("mia");
  expect(fallback.map(it => it.kind)).toEqual(["companion", "top", "pants", "shoes"]);
  expect(starterItems("another")).toEqual([]);
  wearItem("mia", "pants", null);
  sync([...fallback.filter(it => it.kind !== "top"), top]);
  expect(wornItem("mia", "top")).toEqual(top);
  expect(wornItem("mia", "pants")).toBeUndefined();
  expect(ownsItem("mia", top)).toBe(true);
  expect(withStarter("mia", [top]).filter(it => it.id === top.id)).toHaveLength(1);
  expect(wearItem("mia", "hat", cap)).toBe(false);
  expect(wearItem("mia", "hat", top)).toBe(false);
  ShopAPI.update({ enabled: false, items: [] });
  resetStarterClothes("mia");
  expect(wornItem("mia", "pants")?.id).toBe("starter-pants");
  expect(wornItem("mia", "top")).toEqual(top);
  expect(CoinLedger.balance("mia")).toBe(0);
});

it("keeps paid models locked until owned and preserves legacy choices", () => {
  expect(availableCharacters("mia")).not.toContain("fox");
  sync([], true);
  expect(availableCharacters("mia")).toContain("fox");
  expect(wornItem("mia", "top")).toBeUndefined();
  expect(buyRefusal("mia", fox)).toBe("owned");
});

it("keeps a starter through later syncs and price changes", () => {
  sync([top]);
  applyDoc({ kind: "coinDevice", serverSeq: 0, key: "mia:shop", rev: 2, body: { items: { [fox.id]: 1 } } });
  ShopAPI.update({ items: [fox, { ...top, price: 50, access: "paid" }] });
  expect(availableCharacters("mia")).toContain("fox");
  expect(wornItem("mia", "top")).toEqual(top);
  expect(buyRefusal("mia", ShopAPI.item(top.id)!)).toBe("owned");
});

it("resets each learner to the outfit granted at signup after the defaults change", () => {
  sync([top]);
  const green = { ...top, id: "green-top", value: "#00aa00" };
  ShopAPI.update({ items: [green], starter: { version: 2, slots: {
    companion: "starter-companion", top: green.id, pants: "starter-pants", shoes: "starter-shoes",
  } } });
  applyDoc({ kind: "coinDevice", serverSeq: 1, key: "lee:shop", rev: 1, body: {
    starter: { version: 2, items: [green] }, items: { [green.id]: 1 },
  } });
  for (const id of ["mia", "lee"]) wearItem(id, "top", null);
  resetStarterClothes("mia");
  expect(wornItem("mia", "top")).toEqual(top);
  expect(wornItem("lee", "top")).toBeUndefined();
  resetStarterClothes("lee");
  expect(wornItem("lee", "top")).toEqual(green);
});
