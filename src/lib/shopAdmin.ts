/**
 * Search, sort and filter for Admin → Shop. Pure, so a catalogue of hundreds
 * of pictures is found the same way in every list and tested without a screen.
 */
import { artName, type ShopCollection, type ShopItem } from "./shop";

export type CollectionSort = "order" | "name" | "priceLow" | "priceHigh" | "most";
export type ItemSort = "order" | "name" | "priceLow" | "priceHigh" | "kind";
export type PictureSort = "name" | "priceLow" | "priceHigh";
export type PictureFilter = "all" | "forSale" | "hidden" | "ownPrice";

export const COLLECTION_SORTS: CollectionSort[] = ["order", "name", "priceLow", "priceHigh", "most"];
export const ITEM_SORTS: ItemSort[] = ["order", "name", "priceLow", "priceHigh", "kind"];
export const PICTURE_SORTS: PictureSort[] = ["name", "priceLow", "priceHigh"];
export const PICTURE_FILTERS: PictureFilter[] = ["all", "forSale", "hidden", "ownPrice"];

/** Lower-cased, trimmed, Khmer kept as typed: a search matches any part of any field. */
const norm = (s: string) => s.trim().toLowerCase();
const matches = (query: string, ...fields: (string | undefined)[]) => {
  const q = norm(query);
  return !q || fields.some((f) => f && norm(f).includes(q));
};
const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });

/** Collections matching `query` (name in either language, Art category), in `sort` order. */
export const findCollections = (
  collections: readonly ShopCollection[],
  query: string,
  sort: CollectionSort,
  name: (c: ShopCollection) => string,
  pictures: (c: ShopCollection) => number,
): ShopCollection[] => {
  const found = collections.filter((c) => matches(query, name(c), c.names?.en, c.names?.km, c.category));
  if (sort === "order") return found;
  return [...found].sort((a, b) => {
    if (sort === "priceLow") return a.price - b.price || byName(name(a), name(b));
    if (sort === "priceHigh") return b.price - a.price || byName(name(a), name(b));
    if (sort === "most") return pictures(b) - pictures(a) || byName(name(a), name(b));
    return byName(name(a), name(b));
  });
};

/** Single items matching `query` (name in either language, id, kind label), in `sort` order. */
export const findItems = (
  items: readonly ShopItem[],
  query: string,
  sort: ItemSort,
  name: (it: ShopItem) => string,
  price: (it: ShopItem) => number,
  kindLabel: (it: ShopItem) => string,
): ShopItem[] => {
  const found = items.filter((it) => matches(query, name(it), it.names?.en, it.names?.km, it.id, kindLabel(it)));
  if (sort === "order") return found;
  return [...found].sort((a, b) => {
    if (sort === "priceLow") return price(a) - price(b) || byName(name(a), name(b));
    if (sort === "priceHigh") return price(b) - price(a) || byName(name(a), name(b));
    if (sort === "kind") return byName(kindLabel(a), kindLabel(b)) || byName(name(a), name(b));
    return byName(name(a), name(b));
  });
};

/** A collection's pictures matching `query` (art id, readable name, own names), `filter`, in `sort` order. */
export const findPictures = (items: readonly ShopItem[], col: ShopCollection, query: string, filter: PictureFilter, sort: PictureSort): ShopItem[] => {
  const label = (it: ShopItem) => artName(it.value, col.category);
  const found = items.filter((it) => {
    const own = col.pictures?.[it.value] ?? {};
    if (filter === "forSale" && own.hidden) return false;
    if (filter === "hidden" && !own.hidden) return false;
    if (filter === "ownPrice" && own.price === undefined) return false;
    return matches(query, it.value, label(it), own.names?.en, own.names?.km);
  });
  return [...found].sort((a, b) => {
    if (sort === "priceLow") return a.price - b.price || byName(label(a), label(b));
    if (sort === "priceHigh") return b.price - a.price || byName(label(a), label(b));
    return byName(label(a), label(b));
  });
};
