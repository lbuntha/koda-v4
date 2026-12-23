import { useEffect } from "react";
import { Play } from "lucide-react";
import { useT } from "../../lib/i18n";
import type { CitySoundId } from "../../lib/citySounds";
import { themeSystem } from "../../lib/themeSystem";
import { objectSounds, type SoundChoice } from "../../skills/kit/world3d/sound/objectSounds";

/** Hear one sound with a choice, now. */
export const hear = (id: CitySoundId, choice: SoundChoice) => objectSounds.sample(id, choice);

/** A sample never plays on after the page is left. */
export const useQuietOnLeave = () => useEffect(() => () => objectSounds.stop(), []);

export function PlayButton({ id, choice }: { id: CitySoundId; choice: SoundChoice }) {
  const { t } = useT();
  return (
    <button type="button" onClick={() => hear(id, choice)} aria-label={t("settings.citySounds.listen", { name: t(`settings.citySounds.names.${id}`) })}
      className="grid size-11 shrink-0 place-items-center rounded-full bg-indigo-600 text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
      <Play className="size-4 fill-current" aria-hidden />
    </button>
  );
}

/** A few choices side by side, one chosen. */
export function Choices<T extends string>({ label, options, value, disabled, onPick }: {
  label: string;
  options: readonly { id: T; label: string }[];
  value: T;
  disabled?: boolean;
  onPick(id: T): void;
}) {
  return (
    <div role="group" aria-label={label} className="flex shrink-0 gap-1.5">
      {options.map((o) => (
        <button key={o.id} type="button" disabled={disabled} aria-pressed={o.id === value} onClick={() => onPick(o.id)}
          className={themeSystem.button(o.id === value ? "primary" : "secondary", "sm")}>{o.label}</button>
      ))}
    </div>
  );
}
