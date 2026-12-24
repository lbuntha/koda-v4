import { useId } from "react";
import { Check, PawPrint } from "lucide-react";

import { avatarGroups, avatarName, avatarStory, perAvatar } from "../lib/avatars";
import { countryName, guessCountry } from "../lib/countries";
import { useT } from "../lib/i18n";
import { KODA_AVATAR_IDS, type KodaAvatarId } from "../lib/kodaAvatarIds";
import { useSession } from "../lib/sync";
import { CountryFlag } from "./CountryFlag";
import { KodaFace } from "./KodaFace";

/** The soft colour behind each avatar's picture. */
export const KODA_AVATAR_TINTS = perAvatar((avatar) => avatar.tint);

/**
 * Pick an avatar: the child's own country first, then the Koda friends (animals
 * and robots), then the other countries. The one picked tells its short story.
 */
export function KodaAvatarChoices({ value, onChange, choices = KODA_AVATAR_IDS, childName, label }: {
  choices?: readonly KodaAvatarId[];
  value: KodaAvatarId;
  onChange: (avatar: KodaAvatarId) => void;
  /** The child's own name, shown on the avatar they chose. Only on this screen: it is never sent to other children. */
  childName?: string | null;
  /** What this choice is called for a screen reader. */
  label?: string;
}) {
  const name = useId();
  const { t, language } = useT();
  const country = useSession()?.country ?? guessCountry();

  return (
    <fieldset className="min-w-0 space-y-4 text-left">
      <legend className="sr-only">{label ?? t("app.kodaAvatar.collection")}</legend>
      {avatarGroups(choices, country).map((group) => (
        <div key={group.country ?? "friends"}>
          <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-ink">
            {group.country ? <CountryFlag country={group.country} /> : <PawPrint className="size-4 shrink-0 text-violet-600 dark:text-violet-300" aria-hidden />}
            {group.country ? countryName(group.country, language) : t("app.kodaAvatar.friends")}
          </h4>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {group.avatars.map((avatar) => (
              <label key={avatar} className="relative min-w-0 cursor-pointer">
                <input
                  type="radio"
                  name={name}
                  checked={value === avatar}
                  onChange={() => onChange(avatar)}
                  className="peer sr-only"
                />
                <span className="flex h-full flex-col items-center gap-1 rounded-2xl border-2 border-line bg-surface p-1.5 text-center transition-colors hover:border-violet-300 peer-checked:border-violet-500 peer-focus-visible:ring-2 peer-focus-visible:ring-violet-500 peer-focus-visible:ring-offset-2">
                  <span className={`grid w-full place-items-center rounded-xl ${KODA_AVATAR_TINTS[avatar]}`}>
                    <KodaFace avatar={avatar} size={80} className="h-auto w-full max-w-20" />
                  </span>
                  <span className="koda-admin-chip break-words text-ink">{(value === avatar && childName?.trim()) || avatarName(avatar, language)}</span>
                </span>
                {value === avatar && (
                  <span aria-hidden="true" className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-violet-600 text-white">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                )}
              </label>
            ))}
          </div>
          {group.avatars.includes(value) && (
            <p className="mt-2 rounded-xl bg-violet-50 px-3 py-2 text-sm text-ink dark:bg-violet-500/15" aria-live="polite">{avatarStory(value, language)}</p>
          )}
        </div>
      ))}
    </fieldset>
  );
}
