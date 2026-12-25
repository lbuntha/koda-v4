import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, Upload } from "lucide-react";
import { translate as t } from "../lib/i18n";
import { textFor, useContentLanguages } from "../lib/contentLanguages";
import { refreshTracks, type SceneMoods } from "../lib/music";
import { ApiError, usePermissions } from "../lib/sync";
import { UIBadge, UIButton, UIFlashMessage, UISpinner, UITabs } from "../components/ui";
import { NoAccess } from "../components/account/NoAccess";
import { MAX_UPLOAD, MusicStudioAPI, type Song, type SongStatus } from "./musicStudioApi";
import { ScenesPanel } from "./ScenesPanel";
import { SongForm } from "./SongForm";
import { useSongPreview } from "./useSongPreview";

const FILTERS = ["all", "published", "draft", "off"] as const;
const STATUS_TONE = { published: "success", draft: "neutral", off: "danger" } as const;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, "0")}`;

/**
 * SC14 · Music Studio: the songs children hear softly while they learn, and
 * which mood each place plays. Creators upload drafts; the owner listens, says
 * Koda may use the song, and publishes. Built like City Studio.
 */
export function MusicStudioPage() {
  const { can } = usePermissions();
  const allowed = can("content:write");
  const languages = useContentLanguages();
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [canPublish, setCanPublish] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"upload" | "places" | null>(null);
  const [filter, setFilter] = useState<"all" | SongStatus>("all");
  const [editing, setEditing] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const preview = useSongPreview(() => setError(t("admin.musicStudio.cannotPlay")));
  const first = languages[0]?.code ?? "en";

  useEffect(() => {
    if (!allowed) return;
    let live = true;
    MusicStudioAPI.list()
      .then((r) => { if (live) { setSongs(r.tracks); setCanPublish(r.canPublish); } })
      .catch(() => { if (live) setError(t("admin.musicStudio.loadFailed")); });
    return () => { live = false; };
  }, [allowed]);
  const shown = useMemo(() => (songs ?? []).filter((s) => filter === "all" || s.status === filter), [songs, filter]);

  if (!allowed) return <NoAccess title={t("admin.musicStudio.title")} permission="content:write" what={t("admin.cityStudio.who")} />;

  const keep = (row: Song) => setSongs((old) => (old?.some((s) => s.id === row.id) ? old.map((s) => (s.id === row.id ? row : s)) : [...(old ?? []), row]));
  const upload = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    if (file.size > MAX_UPLOAD) return setError(t("admin.musicStudio.tooBig"));
    setBusy("upload");
    try {
      const made = await MusicStudioAPI.upload(file, "calm");
      keep(made);
      setEditing(made.id);
      setNotice("");
    } catch (e) {
      setError(e instanceof ApiError && e.message ? e.message : t("admin.musicStudio.uploadFailed"));
    } finally {
      setBusy(null);
    }
  };
  const savePlaces = async (moods: SceneMoods) => {
    setBusy("places");
    setError("");
    try {
      await MusicStudioAPI.saveScenes(moods);
      setNotice(t("admin.musicStudio.placesSaved"));
    } catch {
      setError(t("admin.musicStudio.saveFailed"));
    } finally {
      setBusy(null);
    }
  };
  const close = () => { preview.stop(); setEditing(null); };

  const song = songs?.find((s) => s.id === editing);
  if (song) {
    return (
      <SongForm key={song.id} initial={song} languages={languages} canPublish={canPublish} playing={preview.playing === song.id}
        onListen={() => void preview.toggle(song)} onClose={close}
        onSaved={(row, message) => { keep(row); setNotice(message); close(); void refreshTracks(true); }}
        onRemoved={(id) => { setSongs((old) => old?.filter((s) => s.id !== id) ?? null); setNotice(t("admin.musicStudio.removed")); close(); }} />
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-5" data-testid="music-studio">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="koda-admin-page-title">{t("admin.musicStudio.title")}</h1>
          <p className="koda-admin-label mt-1 max-w-3xl text-muted">{t("admin.musicStudio.intro")}</p>
        </div>
        <UIButton icon={<Upload />} disabled={!songs} isLoading={busy === "upload"} onClick={() => picker.current?.click()}>{t("admin.musicStudio.upload")}</UIButton>
        <input ref={picker} type="file" hidden aria-label={t("admin.musicStudio.upload")} accept=".mp3,.m4a,.ogg,.wav,audio/mpeg,audio/mp4,audio/ogg,audio/wav"
          onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      {error && <UIFlashMessage type="error" message={error} onClose={() => setError("")} />}
      {notice && <UIFlashMessage type="success" message={notice} onClose={() => setNotice("")} />}
      {!songs && !error && <div className="flex justify-center p-10"><UISpinner /></div>}
      {songs && <>
        <section className="space-y-3" aria-label={t("admin.musicStudio.songList")}>
          <UITabs items={FILTERS.map((id) => ({ id, label: t(`admin.musicStudio.status.${id}`), count: id === "all" ? songs.length : songs.filter((s) => s.status === id).length }))}
            value={filter} onChange={setFilter} label={t("admin.musicStudio.songList")} />
          {shown.length === 0 && <p className="rounded-2xl border border-line bg-surface p-6 text-center text-muted">{t("admin.musicStudio.empty")}</p>}
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {shown.map((s) => {
              const on = preview.playing === s.id;
              const name = textFor(s.name, first, languages) || t("admin.musicStudio.unnamed");
              return (
                <li key={s.id} className="flex items-center gap-3 p-3 sm:px-4">
                  <button type="button" onClick={() => void preview.toggle(s)} aria-pressed={on} aria-label={t(on ? "admin.musicStudio.stopNamed" : "admin.musicStudio.listenTo", { name })}
                    className="grid size-11 shrink-0 place-items-center rounded-full bg-violet-600 text-white transition hover:bg-violet-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600">
                    {on ? <Pause className="size-5" /> : <Play className="size-5" />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                      <span>{t(`admin.musicStudio.mood.${s.mood}`)}</span><span aria-hidden>·</span><span className="tabular-nums">{clock(s.seconds)}</span>
                      <UIBadge variant={STATUS_TONE[s.status]}>{t(`admin.musicStudio.status.${s.status}`)}</UIBadge>
                      {s.issues.length > 0 && <span className="text-xs">{t("admin.musicStudio.notReady")}</span>}
                    </p>
                  </div>
                  <UIButton size="sm" variant="secondary" aria-label={t("admin.musicStudio.editNamed", { name })} onClick={() => { preview.stop(); setEditing(s.id); }}>{t("admin.musicStudio.edit")}</UIButton>
                </li>
              );
            })}
          </ul>
        </section>
        <ScenesPanel songs={songs} canEdit={canPublish} saving={busy === "places"} onSave={(moods) => void savePlaces(moods)} />
      </>}
    </div>
  );
}
