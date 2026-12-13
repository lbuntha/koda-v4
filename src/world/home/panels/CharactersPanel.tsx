import { KodaAvatarChoices } from "../../../components/KodaAvatarChoices";
import { chooseKodaAvatar, useKodaAvatar } from "../../../lib/useKodaAvatar";
import type { KodaAvatarId } from "../../../lib/kodaAvatarIds";

/** Choose which Koda lives in the home: the room's Koda changes at once. */
export function CharactersPanel({ onPick }: { onPick?(avatar: KodaAvatarId): void }) {
  const avatar = useKodaAvatar();
  return (
    <KodaAvatarChoices
      value={avatar}
      onChange={(next) => {
        chooseKodaAvatar(next);
        onPick?.(next);
      }}
    />
  );
}
