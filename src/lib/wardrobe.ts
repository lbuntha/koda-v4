export const WEARABLES = ["hat", "hair", "glasses", "top", "bag", "pants", "shoes", "pet"] as const;
export type Wearable = typeof WEARABLES[number];
export const HAT_STYLES = ["cap", "beanie", "sunhat", "crown", "party", "bow", "bunny", "teddy", "kitty", "panda", "berry", "unicorn", "frog", "dino", "bee", "penguin"] as const;
/** Worn by every avatar: a child's own hair is swapped for it, an animal wears it on top. */
export const HAIR_STYLES = ["bob", "pigtails", "ponytail", "curls", "spikes"] as const;
export const GLASSES_STYLES = ["round", "square", "star", "heart", "flower", "cloud", "bunnyphones", "kittyphones"] as const;
export const TOP_STYLES = ["jacket", "stripes", "hoodie", "bunny", "teddy", "kitty", "panda", "berry", "unicorn", "frog", "dino"] as const;
export const BAG_STYLES = ["backpack", "satchel", "bunny", "teddy", "kitty", "panda", "berry", "unicorn", "frog", "dino", "angel", "butterfly", "fairy", "dragon", "balloons"] as const;
export const PANTS_STYLES = ["classic", "cargo", "track", "shorts"] as const;
export const SHOE_STYLES = ["sneakers", "boots", "sandals", "hightops", "bunny", "teddy", "kitty", "panda", "berry", "unicorn"] as const;
export const PET_STYLES = ["puppy", "kitty", "bunny", "chick", "panda"] as const;
export const STYLE_OPTIONS = { pet: PET_STYLES, hat: HAT_STYLES, hair: HAIR_STYLES, glasses: GLASSES_STYLES, top: TOP_STYLES, bag: BAG_STYLES, pants: PANTS_STYLES, shoes: SHOE_STYLES };
export type WearableStyle = typeof STYLE_OPTIONS[keyof typeof STYLE_OPTIONS][number];
export type Outfit = Partial<Record<Wearable, string>> & {
  petStyle?: typeof PET_STYLES[number];
  hatStyle?: typeof HAT_STYLES[number];
  hairStyle?: typeof HAIR_STYLES[number];
  glassesStyle?: typeof GLASSES_STYLES[number];
  topStyle?: typeof TOP_STYLES[number];
  bagStyle?: typeof BAG_STYLES[number];
  pantsStyle?: typeof PANTS_STYLES[number];
  shoesStyle?: typeof SHOE_STYLES[number];
};

export function outfitStyle(outfit: Outfit, kind: Wearable): WearableStyle {
  return outfit[`${kind}Style`] ?? STYLE_OPTIONS[kind][0];
}

export function wearableStyle(kind: string, style: unknown): WearableStyle | undefined {
  if (isWearable(kind)) return STYLE_OPTIONS[kind].find(s => s === style);
}

export function outfitFromItems(items: readonly (undefined | { kind: string; value: string; style?: WearableStyle })[]): Outfit {
  const outfit: Outfit = {};
  for (const item of items) {
    if (!item || !isWearable(item.kind)) continue;
    outfit[item.kind] = item.value;
    if (item.kind === "pet") outfit.petStyle = PET_STYLES.find(s => s === item.style) ?? "puppy";
    if (item.kind === "shoes") outfit.shoesStyle = SHOE_STYLES.find(s => s === item.style) ?? "sneakers";
    if (item.kind === "hat") outfit.hatStyle = HAT_STYLES.find(s => s === item.style) ?? "cap";
    if (item.kind === "hair") outfit.hairStyle = HAIR_STYLES.find(s => s === item.style) ?? "bob";
    if (item.kind === "bag") outfit.bagStyle = BAG_STYLES.find(s => s === item.style) ?? "backpack";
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
  pet: "#e79b5f", hat: "#6545db", hair: "#3b2417", glasses: "#29204f", top: "#16a69b", bag: "#2563eb", pants: "#433389", shoes: "#ff9945",
};

export type WardrobeCoins = Record<Wearable, number>;
export const DEFAULT_WARDROBE_COINS: WardrobeCoins = {
  pet: 300, hat: 100, hair: 120, glasses: 50, top: 80, bag: 100, pants: 40, shoes: 60,
};

/** Slots an outfit may leave empty. */
export const isExtra = (kind: string) => kind === "hat" || kind === "hair" || kind === "glasses" || kind === "bag" || kind === "pet";

export const validCoins = (amount: number) => Number.isInteger(amount) && amount >= 1 && amount <= 5000;

export function wardrobeDefaults(raw?: Partial<WardrobeCoins>): WardrobeCoins {
  const amounts = { ...DEFAULT_WARDROBE_COINS };
  for (const slot of WEARABLES) {
    const amount = raw?.[slot];
    if (amount !== undefined && validCoins(amount)) amounts[slot] = amount;
  }
  return amounts;
}
