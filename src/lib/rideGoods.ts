import type { ShopItem } from "./shop";

/**
 * What a child can ride in Koda City: (id, colour, price, names). Coins only,
 * about a week of learning. The same rows as the server's `RIDE_GOODS`
 * (services/shop.py; rideGoods.test.ts keeps them equal). The owner changes a
 * price or a name, or hides one, in Shop Studio like any other item.
 */
export const RIDES = [
  ["scooter-violet", "#7c3aed", 500, "Violet scooter", "ស្គូទ័រពណ៌ស្វាយ"],
  ["scooter-sky", "#0284c7", 500, "Blue scooter", "ស្គូទ័រពណ៌ខៀវ"],
  ["scooter-rose", "#e11d48", 500, "Red scooter", "ស្គូទ័រពណ៌ក្រហម"],
  ["scooter-emerald", "#059669", 500, "Green scooter", "ស្គូទ័រពណ៌បៃតង"],
] as const;

export const RIDE_ITEMS: ShopItem[] = RIDES.map(([id, value, price, en, km]) => ({ id, kind: "ride", value, price, names: { en, km } }));
