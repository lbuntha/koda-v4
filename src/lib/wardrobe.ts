export const WEARABLES = ["hat", "glasses", "top", "pants", "shoes"] as const;
export type Wearable = typeof WEARABLES[number];
export type Outfit = Partial<Record<Wearable, string>>;

export function isWearable(kind: string): kind is Wearable {
  return WEARABLES.some(slot => slot === kind);
}

export const SAMPLE_OUTFIT: Required<Outfit> = {
  hat: "#6545db", glasses: "#29204f", top: "#16a69b", pants: "#433389", shoes: "#ff9945",
};
