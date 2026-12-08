import { describe, expect, it } from "vitest";

import type { ShopCollection, ShopItem } from "./shop";
import { findCollections, findItems, findPictures } from "./shopAdmin";

const col = (id: string, price: number, en: string, km?: string): ShopCollection => ({ id, category: id.replace("col-", ""), kind: "avatar", price, names: { en, km } });
const cols = [col("col-sea", 300, "Sea friends", "មិត្តសមុទ្រ"), col("col-farm", 100, "Farm", "កសិដ្ឋាន"), col("col-space", 200, "Space")];
const counts: Record<string, number> = { "col-sea": 4, "col-farm": 12, "col-space": 7 };
const name = (c: ShopCollection) => c.names?.en ?? c.id;

describe("findCollections", () => {
  it("keeps the shop order unless asked to sort", () => {
    expect(findCollections(cols, "", "order", name, (c) => counts[c.id]).map((c) => c.id)).toEqual(["col-sea", "col-farm", "col-space"]);
  });
  it("sorts by name, price either way, and most pictures", () => {
    const ids = (s: Parameters<typeof findCollections>[2]) => findCollections(cols, "", s, name, (c) => counts[c.id]).map((c) => c.id);
    expect(ids("name")).toEqual(["col-farm", "col-sea", "col-space"]);
    expect(ids("priceLow")).toEqual(["col-farm", "col-space", "col-sea"]);
    expect(ids("priceHigh")).toEqual(["col-sea", "col-space", "col-farm"]);
    expect(ids("most")).toEqual(["col-farm", "col-space", "col-sea"]);
  });
  it("finds by English, Khmer or Art category, ignoring case", () => {
    expect(findCollections(cols, "SEA", "order", name, () => 0).map((c) => c.id)).toEqual(["col-sea"]);
    expect(findCollections(cols, "កសិដ្ឋាន", "order", name, () => 0).map((c) => c.id)).toEqual(["col-farm"]);
    expect(findCollections(cols, "spa", "order", name, () => 0).map((c) => c.id)).toEqual(["col-space"]);
    expect(findCollections(cols, "zebra", "order", name, () => 0)).toEqual([]);
  });
});

describe("findItems", () => {
  const items: ShopItem[] = [
    { id: "frame-rose", kind: "frame", price: 250, value: "rose" },
    { id: "streak-freeze", kind: "freeze", price: 50, value: "" },
    { id: "banner-fishing", kind: "banner", price: 300, value: "fishing", names: { km: "នេសាទ" } },
  ];
  const kind = (it: ShopItem) => it.kind;
  it("finds by id, Khmer name or kind and sorts by price", () => {
    expect(findItems(items, "rose", "order", (it) => it.id, (it) => it.price, kind).map((i) => i.id)).toEqual(["frame-rose"]);
    expect(findItems(items, "នេសាទ", "order", (it) => it.id, (it) => it.price, kind).map((i) => i.id)).toEqual(["banner-fishing"]);
    expect(findItems(items, "", "priceLow", (it) => it.id, (it) => it.price, kind).map((i) => i.price)).toEqual([50, 250, 300]);
    expect(findItems(items, "", "kind", (it) => it.id, (it) => it.price, kind).map((i) => i.kind)).toEqual(["banner", "frame", "freeze"]);
  });
});

describe("findPictures", () => {
  const c: ShopCollection = { ...col("col-sea", 100, "Sea"), category: "sea", pictures: { "sea-whale": { price: 400 }, "sea-crab": { hidden: true } } };
  const items: ShopItem[] = ["sea-whale", "sea-crab", "sea-turtle"].map((v) => ({ id: `art:${v}`, kind: "avatar", value: v, price: c.pictures?.[v]?.price ?? 100, collection: c.id }));
  const ids = (q: string, f: Parameters<typeof findPictures>[3], s: Parameters<typeof findPictures>[4] = "name") => findPictures(items, c, q, f, s).map((i) => i.value);
  it("filters for sale, hidden and own price", () => {
    expect(ids("", "all")).toEqual(["sea-crab", "sea-turtle", "sea-whale"]);
    expect(ids("", "forSale")).toEqual(["sea-turtle", "sea-whale"]);
    expect(ids("", "hidden")).toEqual(["sea-crab"]);
    expect(ids("", "ownPrice")).toEqual(["sea-whale"]);
  });
  it("searches the readable name and sorts by price", () => {
    expect(ids("turt", "all")).toEqual(["sea-turtle"]);
    expect(ids("", "all", "priceHigh")).toEqual(["sea-whale", "sea-crab", "sea-turtle"]);
  });
});
