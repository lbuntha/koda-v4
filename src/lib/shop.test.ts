import { beforeEach, describe, expect, it } from "vitest";
import { CoinLedger } from "./coinLedger";
import { CoinsAPI } from "./coins";
import { ShopAPI, buyItem, freezesHeld, offeredTo, sanitiseShop, wearItem, wornItem, SHOP_DEFAULTS } from "./shop";

const item = (id: string) => ShopAPI.item(id)!;

beforeEach(() => {
  localStorage.clear();
  CoinsAPI.reset();
  ShopAPI.reset();
  CoinLedger.earn("mia", { coins: 1000, why: "test" });
});

describe("the shop catalogue", () => {
  it("ships a freeze, frames and banners", () => {
    const kinds = new Set(ShopAPI.current().items.map((it) => it.kind));
    expect([...kinds].sort()).toEqual(["banner", "frame", "freeze"]);
  });

  it("drops items it could not sell or draw, and repeats", () => {
    const shop = sanitiseShop({
      items: [
        { id: "ok-frame", kind: "frame", price: 100, value: "rose" },
        { id: "ok-frame", kind: "frame", price: 100, value: "sky" },
        { id: "yellow-frame", kind: "frame", price: 100, value: "yellow" },
        { id: "free", kind: "frame", price: 0, value: "rose" },
        { id: "no-art", kind: "avatar", price: 100, value: "" },
        { id: "Bad Id", kind: "banner", price: 100, value: "fishing" },
        { id: "card", kind: "card", price: 100, value: "x" },
      ] as never,
    });
    expect(shop.items.map((it) => it.id)).toEqual(["ok-frame"]);
  });

  it("lets the owner add, rename, hide, move and delete their own items, but only hide shipped ones", () => {
    expect(ShopAPI.addItem({ id: "avatar-tiger", kind: "avatar", price: 200, value: "avatar-tiger", names: { en: "Tiger", km: "ខ្លា" } })).toBe(true);
    expect(ShopAPI.addItem({ id: "avatar-tiger", kind: "avatar", price: 200, value: "x" })).toBe(false);
    ShopAPI.updateItem("avatar-tiger", { price: 350, ages: [5, 9] });
    expect(item("avatar-tiger")).toMatchObject({ price: 350, ages: [5, 9], custom: true });
    ShopAPI.move("avatar-tiger", -1);
    expect(ShopAPI.current().items.at(-2)?.id).toBe("avatar-tiger");
    ShopAPI.removeItem("streak-freeze");
    expect(item("streak-freeze")).toBeTruthy();
    ShopAPI.removeItem("avatar-tiger");
    expect(ShopAPI.item("avatar-tiger")).toBeUndefined();
    expect(ShopAPI.current().items.length).toBe(SHOP_DEFAULTS.items.length);
  });

  it("offers an age-limited item only to those ages, and a hidden one to nobody", () => {
    expect(offeredTo({ ...item("frame-rose"), ages: [5, 7] }, 6)).toBe(true);
    expect(offeredTo({ ...item("frame-rose"), ages: [5, 7] }, 12)).toBe(false);
    expect(offeredTo({ ...item("frame-rose"), hidden: true }, 6)).toBe(false);
  });
});

describe("buying", () => {
  it("takes the price, and a kept item only once", () => {
    expect(buyItem("mia", item("frame-rose"))).toBeNull();
    expect(CoinLedger.balance("mia")).toBe(750);
    expect(buyItem("mia", item("frame-rose"))).toBe("owned");
    expect(CoinLedger.balance("mia")).toBe(750);
  });

  it("refuses when the child is short, and takes nothing", () => {
    expect(buyItem("leo", item("frame-rose"))).toBe("short");
    expect(CoinLedger.balance("leo")).toBe(0);
  });

  it("sells freezes at the coin rule's price, up to the hold", () => {
    CoinsAPI.update({ freezePrice: 40, freezeHold: 2 });
    expect(buyItem("mia", item("streak-freeze"))).toBeNull();
    expect(buyItem("mia", item("streak-freeze"))).toBeNull();
    expect(buyItem("mia", item("streak-freeze"))).toBe("full");
    expect(freezesHeld("mia")).toBe(2);
    expect(CoinLedger.balance("mia")).toBe(920);
    CoinLedger.use("mia", ["freeze:2026-12-04"]);
    expect(freezesHeld("mia")).toBe(1);
    expect(buyItem("mia", item("streak-freeze"))).toBeNull();
  });

  it("sells nothing while the shop is off or the item is hidden", () => {
    ShopAPI.update({ enabled: false });
    expect(buyItem("mia", item("frame-rose"))).toBe("free");
    ShopAPI.update({ enabled: true });
    ShopAPI.updateItem("frame-rose", { hidden: true });
    expect(buyItem("mia", item("frame-rose"))).toBe("free");
  });
});

describe("wearing", () => {
  it("wears only what the child owns, in its own slot, and keeps it when the item is hidden", () => {
    expect(wearItem("mia", "frame", item("frame-sky"))).toBe(false);
    buyItem("mia", item("frame-sky"));
    expect(wearItem("mia", "banner", item("frame-sky"))).toBe(false);
    expect(wearItem("mia", "frame", item("frame-sky"))).toBe(true);
    ShopAPI.updateItem("frame-sky", { hidden: true });
    expect(wornItem("mia", "frame")?.id).toBe("frame-sky");
    wearItem("mia", "frame", null);
    expect(wornItem("mia", "frame")).toBeUndefined();
  });
});
