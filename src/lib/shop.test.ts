import { beforeEach, describe, expect, it, vi } from "vitest";
import { CoinLedger } from "./coinLedger";
import { CoinsAPI } from "./coins";
import { shopServer as server } from "./shopTestServer";
import { ShopAPI, buyItem, buyRefusal, freezesHeld, offeredTo, sanitiseShop, wearItem, wornItem, SHOP_DEFAULTS, FURNITURE_ITEMS, isSingleItem, ownedFurniture } from "./shop";

const item = (id: string) => ShopAPI.item(id)!;

vi.mock("./sync/session", async (orig) => ({ ...(await orig<object>()), accessToken: async () => "t" }));
vi.mock("./sync/api", async (orig) => {
  const real = await orig<typeof import("./sync/api")>();
  const { fakeShopRequest } = await import("./shopTestServer");
  return { ...real, request: fakeShopRequest(real) };
});

beforeEach(() => {
  server.offline = false;
  server.calls = 0;
  localStorage.clear();
  CoinsAPI.reset();
  ShopAPI.reset();
  CoinLedger.earn("mia", { coins: 1000, why: "test" });
});

describe("room furniture", () => {
  it("sells every styled piece, kept for good, even from a catalogue saved before furniture", () => {
    expect(FURNITURE_ITEMS.map((it) => it.value)).toContain("bed:khmer");
    expect(FURNITURE_ITEMS.find((it) => it.id === "room-bed-khmer")?.price).toBe(400);
    const old = sanitiseShop({ items: [{ id: "frame-violet", kind: "frame", price: 250, value: "violet" }] });
    expect(old.items.filter((it) => it.kind === "furniture")).toHaveLength(FURNITURE_ITEMS.length);
    // The owner's own price for a piece stays.
    const repriced = sanitiseShop({ items: [{ id: "room-bed-khmer", kind: "furniture", price: 99, value: "bed:khmer" }] });
    expect(repriced.items.filter((it) => it.id === "room-bed-khmer").map((it) => it.price)).toEqual([99]);
    // A broken piece name never reaches the room.
    expect(sanitiseShop({ items: [{ id: "room-x", kind: "furniture", price: 9, value: "<b>" }] }).items.some((it) => it.id === "room-x")).toBe(false);
    // Room furniture has its own studio later: not in the owner's single items list.
    expect(isSingleItem(FURNITURE_ITEMS[0])).toBe(false);
  });

  it("knows which pieces a child owns: a bought piece is theirs (its piece id, for the room)", async () => {
    expect(ownedFurniture("mia")).toEqual([]);
    expect(await buyItem("mia", FURNITURE_ITEMS.find((it) => it.id === "room-plant-space")!)).toBeNull();
    expect(await buyItem("mia", item("frame-rose"))).toBeNull();
    expect(ownedFurniture("mia")).toEqual(["plant:space"]);
  });
});

describe("the shop catalogue", () => {
  it("ships a freeze, frames, furniture, clothes and scooters", () => {
    const kinds = new Set(ShopAPI.current().items.map((it) => it.kind));
    expect([...kinds].sort()).toEqual(["bag", "frame", "freeze", "furniture", "glasses", "hair", "hat", "house", "pants", "pet", "ride", "shoes", "top"]);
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
    expect(shop.items.filter((it) => it.kind !== "furniture" && it.kind !== "house" && it.kind !== "ride" && !it.id.startsWith("look-") && !it.id.startsWith("cute-")).map((it) => it.id)).toEqual(["ok-frame"]);
  });

  it("lets the owner add, rename, hide, move and delete their own items, but only hide shipped ones", () => {
    expect(ShopAPI.addItem({ id: "frame-tiger", kind: "frame", price: 200, value: "rose", names: { en: "Tiger", km: "ខ្លា" } })).toBe(true);
    expect(ShopAPI.addItem({ id: "frame-tiger", kind: "frame", price: 200, value: "sky" })).toBe(false);
    ShopAPI.updateItem("frame-tiger", { price: 350, ages: [5, 9] });
    expect(item("frame-tiger")).toMatchObject({ price: 350, ages: [5, 9], custom: true });
    ShopAPI.move("frame-tiger", -1);
    expect(ShopAPI.current().items.filter(isSingleItem).at(-2)?.id).toBe("frame-tiger");
    ShopAPI.removeItem("streak-freeze");
    expect(item("streak-freeze")).toBeTruthy();
    ShopAPI.removeItem("frame-tiger");
    expect(ShopAPI.item("frame-tiger")).toBeUndefined();
    expect(ShopAPI.current().items.length).toBe(SHOP_DEFAULTS.items.length);
  });

  it("offers an age-limited item only to those ages, and a hidden one to nobody", () => {
    expect(offeredTo({ ...item("frame-rose"), ages: [5, 7] }, 6)).toBe(true);
    expect(offeredTo({ ...item("frame-rose"), ages: [5, 7] }, 12)).toBe(false);
    expect(offeredTo({ ...item("frame-rose"), hidden: true }, 6)).toBe(false);
  });
});

describe("buying", () => {
  it("takes the price, and a kept item only once", async () => {
    expect(await buyItem("mia", item("frame-rose"))).toBeNull();
    expect(CoinLedger.balance("mia")).toBe(750);
    expect(await buyItem("mia", item("frame-rose"))).toBe("owned");
    expect(CoinLedger.balance("mia")).toBe(750);
  });

  it("refuses when the child is short, and takes nothing", async () => {
    expect(await buyItem("leo", item("frame-rose"))).toBe("short");
    expect(CoinLedger.balance("leo")).toBe(0);
  });

  it("sells freezes at the coin rule's price, up to the hold", async () => {
    CoinsAPI.update({ freezePrice: 40, freezeHold: 2 });
    expect(await buyItem("mia", item("streak-freeze"))).toBeNull();
    expect(await buyItem("mia", item("streak-freeze"))).toBeNull();
    expect(await buyItem("mia", item("streak-freeze"))).toBe("full");
    expect(freezesHeld("mia")).toBe(2);
    expect(CoinLedger.balance("mia")).toBe(920);
    CoinLedger.use("mia", ["freeze:2026-12-04"]);
    expect(freezesHeld("mia")).toBe(1);
    expect(await buyItem("mia", item("streak-freeze"))).toBeNull();
  });

  it("needs the internet: offline, nothing is spent", async () => {
    server.offline = true;
    expect(await buyItem("mia", item("frame-rose"))).toBe("offline");
    expect(CoinLedger.balance("mia")).toBe(1000);
    expect(CoinLedger.bought("mia", "frame-rose")).toBe(0);
  });

  it("asks the server even when this phone thinks coins are short (another phone may have sent more)", async () => {
    expect(await buyItem("leo", item("frame-rose"))).toBe("short");
    expect(server.calls).toBe(1);
    expect(buyRefusal("mia", item("frame-rose"))).toBeNull();
  });

  it("does not offer a streak freeze while streaks are off", async () => {
    const { StreakAPI } = await import("./streak");
    StreakAPI.update({ enabled: false });
    expect(offeredTo(item("streak-freeze"))).toBe(false);
    expect(offeredTo(item("frame-rose"))).toBe(true);
    StreakAPI.update({ enabled: true });
  });

  it("sells nothing while the shop is off or the item is hidden", async () => {
    ShopAPI.update({ enabled: false });
    expect(await buyItem("mia", item("frame-rose"))).toBe("free");
    ShopAPI.update({ enabled: true });
    ShopAPI.updateItem("frame-rose", { hidden: true });
    expect(await buyItem("mia", item("frame-rose"))).toBe("free");
  });
});

describe("wearing", () => {
  it("wears only what the child owns, in its own slot, and keeps it when the item is hidden", async () => {
    expect(wearItem("mia", "frame", item("frame-sky"))).toBe(false);
    await buyItem("mia", item("frame-sky"));
    expect(wearItem("mia", "hat", item("frame-sky"))).toBe(false);
    expect(wearItem("mia", "frame", item("frame-sky"))).toBe(true);
    ShopAPI.updateItem("frame-sky", { hidden: true });
    expect(wornItem("mia", "frame")?.id).toBe("frame-sky");
    wearItem("mia", "frame", null);
    expect(wornItem("mia", "frame")).toBeUndefined();
  });
});

it("drops picture sets and banners from a catalogue saved before they left the Shop", () => {
  const shop = sanitiseShop({
    collections: [{ id: "lab", category: "lab", kind: "avatar", price: 150 }],
    items: [
      { id: "banner-fishing", kind: "banner", price: 300, value: "fishing" },
      { id: "frame-rose", kind: "frame", price: 250, value: "rose" },
    ],
  } as never);
  expect(shop).not.toHaveProperty("collections");
  expect(shop.items.filter(isSingleItem).map((it) => it.id)).toContain("frame-rose");
  expect(shop.items.some((it) => it.id === "banner-fishing")).toBe(false);
});

it("releases a wardrobe item, charges once and preserves it after withdrawal", async () => {
  const pants = { id: "park-pants", kind: "pants", price: 30, value: "#534ab7", hidden: true } as const;
  expect(ShopAPI.addItem({ ...pants, value: "invalid" })).toBe(false);
  ShopAPI.addItem(pants);
  expect(buyRefusal("mia", pants)).toBe("free");
  ShopAPI.updateItem(pants.id, { hidden: false });
  const released = item(pants.id);
  expect(await buyItem("mia", released)).toBeNull();
  expect(await buyItem("mia", released)).toBe("owned");
  expect(CoinLedger.balance("mia")).toBe(970);
  expect(wearItem("mia", "shoes", released)).toBe(false);
  expect(wearItem("mia", "pants", released)).toBe(true);
  ShopAPI.updateItem(pants.id, { hidden: true });
  expect(wornItem("mia", "pants")?.value).toBe(pants.value);
  expect(wornItem("leo", "pants")).toBeUndefined();
});

it("keeps a large city wardrobe intact beyond the original 200 item limit", () => {
  const items = Array.from({ length: 1000 }, (_, index) => ({
    id: "district-" + index, kind: "shoes" as const, value: "#534ab7", price: 30,
  }));
  expect(sanitiseShop({ items }).items.filter((it) => it.kind !== "furniture" && it.kind !== "house" && it.kind !== "ride" && !it.id.startsWith("look-") && !it.id.startsWith("cute-"))).toEqual(items);
});

describe("plush collection", () => {
  it("keeps all 50 priced, bilingual designs in saved shops", () => {
    const first = item("cute-bunny-hat");
    const saved = sanitiseShop({items: [{...first, hidden: true, price: 15}]});
    const goods = saved.items.filter(piece => piece.id.startsWith("cute-"));
    expect(goods).toHaveLength(50);
    expect(new Set(goods.map(piece => piece.id)).size).toBe(50);
    expect(goods[0]).toMatchObject({hidden:true,price:15});
    for (const piece of goods) {
      expect(piece.names?.en && piece.names.km).toBeTruthy();
      expect(piece.price).toBeGreaterThan(0);
      if (piece.kind !== "ride") expect(item(piece.id).style).toBeTruthy();
    }
  });

  it("keeps a pet beside Koda while changing backpacks and wings", async () => {
    expect(wearItem("mia", "pet", item("cute-bunny-pet"))).toBe(false);
    for (const id of ["cute-bunny-pet", "cute-kitty-bag", "cute-angel-bag"]) {
      const piece = item(id);
      expect(await buyItem("mia", piece)).toBeNull();
      expect(wearItem("mia", id.endsWith("-pet") ? "pet" : "bag", piece)).toBe(true);
    }
    expect(wornItem("mia","pet")?.style).toBe("bunny");
    expect(wornItem("mia","bag")?.style).toBe("angel");
    expect(wearItem("mia","pet",null)).toBe(true);
    expect(wornItem("mia","pet")).toBeUndefined();
  });
});
