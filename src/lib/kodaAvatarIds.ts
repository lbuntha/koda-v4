export const KODA_AVATAR_IDS = ["bear", "bunny", "fox", "penguin", "owl", "piko"] as const;
export type KodaAvatarId = (typeof KODA_AVATAR_IDS)[number];

export function kodaAvatarId(value: unknown): KodaAvatarId {
  return KODA_AVATAR_IDS.find((id) => id === value) ?? "bear";
}
