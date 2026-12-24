import { availableCharacters, useShopTick } from "../../lib/shop";
import { currentLearnerId } from "../../lib/learnerProgress";
import { KodaAvatarChoices } from "../../components/KodaAvatarChoices";
import { chooseKodaAvatar, useKodaAvatar } from "../../lib/useKodaAvatar";
import type { KodaAvatarId } from "../../lib/kodaAvatarIds";
import { useSession } from "../../lib/sync";

/** Choose which Koda lives in the home: the room's Koda changes at once. */
export function CharactersPanel({ onPick }: { onPick?(avatar: KodaAvatarId): void }) {
  useShopTick();
  const avatar = useKodaAvatar();
  const session = useSession();
  return (
    <KodaAvatarChoices
      choices={availableCharacters(currentLearnerId())}
      value={avatar}
      childName={session?.learnerName}
      onChange={(next) => {
        chooseKodaAvatar(next);
        onPick?.(next);
      }}
    />
  );
}
