import { useState } from "react";
import { Pause, Play, Trash2 } from "lucide-react";
import { translate as t } from "../lib/i18n";
import { missingIn, neededCodes, type ContentLanguage } from "../lib/contentLanguages";
import { MOODS, type Mood } from "../lib/music";
import { UIButton, UIDialog, UIFlashMessage, UIInput, UISelect, UITabs } from "../components/ui";
import { LICENCES, MusicStudioAPI, type Licence, type Song, type SongStatus } from "./musicStudioApi";

const failure = (e: unknown) => (e instanceof Error && e.message ? e.message : t("admin.musicStudio.saveFailed"));

/** One song: its name in each language, its mood, where it comes from, and the owner's yes before children hear it. */
export function SongForm({ initial, languages, canPublish, playing, onListen, onClose, onSaved, onRemoved }: {
  initial: Song;
  languages: readonly ContentLanguage[];
  canPublish: boolean;
  playing: boolean;
  onListen(): void;
  onClose(): void;
  onSaved(song: Song, message: string): void;
  onRemoved(id: string): void;
}) {
  const [song, setSong] = useState(initial);
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [asking, setAsking] = useState(false);
  const { status } = initial;
  const set = (patch: Partial<Song>) => setSong((old) => ({ ...old, ...patch }));
  const issues = [
    ...(missingIn(song.name, neededCodes(languages)).length ? ["name"] : []),
    ...(!song.licence || !song.owner.trim() ? ["licence"] : []),
  ];
  const deletable = status === "draft" && !initial.publishedAt && !initial.seeded;

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(failure(e));
      setBusy(false);
    }
  };
  const save = () => run(async () => onSaved(await MusicStudioAPI.save(song), t("admin.musicStudio.saved")));
  const move = (to: SongStatus) => run(async () => {
    if (to === "published") await MusicStudioAPI.save(song);
    onSaved(await MusicStudioAPI.status(song.id, to, rights), t(`admin.musicStudio.moved.${to}`));
  });

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <button type="button" onClick={onClose} className="koda-admin-label font-semibold text-indigo-700 hover:underline dark:text-indigo-300">← {t("admin.musicStudio.title")}</button>
        <h1 className="koda-admin-page-title mt-1">{t("admin.musicStudio.editSong")}</h1>
      </div>
      <div className="space-y-5 rounded-2xl border border-line bg-surface p-5">
        <UIButton variant="secondary" icon={playing ? <Pause /> : <Play />} onClick={onListen}>{t(playing ? "admin.musicStudio.stop" : "admin.musicStudio.listen")}</UIButton>
        <div className="grid gap-4 sm:grid-cols-2">
          {languages.map((l) => (
            <label key={l.code} className="flex flex-col gap-1.5">
              <span className="koda-admin-label font-semibold text-ink">{t("admin.musicStudio.nameIn", { language: l.name })}</span>
              <UIInput lang={l.code} maxLength={80} value={song.name[l.code] ?? ""} onChange={(e) => set({ name: { ...song.name, [l.code]: e.target.value } })} />
            </label>
          ))}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="koda-admin-label font-semibold text-ink">{t("admin.musicStudio.moodLabel")}</span>
          <UITabs items={MOODS.map((m) => ({ id: m, label: t(`admin.musicStudio.mood.${m}`) }))} value={song.mood} onChange={(mood: Mood) => set({ mood })} label={t("admin.musicStudio.moodLabel")} />
          <span className="text-xs text-muted">{t(`admin.musicStudio.moodHint.${song.mood}`)}</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="koda-admin-label font-semibold text-ink">{t("admin.musicStudio.licenceLabel")}</span>
            <UISelect value={song.licence ?? ""} disabled={initial.seeded} onChange={(e) => { set({ licence: e.target.value as Licence }); setRights(false); }}>
              <option value="" disabled>{t("admin.musicStudio.choose")}</option>
              {LICENCES.filter((l) => l !== "koda" || initial.seeded).map((l) => <option key={l} value={l}>{t(`admin.musicStudio.licence.${l}`)}</option>)}
            </UISelect>
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="koda-admin-label font-semibold text-ink">{t("admin.musicStudio.owner")}</span>
            <UIInput maxLength={160} value={song.owner} disabled={initial.seeded} placeholder={t("admin.musicStudio.ownerExample")} onChange={(e) => { set({ owner: e.target.value }); setRights(false); }} />
          </label>
        </div>
        {canPublish && status !== "published" && (
          <label className="flex items-start gap-3 rounded-xl border border-line bg-surface-muted p-4 text-sm text-ink">
            <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-violet-600" />
            {t("admin.musicStudio.rights")}
          </label>
        )}
      </div>

      {issues.length > 0 && <p role="status" className="text-sm font-semibold text-rose-700 dark:text-rose-300">{issues.map((i) => t(`admin.musicStudio.problem.${i}`)).join(" ")}</p>}
      {error && <UIFlashMessage type="error" message={error} onClose={() => setError("")} />}

      <div className="flex flex-wrap items-center justify-end gap-3">
        {deletable && <UIButton variant="ghost" icon={<Trash2 />} className="mr-auto" disabled={busy} onClick={() => setAsking(true)}>{t("admin.musicStudio.remove")}</UIButton>}
        {canPublish && status === "published" && <UIButton variant="ghost" disabled={busy} onClick={() => void move("off")}>{t("admin.musicStudio.turnOff")}</UIButton>}
        <UIButton variant="secondary" isLoading={busy} disabled={status === "published" && issues.length > 0} onClick={() => void save()}>{t("admin.musicStudio.save")}</UIButton>
        {canPublish && status !== "published" && <UIButton disabled={busy || !rights || issues.length > 0} onClick={() => void move("published")}>{t("admin.musicStudio.publish")}</UIButton>}
      </div>
      <UIDialog isOpen={asking} onClose={() => setAsking(false)} title={t("admin.musicStudio.remove")} description={t("admin.musicStudio.removeAsk")} confirmText={t("admin.musicStudio.remove")} variant="danger"
        onConfirm={() => { setAsking(false); void run(async () => { await MusicStudioAPI.remove(initial.id); onRemoved(initial.id); }); }} />
    </div>
  );
}
