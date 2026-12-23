import { SOUND_STYLES } from "../../skills/kit/world3d/sound/worldSounds";
import { useT } from "../../lib/i18n";
import { LOUDNESSES, useCitySounds } from "../../lib/citySounds";
import { UIArtIcon, UISettingGroup, UISettingRow, UIToggle } from "../ui";
import { Choices, hear, PlayButton, useQuietOnLeave } from "./SoundParts";

/** SC13-08c · A user's own City sounds: on or off, how loud, and the style of each. Starts as Admin set it. */
export function CitySoundsSettings({ learner, soundEnabled }: { learner: string; soundEnabled: boolean }) {
  const { t } = useT();
  const { mine, sounds, save } = useCitySounds(learner);
  useQuietOnLeave();
  if (!sounds.length) return null; // Admin turned them all off
  const on = mine.on && soundEnabled;
  const loudness = sounds[0].choice.loudness;
  return (
    <UISettingGroup label={t("settings.citySounds.group")}>
      <UISettingRow icon={<UIArtIcon id="kit-sound" className={`h-6 w-6 ${on ? "" : "opacity-40 grayscale"}`} />}
        title={t("settings.citySounds.all")} note={t(soundEnabled ? "settings.citySounds.note" : "settings.citySounds.needsSound")}
        control={<UIToggle checked={on} disabled={!soundEnabled} onChange={() => save({ on: !mine.on })} label={t("settings.citySounds.all")} tone="emerald" />} />
      {on && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5">
          <h4 className="text-sm font-bold text-ink">{t("settings.citySounds.loudness")}</h4>
          <Choices label={t("settings.citySounds.loudness")} value={loudness} options={LOUDNESSES.map((id) => ({ id, label: t(`settings.citySounds.${id}`) }))}
            onPick={(next) => { save({ loudness: next }); hear(sounds[0].id, { ...sounds[0].choice, loudness: next }); }} />
        </div>
      )}
      {on && sounds.map(({ id, choice }) => {
        const name = t(`settings.citySounds.names.${id}`);
        return (
          <div key={id} className="flex items-center gap-3 px-4 py-3">
            <PlayButton id={id} choice={choice} />
            <h4 className="min-w-0 flex-1 text-sm font-bold leading-snug text-ink">{name}</h4>
            <Choices label={t("settings.citySounds.style", { name })} value={choice.style} options={SOUND_STYLES.map((s) => ({ id: s, label: s }))}
              onPick={(style) => { save({ styles: { ...mine.styles, [id]: style } }); hear(id, { ...choice, style }); }} />
          </div>
        );
      })}
    </UISettingGroup>
  );
}
