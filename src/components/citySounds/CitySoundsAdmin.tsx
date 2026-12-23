import { SOUND_DEFAULT, type SoundChoice } from "../../skills/kit/world3d/sound/objectSounds";
import { SOUND_STYLES } from "../../skills/kit/world3d/sound/worldSounds";
import { adminSoundsText, CITY_SOUNDS, LOUDNESSES, parseAdminSounds, type CitySoundId } from "../../lib/citySounds";
import { useT } from "../../lib/i18n";
import { UIToggle } from "../ui";
import { Choices, hear, PlayButton, useQuietOnLeave } from "./SoundParts";

/** SC13-08c · Admin → Koda World: the starting sound for everyone. Saved as each choice is made. */
export function CitySoundsAdmin({ title, description, value, busy, onSave }: {
  title: string;
  description: string;
  value: string;
  busy: boolean;
  onSave(value: string): void;
}) {
  const { t } = useT();
  useQuietOnLeave();
  const choices = parseAdminSounds(value);
  const change = (id: CitySoundId, next: SoundChoice) => {
    onSave(adminSoundsText({ ...choices, [id]: next }));
    if (next.on) hear(id, next);
  };
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface-muted p-4" data-testid="city-sounds-admin">
      <div>
        <h4 className="font-mono text-sm font-bold text-ink">{title}</h4>
        <p className="mt-0.5 text-xs text-muted">{description}</p>
      </div>
      {CITY_SOUNDS.map((id) => {
        const choice = choices[id] ?? SOUND_DEFAULT;
        const name = t(`settings.citySounds.names.${id}`);
        return (
          <div key={id} className="space-y-2 rounded-xl border border-line bg-surface p-3">
            <div className="flex items-center gap-3">
              <PlayButton id={id} choice={choice} />
              <h5 className="min-w-0 flex-1 text-sm font-bold leading-snug text-ink">{name}</h5>
              <UIToggle checked={choice.on} disabled={busy} onChange={() => change(id, { ...choice, on: !choice.on })} label={name} tone="emerald" />
            </div>
            {choice.on && (
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                <Choices label={t("settings.citySounds.style", { name })} disabled={busy} value={choice.style} options={SOUND_STYLES.map((s) => ({ id: s, label: s }))}
                  onPick={(style) => change(id, { ...choice, style })} />
                <Choices label={`${name}: ${t("settings.citySounds.loudness")}`} disabled={busy} value={choice.loudness}
                  options={LOUDNESSES.map((l) => ({ id: l, label: t(`settings.citySounds.${l}`) }))} onPick={(loudness) => change(id, { ...choice, loudness })} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
