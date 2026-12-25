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
  it("ships a freeze, frames, banners, furniture, clothes and scooters", () => {
    const kinds = new Set(ShopAPI.current().items.map((it) => it.kind));
    expect([...kinds].sort()).toEqual(["bag", "banner", "frame", "freeze", "furniture", "glasses", "hair", "hat", "house", "pants", "ride", "shoes", "top"]);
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
    expect(shop.items.filter((it) => it.kind !== "furniture" && it.kind !== "house" && it.kind !== "ride" && !it.id.startsWith("look-")).map((it) => it.id)).toEqual(["ok-frame"]);
  });

  it("lets the owner add, rename, hide, move and delete their own items, but only hide shipped ones", () => {
    expect(ShopAPI.addItem({ id: "avatar-tiger", kind: "avatar", price: 200, value: "avatar-tiger", names: { en: "Tiger", km: "ខ្លា" } })).toBe(true);
    expect(ShopAPI.addItem({ id: "avatar-tiger", kind: "avatar", price: 200, value: "x" })).toBe(false);
    ShopAPI.updateItem("avatar-tiger", { price: 350, ages: [5, 9] });
    expect(item("avatar-tiger")).toMatchObject({ price: 350, ages: [5, 9], custom: true });
    ShopAPI.move("avatar-tiger", -1);
    expect(ShopAPI.current().items.filter(isSingleItem).at(-2)?.id).toBe("avatar-tiger");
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
    expect(wearItem("mia", "banner", item("frame-sky"))).toBe(false);
    expect(wearItem("mia", "frame", item("frame-sky"))).toBe(true);
    ShopAPI.updateItem("frame-sky", { hidden: true });
    expect(wornItem("mia", "frame")?.id).toBe("frame-sky");
    wearItem("mia", "frame", null);
    expect(wornItem("mia", "frame")).toBeUndefined();
  });
});

describe("a collection from Art", () => {
  const library = [
    { id: "animal-river-dolphin", category: "animals-kh" },
    { id: "animal-tiger", category: "animals-kh" },
    { id: "avatar-fox", category: "avatars" },
  ];

  it("sells every picture filed under the category, named from the art", async () => {
    const { allItems, collectionItems, artName } = await import("./shop");
    expect(ShopAPI.addCollection({ category: "animals-kh", kind: "avatar", price: 200, names: { en: "Animals", km: "សត្វ" } })).toBe(true);
    const col = ShopAPI.current().collections[0];
    const items = collectionItems(col, library);
    expect(items.map((it) => it.id)).toEqual(["art:animal-river-dolphin", "art:animal-tiger"]);
    expect(items[0]).toMatchObject({ kind: "avatar", price: 200, value: "animal-river-dolphin", collection: col.id });
    expect(artName("animal-river-dolphin", "animals-kh")).toBe("Animal River Dolphin");
    expect(artName("avatar-river-dolphin")).toBe("River Dolphin");
    expect(allItems(ShopAPI.current(), library).length).toBe(ShopAPI.current().items.filter((it) => it.kind !== "house").length + 2);
  });

  it("picks up a picture added to the category later", async () => {
    const { collectionItems } = await import("./shop");
    ShopAPI.addCollection({ category: "animals-kh", kind: "avatar", price: 200 });
    const col = ShopAPI.current().collections[0];
    expect(collectionItems(col, [...library, { id: "animal-elephant", category: "animals-kh" }]).length).toBe(3);
  });

  it("never sells the free avatars, and sells a category once", () => {
    expect(ShopAPI.addCollection({ category: "avatars", kind: "avatar", price: 200 })).toBe(false);
    expect(ShopAPI.addCollection({ category: "animals-kh", kind: "avatar", price: 200 })).toBe(true);
    expect(ShopAPI.addCollection({ category: "animals-kh", kind: "banner", price: 300 })).toBe(false);
  });

  it("gives one picture its own price, or hides it, and the whole set can be taken off sale", async () => {
    const { collectionItems } = await import("./shop");
    ShopAPI.addCollection({ category: "animals-kh", kind: "avatar", price: 200 });
    const id = ShopAPI.current().collections[0].id;
    ShopAPI.setPicture(id, "animal-tiger", { price: 500 });
    ShopAPI.setPicture(id, "animal-river-dolphin", { hidden: true });
    let items = collectionItems(ShopAPI.current().collections[0], library);
    expect(items.find((it) => it.value === "animal-tiger")?.price).toBe(500);
    expect(items.find((it) => it.value === "animal-river-dolphin")?.hidden).toBe(true);
    ShopAPI.updateCollection(id, { hidden: true });
    items = collectionItems(ShopAPI.current().collections[0], library);
    expect(items.every((it) => it.hidden)).toBe(true);
  });

  it("buys and wears a picture from a collection, found again by its id", async () => {
    const svg = await import("../assets/svg/useArt");
    const spy = vi.spyOn(svg, "artLibrarySnapshot").mockReturnValue(library.map((a) => ({ ...a, markup: "" })));
    ShopAPI.addCollection({ category: "animals-kh", kind: "avatar", price: 200 });
    const tiger = ShopAPI.item("art:animal-tiger")!;
    expect(tiger).toMatchObject({ kind: "avatar", price: 200 });
    expect(await buyItem("mia", tiger)).toBeNull();
    expect(wearItem("mia", "avatar", tiger)).toBe(true);
    expect(wornItem("mia", "avatar")?.value).toBe("animal-tiger");
    expect(ShopAPI.item("art:avatar-fox")).toBeUndefined();
    spy.mockRestore();
  });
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
  expect(sanitiseShop({ items }).items.filter((it) => it.kind !== "furniture" && it.kind !== "house" && it.kind !== "ride" && !it.id.startsWith("look-"))).toEqual(items);
});
