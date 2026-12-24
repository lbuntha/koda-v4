export const KODA_AVATAR_IDS = ["bear", "bunny", "fox", "penguin", "owl", "piko", "lime", "violet", "srey", "dara", "maya", "ethan", "julliana", "jutta"] as const;
export type KodaAvatarId = (typeof KODA_AVATAR_IDS)[number];

export const PIKO_AVATARS = ["piko", "lime", "violet"] as const satisfies readonly KodaAvatarId[];

export function usesPikoRig(avatar: KodaAvatarId) {
  return PIKO_AVATARS.some(id => id === avatar);
}

export function kodaAvatarId(value: unknown): KodaAvatarId {
  return KODA_AVATAR_IDS.find((id) => id === value) ?? "bear";
}
