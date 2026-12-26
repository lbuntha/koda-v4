import { describe, expect, it } from "vitest";

import type { ShopItem } from "./shop";
import { findItems } from "./shopAdmin";

describe("findItems", () => {
  const items: ShopItem[] = [
    { id: "frame-rose", kind: "frame", price: 250, value: "rose" },
    { id: "streak-freeze", kind: "freeze", price: 50, value: "" },
    { id: "city-cap", kind: "hat", price: 300, value: "#2575cf", names: { km: "មួក" } },
  ];
  const kind = (it: ShopItem) => it.kind;
  it("finds by id, Khmer name or kind and sorts by price", () => {
    expect(findItems(items, "rose", "order", (it) => it.id, (it) => it.price, kind).map((i) => i.id)).toEqual(["frame-rose"]);
    expect(findItems(items, "មួក", "order", (it) => it.id, (it) => it.price, kind).map((i) => i.id)).toEqual(["city-cap"]);
    expect(findItems(items, "", "priceLow", (it) => it.id, (it) => it.price, kind).map((i) => i.price)).toEqual([50, 250, 300]);
    expect(findItems(items, "", "kind", (it) => it.id, (it) => it.price, kind).map((i) => i.kind)).toEqual(["frame", "freeze", "hat"]);
  });
});
