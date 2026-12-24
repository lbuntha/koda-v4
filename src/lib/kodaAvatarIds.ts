import { AVATARS, avatarOf, type KodaAvatarId } from "./avatars";

export type { KodaAvatarId };

/** Every avatar's id, in the order of `avatars.ts` (add one there). */
export const KODA_AVATAR_IDS: readonly KodaAvatarId[] = AVATARS.map((a) => a.id);

export const PIKO_AVATARS: readonly KodaAvatarId[] = KODA_AVATAR_IDS.filter(usesPikoRig);

export function usesPikoRig(avatar: KodaAvatarId): boolean {
  return avatarOf(avatar).robot === true;
}

export function kodaAvatarId(value: unknown): KodaAvatarId {
  return KODA_AVATAR_IDS.find((id) => id === value) ?? "bear";
}

/** A steady character for a friend whose phone did not say which one they chose. */
export const looksLike = (id: string): KodaAvatarId => KODA_AVATAR_IDS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % KODA_AVATAR_IDS.length];
