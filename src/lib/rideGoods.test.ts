import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";
import { CoinLedger } from "./coinLedger";
import { RIDE_ITEMS, RIDES } from "./rideGoods";
import { ShopAPI, buyItem, sanitiseItem, sanitiseShop, wearItem, wornItem } from "./shop";

vi.mock("./sync/session", async (orig) => ({ ...(await orig<object>()), accessToken: async () => "t" }));
vi.mock("./sync/api", async (orig) => {
  const real = await orig<typeof import("./sync/api")>();
  const { fakeShopRequest } = await import("./shopTestServer");
  return { ...real, request: fakeShopRequest(real) };
});

beforeEach(() => {
  localStorage.clear();
  ShopAPI.reset();
});

it("sells the same rides at the same prices as the server", () => {
  const server = readFileSync("server/app/services/shop.py", "utf8").split("RIDE_GOODS = (")[1].split("\n)")[0];
  const rows = [...server.matchAll(/\("([^"]+)", "([^"]+)", (\d+)\)/g)].map(([, id, colour, price]) => [id, colour, Number(price)]);
  expect(rows).toEqual(RIDES.map(([id, colour, price]) => [id, colour, price]));
});

it("adds the rides to a shop saved before they existed, and keeps the owner's price", () => {
  const shop = sanitiseShop({ items: [{ ...RIDE_ITEMS[0], price: 90 }] });
  expect(shop.items.filter((it) => it.kind === "ride").map((it) => it.price)).toEqual([90, 500, 500, 500, 500, 500, 500]);
});

it("takes only a real colour", () => {
  expect(sanitiseItem({ ...RIDE_ITEMS[0], value: "fast" })).toBeNull();
});

it("lets a child ride only a scooter they own, one at a time", async () => {
  const [violet, sky] = RIDE_ITEMS;
  expect(wearItem("mia", "ride", violet)).toBe(false);
  expect(wornItem("mia", "ride")).toBeUndefined();
  CoinLedger.earn("mia", { coins: 1200, why: "test" });
  for (const it of [violet, sky]) expect(await buyItem("mia", it)).toBeNull();
  expect(wearItem("mia", "ride", violet)).toBe(true);
  expect(wearItem("mia", "ride", sky)).toBe(true);
  expect(wornItem("mia", "ride")?.value).toBe(sky.value);
});
