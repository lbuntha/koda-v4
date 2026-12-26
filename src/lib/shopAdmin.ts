/**
 * Search and sort for Admin → Shop. Pure, so a long catalogue is found the same
 * way in every list and tested without a screen.
 */
import { type ShopItem } from "./shop";

export type ItemSort = "order" | "name" | "priceLow" | "priceHigh" | "kind";

export const ITEM_SORTS: ItemSort[] = ["order", "name", "priceLow", "priceHigh", "kind"];

/** Lower-cased, trimmed, Khmer kept as typed: a search matches any part of any field. */
const norm = (s: string) => s.trim().toLowerCase();
const matches = (query: string, ...fields: (string | undefined)[]) => {
  const q = norm(query);
  return !q || fields.some((f) => f && norm(f).includes(q));
};
const byName = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: "base", numeric: true });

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
