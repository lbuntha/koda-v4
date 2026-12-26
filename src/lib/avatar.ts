import { kodaAvatarId, type KodaAvatarId } from "./kodaAvatarIds";

/** DiceBear's CC0 Thumbs style, addressed by the opaque seed stored in MongoDB. */
export function diceBearAvatar(seed: string): string {
  return `https://api.dicebear.com/10.x/thumbs/svg?seed=${encodeURIComponent(seed)}`;
}

const ART_AVATAR_PREFIX = "art:";

/** The Image Studio picture in an adult's avatar saved before characters, if it is one. */
export function artAvatarId(seed?: string): string | undefined {
  if (!seed?.startsWith(ART_AVATAR_PREFIX)) return undefined;
  const id = seed.slice(ART_AVATAR_PREFIX.length).trim();
  return id || undefined;
}

const KODA_PICTURE_PREFIX = "koda:";

/** A 3D character as a profile picture, in the same avatarSeed field. The server writes it for a learner. */
export const kodaPicture = (avatar: KodaAvatarId): string => `${KODA_PICTURE_PREFIX}${avatar}`;

/** The character a saved picture shows; one this app does not know yet is the bear. */
export const kodaPictureId = (seed?: string | null): KodaAvatarId | undefined =>
  seed?.startsWith(KODA_PICTURE_PREFIX) ? kodaAvatarId(seed.slice(KODA_PICTURE_PREFIX.length)) : undefined;

/** A non-identifying seed suitable for persisting as a user's avatar choice. */
export function newAvatarSeed(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `a_${crypto.randomUUID().replaceAll("-", "")}`;
  }
  return `a_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;
}
