import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ShopAPI, sanitiseShop } from "./shop";
import { LOOKS, WEAR_ITEMS } from "./wearGoods";

it("sells the same clothes at the same prices as the server", () => {
  const server = readFileSync("server/app/services/shop.py", "utf8").split("WEAR_GOODS = (")[1].split("\n)")[0];
  const rows = [...server.matchAll(/\("(\w+)", "(\w+)", "(\w+)", "(#\w+)", (\d+)\)/g)].map((m) => [...m.slice(1, 5), Number(m[5])]);
  expect(rows).toEqual(LOOKS.flatMap((l) => l.pieces.map((p) => [l.id, ...p])));
});

it("puts them in a shop saved before they existed, and keeps the owner's changes", () => {
  const mine = { ...WEAR_ITEMS[0], price: 7, hidden: true };
  const shop = sanitiseShop({ items: [mine] });
  expect(shop.items.filter((it) => it.id.startsWith("look-"))).toHaveLength(WEAR_ITEMS.length);
  expect(shop.items[0]).toMatchObject({ id: mine.id, price: 7, hidden: true });
  expect(ShopAPI.item(WEAR_ITEMS[1].id)?.names?.en).toBe("Royal · Round glasses");
  expect(ShopAPI.item(WEAR_ITEMS[1].id)?.names?.km).toContain("វ៉ែនតា");
});
