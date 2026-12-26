/**
 * The signed-in person's profile picture.
 *
 * A learner's picture is their 3D character, wherever they are shown: choosing one
 * (Koda's Home, Dress up, here) changes both. An adult picks any character as a picture.
 */
import { kodaPicture, kodaPictureId } from "./avatar";
import { KODA_AVATAR_IDS, type KodaAvatarId } from "./kodaAvatarIds";
import { availableCharacters } from "./shop";
import { SessionAPI, useSession, type Session } from "./sync";
import { chooseKodaAvatar, useKodaAvatar } from "./useKodaAvatar";

export const accountAvatarSeed = (account: Session): string =>
  account.avatarSeed ?? account.learnerId ?? account.userId ?? account.deviceId;

/** The signed-in person's picture; a new character shows at once, before it syncs. */
export function useMyPicture(): string | undefined {
  const session = useSession();
  const character = useKodaAvatar();
  if (!session) return undefined;
  return session.learnerId ? kodaPicture(character) : accountAvatarSeed(session);
}

/** The characters this person may pick: a learner has the ones that are theirs. */
export const myPictureChoices = (session: Session | null | undefined): readonly KodaAvatarId[] =>
  session?.learnerId ? availableCharacters(session.learnerId) : KODA_AVATAR_IDS;

export async function saveMyPicture(seed: string): Promise<void> {
  const learner = SessionAPI.current()?.learnerId;
  if (!learner) {
    await SessionAPI.updateAvatar(seed);
    return;
  }
  const character = kodaPictureId(seed);
  if (character) chooseKodaAvatar(character, learner);
}
