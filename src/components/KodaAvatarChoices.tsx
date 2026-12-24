import { useId } from "react";
import { Check } from "lucide-react";

import { useT } from "../lib/i18n";
import { KODA_AVATAR_IDS, type KodaAvatarId } from "../lib/kodaAvatarIds";
import { KodaFace } from "./KodaFace";

export const KODA_AVATAR_TINTS: Record<KodaAvatarId, string> = {
  bear: "bg-violet-100 dark:bg-violet-500/20",
  bunny: "bg-pink-100 dark:bg-pink-500/20",
  fox: "bg-orange-100 dark:bg-orange-500/20",
  penguin: "bg-sky-100 dark:bg-sky-500/20",
  lime: "bg-lime-100 dark:bg-lime-500/20",
  srey: "bg-rose-100 dark:bg-rose-500/20",
  dara: "bg-cyan-100 dark:bg-cyan-500/20",
  maya: "bg-fuchsia-100 dark:bg-fuchsia-500/20",
  julliana: "bg-teal-100 dark:bg-teal-500/20",
  jutta: "bg-purple-100 dark:bg-purple-500/20",
  ethan: "bg-blue-100 dark:bg-blue-500/20",
  violet: "bg-indigo-100 dark:bg-indigo-500/20",
  piko: "bg-amber-100 dark:bg-amber-500/20",
  owl: "bg-teal-100 dark:bg-teal-500/20",
};

export function KodaAvatarChoices({ value, onChange, choices = KODA_AVATAR_IDS, childName }: {
  choices?: readonly KodaAvatarId[];
  value: KodaAvatarId;
  onChange: (avatar: KodaAvatarId) => void;
  /** The child's own name, shown on the avatar they chose. Only on this screen: it is never sent to other children. */
  childName?: string | null;
}) {
  const name = useId();
  const { t } = useT();

  return (
    <fieldset className="grid min-w-0 grid-cols-3 gap-2 sm:grid-cols-6">
      <legend className="sr-only">{t("app.kodaAvatar.collection")}</legend>
      {choices.map((avatar) => (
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
              <KodaFace avatar={avatar} size={56} />
            </span>
            <span className="koda-admin-chip break-words text-ink">{(value === avatar && childName?.trim()) || t(`childSettings.assistantAvatar.${avatar}`)}</span>
          </span>
          {value === avatar && (
            <span aria-hidden="true" className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-violet-600 text-white">
              <Check className="size-3" strokeWidth={3} />
            </span>
          )}
        </label>
      ))}
      {(value === "julliana" || value === "jutta") && choices.includes(value) && (
        <p className="col-span-full text-center text-sm text-ink" aria-live="polite">
          {t(value === "jutta" ? "childSettings.juttaBio" : "childSettings.jullianaBio")}
        </p>
      )}
    </fieldset>
  );
}
