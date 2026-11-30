/**
 * What the market sells. Every item has its own drawing in `../assets`
 * (`market-day-<id>`), and its name in the skill's catalogs (`item.<id>`).
 *
 * Prices are not tied to items: a mango can cost 500 ៛ or $3, because the
 * lesson decides the numbers. Tying them would make the item a clue to the
 * answer.
 */

export const ITEMS = [
  "mango",
  "bananas",
  "fish",
  "coconut",
  "cake",
  "rice",
  "eggs",
  "water",
  "noodles",
  "pencil",
  "notebook",
  "ball",
] as const;

export type ItemId = (typeof ITEMS)[number];

export const itemArt = (id: ItemId): string => `market-day-${id}`;
