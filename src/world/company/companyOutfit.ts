import type { ShopItem } from "../../lib/shop";
import { outfitFromItems } from "../../lib/wardrobe";
import { LOOKS } from "../../lib/wearGoods";

/** What the n-th of the company wears: a shop look, with not always everything, so no two are the same. */
export const companyOutfit = (n: number) =>
  outfitFromItems(LOOKS[n % LOOKS.length].pieces.filter((_, i) => i !== 0 || n % 2 === 0).filter((_, i) => i !== 1 || n % 3 === 0)
    .map(([kind, style, value]) => ({ id: "", kind, style, value, price: 0 }) as unknown as ShopItem));
