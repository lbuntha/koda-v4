import { beforeEach, describe, expect, it, vi } from "vitest";
import { CoinLedger } from "./coinLedger";
import { CoinsAPI } from "./coins";
import { shopServer as server } from "./shopTestServer";
import { ShopAPI, buyItem, giftNeeds, paidFor, sanitiseCollection, sanitiseShop } from "./shop";
import { GiftInbox, ShopShares, sharePrice } from "./shopShares";

vi.mock("./sync/session", async (orig) => ({ ...(await orig<object>()), accessToken: async () => "t" }));
vi.mock("./sync/api", async (orig) => {
  const real = await orig<typeof import("./sync/api")>();
  const { fakeShopRequest } = await import("./shopTestServer");
  return { ...real, request: fakeShopRequest(real) };
});

beforeEach(() => {
  server.offline = false;
  server.calls = 0;
  server.sent = [];
  server.offers = [];
  server.gifts = [];
  localStorage.clear();
  CoinsAPI.reset();
  ShopAPI.reset();
  GiftInbox.reset();
  CoinLedger.earn("mia", { coins: 1000, why: "test" });
});

const col = { id: "lab", category: "shop-lab", kind: "avatar", price: 100 };

describe("buddy share prices", () => {
  it("takes the discount off and rounds down", () => {
    expect(sharePrice(250, 50)).toBe(125);
    expect(sharePrice(99, 25)).toBe(74);
    expect(sharePrice(250, 100)).toBe(0);
  });
});

describe("shop rule fields", () => {
  it("keeps a collection's gift between 1 and 1000 coins, and drops 0", () => {
    expect(sanitiseCollection({ ...col, gift: { coins: 50 } })?.gift).toEqual({ coins: 50 });
    expect(sanitiseCollection({ ...col, gift: { coins: 0 } })?.gift).toBeUndefined();
    expect(sanitiseCollection({ ...col, gift: { coins: 5000 } })?.gift).toEqual({ coins: 1000 });
  });

  it("keeps the gift's share of the set between 50 and 100 %, and drops 100 (the default)", () => {
    expect(sanitiseCollection({ ...col, gift: { coins: 50, percent: 70 } })?.gift).toEqual({ coins: 50, percent: 70 });
    expect(sanitiseCollection({ ...col, gift: { coins: 50, percent: 20 } })?.gift).toEqual({ coins: 50, percent: 50 });
    expect(sanitiseCollection({ ...col, gift: { coins: 50, percent: 100 } })?.gift).toEqual({ coins: 50 });
  });

  it("rounds the gift up to whole pictures, as the server does", () => {
    const at = (percent?: number) => sanitiseCollection({ ...col, gift: { coins: 50, ...(percent ? { percent } : {}) } })!;
    expect(giftNeeds(at(), 8)).toBe(8);
    expect(giftNeeds(at(70), 8)).toBe(6);
    expect(giftNeeds(at(60), 9)).toBe(6);
    expect(giftNeeds(at(50), 1)).toBe(1);
  });

  it("has sharing on unless the owner turns it off", () => {
    expect(sanitiseShop({}).share).toEqual({ enabled: true });
    expect(sanitiseShop({ share: { enabled: false } }).share).toEqual({ enabled: false });
  });
});

describe("paid for", () => {
  it("counts a bought picture but not a buddy's gift", () => {
    CoinLedger.earn("mia", { coins: 0, why: "x" });
    localStorage.setItem(
      "koda_coin_device_v1__mia:shop",
      JSON.stringify({ items: { "art:a": 1, "art:b": 1 }, bought: { "art:a": 1 }, history: [] }),
    );
    expect(paidFor("mia", "art:a")).toBe(true);
    expect(paidFor("mia", "art:b")).toBe(false);
  });
});

describe("sharing", () => {
  it("sends a share to the server", async () => {
    expect(await ShopShares.send("mia", "rel1", "art:a", 50)).toBeNull();
    expect(server.sent).toEqual([{ learnerId: "mia", relationshipId: "rel1", itemId: "art:a", discount: 50 }]);
  });

  it("says offline and asks nothing while offline", async () => {
    server.offline = true;
    expect(await ShopShares.load("mia")).toBe("offline");
    expect(await ShopShares.send("mia", "rel1", "art:a", 50)).toBe("offline");
  });

  it("loads offers", async () => {
    server.offers = [{ id: "s1", itemId: "art:a", discount: 50, from: { nickname: "Sam", avatarSeed: null } }];
    const got = await ShopShares.load("mia");
    expect(got !== "offline" && got.offers.map((o) => o.id)).toEqual(["s1"]);
  });

  it("buys through a share by sending its id", async () => {
    server.offers = [{ id: "s1", itemId: "frame-violet", discount: 50, from: { nickname: null, avatarSeed: null } }];
    expect(await buyItem("mia", ShopAPI.item("frame-violet")!, "s1")).toBeNull();
    expect(CoinLedger.balance("mia")).toBe(875);
    expect(server.lastBuy).toMatchObject({ itemId: "frame-violet", shareId: "s1" });
  });
});

describe("gift inbox", () => {
  it("shows each gift a buy paid once, and remembers it after a reload", async () => {
    server.gifts = [{ collection: "lab", coins: 50 }];
    await buyItem("mia", ShopAPI.item("frame-violet")!);
    expect(GiftInbox.next("mia")).toEqual({ collection: "lab", coins: 50 });
    GiftInbox.reload();
    expect(GiftInbox.next("mia")).toEqual({ collection: "lab", coins: 50 });
    GiftInbox.seen("mia", "lab");
    expect(GiftInbox.next("mia")).toBeNull();
  });

  it("claims gifts for sets finished earlier", async () => {
    server.gifts = [{ collection: "lab", coins: 70 }];
    await GiftInbox.claim("mia");
    expect(GiftInbox.next("mia")).toEqual({ collection: "lab", coins: 70 });
  });
});
