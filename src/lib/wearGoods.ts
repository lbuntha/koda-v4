import { translate } from "./i18n";
import type { ShopItem } from "./shop";
import type { Wearable, WearableStyle } from "./wardrobe";

/**
 * The clothes that ship with the shop, in looks that go together. Coins only,
 * priced round the wardrobe's usual prices. The same rows as the server's
 * `WEAR_GOODS` (services/shop.py; wearGoods.test.ts keeps them equal). The owner
 * changes a price, a name or hides one in Shop Studio like any other item.
 */
export const LOOKS: readonly { id: string; en: string; km: string; pieces: readonly (readonly [Wearable, WearableStyle, string, number])[] }[] = [
  { id: "royal", en: "Royal", km: "រាជ", pieces: [
    ["hat", "crown", "#7c3aed", 180],
    ["glasses", "round", "#6d28d9", 60],
    ["top", "jacket", "#5b21b6", 110],
    ["pants", "classic", "#4c1d95", 60],
    ["shoes", "boots", "#6d28d9", 90],
    ["hair", "ponytail", "#2b1a16", 120],
    ["bag", "satchel", "#6d28d9", 90],
  ] },
  { id: "party", en: "Party", km: "ជប់លៀង", pieces: [
    ["hat", "party", "#db2777", 120],
    ["glasses", "star", "#be185d", 90],
    ["top", "stripes", "#ec4899", 90],
    ["pants", "shorts", "#0891b2", 50],
    ["shoes", "sneakers", "#db2777", 70],
    ["hair", "pigtails", "#db2777", 130],
    ["bag", "backpack", "#ec4899", 100],
  ] },
  { id: "sport", en: "Sport", km: "កីឡា", pieces: [
    ["hat", "cap", "#dc2626", 100],
    ["glasses", "square", "#1e293b", 60],
    ["top", "stripes", "#2563eb", 90],
    ["pants", "track", "#1d4ed8", 60],
    ["shoes", "hightops", "#dc2626", 100],
    ["hair", "spikes", "#1f1714", 110],
    ["bag", "backpack", "#1d4ed8", 100],
  ] },
  { id: "cozy", en: "Cozy", km: "កក់ក្ដៅ", pieces: [
    ["hat", "beanie", "#0f766e", 110],
    ["glasses", "round", "#334155", 50],
    ["top", "hoodie", "#0d9488", 120],
    ["pants", "cargo", "#475569", 70],
    ["shoes", "boots", "#115e59", 90],
    ["hair", "bob", "#6b3e26", 110],
    ["bag", "satchel", "#0f766e", 90],
  ] },
  { id: "beach", en: "Beach", km: "ឆ្នេរ", pieces: [
    ["hat", "sunhat", "#0284c7", 110],
    ["glasses", "star", "#0369a1", 90],
    ["top", "stripes", "#0ea5e9", 90],
    ["pants", "shorts", "#e11d48", 50],
    ["shoes", "sandals", "#0369a1", 60],
    ["hair", "curls", "#8a4b2a", 130],
    ["bag", "backpack", "#0284c7", 100],
  ] },
  { id: "garden", en: "Garden", km: "សួនច្បារ", pieces: [
    ["hat", "bow", "#e11d48", 90],
    ["glasses", "square", "#059669", 60],
    ["top", "hoodie", "#f472b6", 120],
    ["pants", "shorts", "#059669", 50],
    ["shoes", "hightops", "#059669", 100],
    ["hair", "pigtails", "#1f1714", 120],
    ["bag", "satchel", "#059669", 90],
  ] },
];

export const WEAR_ITEMS: ShopItem[] = LOOKS.flatMap((look) =>
  look.pieces.map(([kind, style, value, price]) => ({
    id: `look-${look.id}-${kind}`,
    kind,
    style,
    value,
    price,
    names: {
      en: `${look.en} · ${translate(`shop.wardrobe.styles.${style}`, undefined, "en")}`,
      km: `${look.km} · ${translate(`shop.wardrobe.styles.${style}`, undefined, "km")}`,
    },
  })),
);
