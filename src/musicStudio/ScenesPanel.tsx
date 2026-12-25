import { useMemo, useState, useSyncExternalStore } from "react";
import { translate as t } from "../lib/i18n";
import { MOODS, parseScenes, SCENES, SCENES_SETTING, type SceneMood, type SceneMoods } from "../lib/music";
import { System } from "../lib/sync";
import { UIButton, UISelect } from "../components/ui";
import type { Song } from "./musicStudioApi";

/** Which mood each place plays. A place with a mood that has no published song says so: it stays silent. */
export function ScenesPanel({ songs, canEdit, saving, onSave }: { songs: readonly Song[]; canEdit: boolean; saving: boolean; onSave(moods: SceneMoods): void }) {
  const system = useSyncExternalStore(System.subscribe, System.snapshot, System.snapshot);
  const saved = useMemo(() => parseScenes(system[SCENES_SETTING]), [system]);
  const [changed, setChanged] = useState<Partial<SceneMoods>>({});
  const moods: SceneMoods = { ...saved, ...changed };
  const dirty = SCENES.some((s) => moods[s] !== saved[s]);
  const live = (mood: SceneMood) => songs.filter((s) => s.status === "published" && s.mood === mood).length;

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-surface p-5" aria-labelledby="music-places">
      <div>
        <h2 id="music-places" className="text-lg font-bold text-ink">{t("admin.musicStudio.places")}</h2>
        <p className="text-sm text-muted">{t("admin.musicStudio.placesHint")}</p>
      </div>
      <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {SCENES.map((scene) => (
          <label key={scene} className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-ink">{t(`admin.musicStudio.scene.${scene}`)}</span>
            <UISelect value={moods[scene]} disabled={!canEdit || saving} onChange={(e) => setChanged({ ...changed, [scene]: e.target.value as SceneMood })}>
              {MOODS.map((m) => <option key={m} value={m}>{`${t(`admin.musicStudio.mood.${m}`)} · ${t("admin.musicStudio.songs", { count: live(m) })}`}</option>)}
              <option value="off">{t(scene === "shop" ? "admin.musicStudio.shopTune" : "admin.musicStudio.noMusic")}</option>
            </UISelect>
            {scene === "practice" && <span className="text-xs text-muted">{t("admin.musicStudio.practiceHint")}</span>}
          </label>
        ))}
      </div>
      {canEdit && <div className="flex justify-end"><UIButton disabled={!dirty} isLoading={saving} onClick={() => onSave(moods)}>{t("admin.musicStudio.savePlaces")}</UIButton></div>}
    </section>
  );
}
