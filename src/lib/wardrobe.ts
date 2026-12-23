export const WEARABLES = ["hat", "glasses", "top", "pants", "shoes"] as const;
export type Wearable = typeof WEARABLES[number];
export const HAT_STYLES = ["cap", "beanie", "sunhat", "crown", "party", "bow"] as const;
export const GLASSES_STYLES = ["round", "square", "star"] as const;
export const TOP_STYLES = ["jacket", "stripes", "hoodie"] as const;
export const PANTS_STYLES = ["classic", "cargo", "track", "shorts"] as const;
export const SHOE_STYLES = ["sneakers", "boots", "sandals", "hightops"] as const;
export const STYLE_OPTIONS = { hat: HAT_STYLES, glasses: GLASSES_STYLES, top: TOP_STYLES, pants: PANTS_STYLES, shoes: SHOE_STYLES };
export type WearableStyle = typeof STYLE_OPTIONS[keyof typeof STYLE_OPTIONS][number];
export type Outfit = Partial<Record<Wearable, string>> & {
  hatStyle?: typeof HAT_STYLES[number];
  glassesStyle?: typeof GLASSES_STYLES[number];
  topStyle?: typeof TOP_STYLES[number];
  pantsStyle?: typeof PANTS_STYLES[number];
  shoesStyle?: typeof SHOE_STYLES[number];
};

export function outfitStyle(outfit: Outfit, kind: Wearable): WearableStyle {
  return outfit[`${kind}Style`] ?? STYLE_OPTIONS[kind][0];
}

export function wearableStyle(kind: string, style: unknown): WearableStyle | undefined {
  if (isWearable(kind)) return STYLE_OPTIONS[kind].find(s => s === style);
}

export function outfitFromItems(items: (undefined | { kind: string; value: string; style?: WearableStyle })[]): Outfit {
  const outfit: Outfit = {};
  for (const item of items) {
    if (!item || !isWearable(item.kind)) continue;
    outfit[item.kind] = item.value;
    if (item.kind === "shoes") outfit.shoesStyle = SHOE_STYLES.find(s => s === item.style) ?? "sneakers";
    if (item.kind === "hat") outfit.hatStyle = HAT_STYLES.find(s => s === item.style) ?? "cap";
    if (item.kind === "glasses") outfit.glassesStyle = GLASSES_STYLES.find(s => s === item.style);
    if (item.kind === "top") outfit.topStyle = TOP_STYLES.find(s => s === item.style);
    if (item.kind === "pants") outfit.pantsStyle = PANTS_STYLES.find(s => s === item.style) ?? "classic";
  }
  return outfit;
}

export function isWearable(kind: string): kind is Wearable {
  return WEARABLES.some(slot => slot === kind);
}

export const SAMPLE_OUTFIT: Record<Wearable, string> = {
  hat: "#6545db", glasses: "#29204f", top: "#16a69b", pants: "#433389", shoes: "#ff9945",
};

export type WardrobeCoins = Record<Wearable, number>;
export const DEFAULT_WARDROBE_COINS: WardrobeCoins = {
  hat: 100, glasses: 50, top: 80, pants: 40, shoes: 60,
};

export const validCoins = (amount: number) => Number.isInteger(amount) && amount >= 1 && amount <= 5000;

export function wardrobeDefaults(raw?: Partial<WardrobeCoins>): WardrobeCoins {
  const amounts = { ...DEFAULT_WARDROBE_COINS };
  for (const slot of WEARABLES) {
    const amount = raw?.[slot];
    if (amount !== undefined && validCoins(amount)) amounts[slot] = amount;
  }
  return amounts;
}
