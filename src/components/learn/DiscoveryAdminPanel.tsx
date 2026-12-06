/**
 * Admin → Discovery: the tiles a learner sees on Discovery, as one list.
 *
 * Every place Discovery can show — each subject, Reading, Writing & Drawing,
 * each language course, each game — in the order it will appear, with a way
 * to move, hide, rename (per language) and re-picture each one. Like the
 * Rebus Rush tab, it loads the live value before it lets anyone edit and
 * refuses to save after a failed load, so a dropped connection cannot
 * overwrite the real layout with the default one.
 */

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, ImageUp, Palette, RotateCcw, Save } from "lucide-react";
import { useT } from "../../lib/i18n";
import { ApiError, accessToken, request } from "../../lib/sync";
import { cacheSystemSetting } from "../../lib/sync/system";
import { themeSystem } from "../../lib/themeSystem";
import { SUBJECT_TONES, type SubjectTone } from "../../lib/subjects";
import { DISCOVERY_SETTING, arrangeTiles, parseDiscovery, type DiscoveryItem } from "../../lib/discovery";
import { svgAssetIds } from "../../assets/svg";
import { SharedArtStore } from "../../lib/sharedArtStore";
import { uploadPhoto } from "../../library/photos";
import { UIButton } from "../ui";
import { UIIconPicker, type UIIconPickerProps } from "../ui/UIIconPicker";
import { ART_ICON_PREFIX } from "../ui/sidebarIcon";
import { tilePicture, useTileSources, type LearnTile } from "./LearnTiles";

/** Small: a tile picture is drawn at 44px, so anything bigger is bytes nobody sees. */
const ICON_SIDE = 256;
const LANGUAGES = ["en", "km"] as const;

const kindOf = (id: string): string => (id === "books" || id === "trace" ? id : id.slice(0, id.indexOf(":")));

const DiscoveryArtPicker: React.FC<Pick<UIIconPickerProps, "value" | "onSelect" | "onClose">> = (props) => {
  const { t } = useT();
  useSyncExternalStore(SharedArtStore.subscribe, SharedArtStore.version, SharedArtStore.version);
  const sharedIds = SharedArtStore.all().map(({ id }) => id);
  const ids = SharedArtStore.isAuthoritative() ? sharedIds : [...svgAssetIds, ...sharedIds];
  const discoveryFirst = [...ids.filter((id) => id.startsWith("discovery-")), ...ids.filter((id) => !id.startsWith("discovery-"))];
  return <UIIconPicker {...props} artOnly artIds={discoveryFirst} title={t("discovery.admin.chooseArt")} />;
};

/** The stored item, without the fields that say nothing. */
const tidy = (item: DiscoveryItem): DiscoveryItem => {
  const labels = Object.fromEntries(Object.entries(item.labels ?? {}).filter(([, label]) => label.trim()).map(([lang, label]) => [lang, label.trim()]));
  return {
    id: item.id,
    ...(item.hidden ? { hidden: true } : {}),
    ...(Object.keys(labels).length ? { labels } : {}),
    ...(item.picture ? { picture: item.picture } : {}),
    ...(item.tone ? { tone: item.tone } : {}),
  };
};

const Row: React.FC<{
  tile: LearnTile;
  item: DiscoveryItem;
  first: boolean;
  last: boolean;
  onMove(step: -1 | 1): void;
  onChange(patch: Partial<DiscoveryItem>): void;
}> = ({ tile, item, first, last, onMove, onChange }) => {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [picking, setPicking] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const shown = { ...tile, tone: item.tone ?? tile.tone, customPicture: item.picture };
  const renamed = item.labels?.en || item.labels?.km;

  const upload = async (picked: File | undefined) => {
    if (!picked) return;
    setUploading(true);
    setUploadError("");
    try {
      onChange({ picture: await uploadPhoto(picked, undefined, ICON_SIDE) });
    } catch {
      setUploadError(t("discovery.admin.uploadFailed"));
    } finally {
      setUploading(false);
      if (file.current) file.current.value = "";
    }
  };

  return (
    <li className={`rounded-2xl border border-line bg-surface ${item.hidden ? "opacity-60" : ""}`}>
      <div className="flex items-center gap-3 p-2.5">
        <span aria-hidden className={`grid size-12 shrink-0 place-items-center rounded-xl border ${themeSystem.subject.tile(shown.tone as SubjectTone)}`}>
          {tilePicture(shown, "size-8")}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ink">{renamed || tile.label}</span>
          <span className="block truncate text-xs text-muted">
            {t(`discovery.admin.kind.${kindOf(tile.id)}`)}
            {renamed ? ` · ${tile.label}` : ""}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          <UIButton variant="ghost" size="sm" aria-label={t("discovery.admin.up", { name: tile.label })} icon={<ArrowUp />} disabled={first} onClick={() => onMove(-1)} />
          <UIButton variant="ghost" size="sm" aria-label={t("discovery.admin.down", { name: tile.label })} icon={<ArrowDown />} disabled={last} onClick={() => onMove(1)} />
          <UIButton
            variant="ghost"
            size="sm"
            aria-pressed={!item.hidden}
            aria-label={t(item.hidden ? "discovery.admin.showName" : "discovery.admin.hideName", { name: tile.label })}
            icon={item.hidden ? <EyeOff /> : <Eye />}
            onClick={() => onChange({ hidden: !item.hidden })}
          />
          <UIButton variant="secondary" size="sm" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            {open ? t("discovery.admin.done") : t("discovery.admin.edit")}
          </UIButton>
        </span>
      </div>

      {open && (
        <div className="space-y-4 border-t border-line p-3.5">
          <div className="grid gap-3 sm:grid-cols-2">
            {LANGUAGES.map((lang) => (
              <label key={lang} className="block space-y-1">
                <span className="text-sm font-semibold text-ink">{t(`discovery.admin.name.${lang}`)}</span>
                <input
                  type="text"
                  lang={lang}
                  maxLength={40}
                  value={item.labels?.[lang] ?? ""}
                  placeholder={t("discovery.admin.namePlaceholder")}
                  onChange={(event) => onChange({ labels: { ...item.labels, [lang]: event.target.value } })}
                  className={themeSystem.field()}
                />
              </label>
            ))}
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-ink">{t("discovery.admin.picture")}</span>
            <div className="flex flex-wrap gap-2">
              <UIButton variant="secondary" size="sm" icon={<Palette />} onClick={() => setPicking(true)}>
                {t("discovery.admin.chooseArt")}
              </UIButton>
              <UIButton variant="secondary" size="sm" icon={<ImageUp />} disabled={uploading} onClick={() => file.current?.click()}>
                {uploading ? t("discovery.admin.uploading") : t("discovery.admin.upload")}
              </UIButton>
              {item.picture && (
                <UIButton variant="ghost" size="sm" onClick={() => onChange({ picture: undefined })}>
                  {t("discovery.admin.defaultPicture")}
                </UIButton>
              )}
              <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(event) => void upload(event.target.files?.[0])} />
            </div>
            {uploadError && <p role="alert" className={themeSystem.flash("error")}>{uploadError}</p>}
          </div>

          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-ink">{t("discovery.admin.colour")}</span>
            <div className="flex flex-wrap gap-2" role="group" aria-label={t("discovery.admin.colour")}>
              <button
                type="button"
                aria-pressed={!item.tone}
                onClick={() => onChange({ tone: undefined })}
                className={`h-9 rounded-full border px-3 text-sm font-semibold ${!item.tone ? "border-violet-500 text-violet-700 dark:text-violet-300" : "border-line text-body"}`}
              >
                {t("discovery.admin.defaultColour")}
              </button>
              {SUBJECT_TONES.map((tone) => (
                <button
                  key={tone}
                  type="button"
                  aria-pressed={item.tone === tone}
                  aria-label={t(`discovery.admin.tone.${tone}`)}
                  onClick={() => onChange({ tone })}
                  className={`size-9 rounded-full border-2 ${themeSystem.subject.tile(tone)} ${item.tone === tone ? "ring-2 ring-violet-500 ring-offset-2 ring-offset-surface" : ""}`}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {picking && (
        <DiscoveryArtPicker
          value={`${ART_ICON_PREFIX}${item.picture && !item.picture.startsWith("photo-") ? item.picture : tile.art}`}
          onSelect={(value) => {
            if (value.startsWith(ART_ICON_PREFIX)) onChange({ picture: value.slice(ART_ICON_PREFIX.length) });
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </li>
  );
};

export const DiscoveryAdminPanel: React.FC = () => {
  const { t, language } = useT();
  const sources = useTileSources({ visibleOnly: false });
  const [items, setItems] = useState<DiscoveryItem[] | null>(null);
  const [baseline, setBaseline] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  /** The full list in display order: what is saved, then everything not yet placed. */
  const complete = (saved: DiscoveryItem[]): DiscoveryItem[] => {
    const byId = new Map(saved.map((item) => [item.id, item]));
    return arrangeTiles(sources, { items: saved }, language, { keepHidden: true }).map((tile) => byId.get(tile.id) ?? { id: tile.id });
  };

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const values = await request<Record<string, unknown>>("/system", { token: await accessToken() });
        if (!active) return;
        const saved = parseDiscovery(values[DISCOVERY_SETTING]).items;
        setItems(saved);
        setBaseline(JSON.stringify(saved));
      } catch {
        if (active) setError(t("discovery.admin.offline"));
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rows = useMemo(() => (items ? complete(items) : []), [items, sources, language]); // eslint-disable-line react-hooks/exhaustive-deps
  const tiles = useMemo(() => new Map<string, LearnTile>(sources.map((tile) => [tile.id, tile])), [sources]);
  const dirty = items !== null && JSON.stringify(rows.map(tidy)) !== JSON.stringify(complete(JSON.parse(baseline || "[]")).map(tidy));

  const edit = (next: DiscoveryItem[]) => {
    setItems(next);
    setMessage("");
  };
  const move = (index: number, step: -1 | 1) => {
    const next = [...rows];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    edit(next);
  };
  const change = (index: number, patch: Partial<DiscoveryItem>) => edit(rows.map((item, i) => (i === index ? { ...item, ...patch } : item)));

  const save = async (next: DiscoveryItem[], done: string) => {
    setSaving(true);
    setError("");
    try {
      const value = JSON.stringify({ items: next.map(tidy) });
      const result = await request<{ value: string }>(`/system/settings/${DISCOVERY_SETTING}`, { method: "PATCH", token: await accessToken(), body: { value } });
      const saved = parseDiscovery(result.value).items;
      setItems(saved);
      setBaseline(JSON.stringify(saved));
      cacheSystemSetting(DISCOVERY_SETTING, result.value);
      setMessage(done);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : t("discovery.admin.saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className={themeSystem.card("default", `${themeSystem.spacing.card} space-y-4`)} aria-label={t("discovery.admin.title")}>
      <div>
        <h3 className={themeSystem.typography("h3")}>{t("discovery.admin.title")}</h3>
        <p className={themeSystem.typography("body-sm", "mt-1")}>{t("discovery.admin.subtitle")}</p>
      </div>

      {error && <p role="alert" className={themeSystem.flash("error")}>{error}</p>}
      {message && <p role="status" className={themeSystem.flash("success")}>{message}</p>}

      <fieldset disabled={items === null || saving} className="border-0 p-0 disabled:opacity-60">
        <ol className="space-y-2">
          {rows.map((item, index) => {
            const tile = tiles.get(item.id);
            return tile ? (
              <Row
                key={item.id}
                tile={tile}
                item={item}
                first={index === 0}
                last={index === rows.length - 1}
                onMove={(step) => move(index, step)}
                onChange={(patch) => change(index, patch)}
              />
            ) : null;
          })}
        </ol>
      </fieldset>

      <div className="flex flex-wrap justify-end gap-2">
        <UIButton variant="ghost" icon={<RotateCcw />} disabled={items === null || saving} onClick={() => void save([], t("discovery.admin.resetDone"))}>
          {t("discovery.admin.reset")}
        </UIButton>
        <UIButton icon={<Save />} disabled={!dirty || saving} onClick={() => void save(rows, t("discovery.admin.saved"))}>
          {t("discovery.admin.save")}
        </UIButton>
      </div>
    </section>
  );
};
