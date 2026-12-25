import { useEffect, useState } from "react";
import { UIArtIcon, UISettingGroup, UISettingRow, UIToggle } from "../../components/ui";
import { ChildSettingsAPI } from "../childSettings";
import { useT } from "../i18n";
import { musicChoiceText, parseMusicChoice, saveMusicChoice, useStoredText } from "./choice";
import { refreshTracks, useTracks } from "./tracks";

/** A learner's own music switch and loudness. Not there while Koda has no songs, or a parent turned music off. */
export function MusicSettings({ learner, soundEnabled }: { learner: string; soundEnabled: boolean }) {
  const { t } = useT();
  const tracks = useTracks();
  const mine = parseMusicChoice(useStoredText(() => musicChoiceText(learner)));
  const [dragged, setDragged] = useState<number | null>(null);
  useEffect(() => void refreshTracks(), []);
  if (!tracks.length || !ChildSettingsAPI.for(learner).musicEnabled) return null;
  const on = mine.on && soundEnabled;
  const keep = () => {
    if (dragged !== null) saveMusicChoice(learner, { volume: dragged });
    setDragged(null);
  };
  return (
    <UISettingGroup label={t("music.title")}>
      <UISettingRow icon={<UIArtIcon id="kit-sound" className={`h-6 w-6 ${on ? "" : "opacity-40 grayscale"}`} />} title={t("music.title")}
        note={t(soundEnabled ? "music.note" : "music.needsSound")}
        control={<UIToggle checked={on} disabled={!soundEnabled} onChange={() => saveMusicChoice(learner, { on: !mine.on })} label={t("music.title")} tone="emerald" />} />
      {on && (
        <label className="flex items-center justify-between gap-4 px-4 py-3.5 text-sm font-bold text-ink">
          {t("music.loudness")}
          <input type="range" min="0.1" max="1" step="0.05" value={dragged ?? mine.volume} onChange={(e) => setDragged(Number(e.target.value))}
            onPointerUp={keep} onKeyUp={keep} onBlur={keep} className="h-11 w-44 accent-violet-600" />
        </label>
      )}
    </UISettingGroup>
  );
}
