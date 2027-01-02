/**
 * The set page's own tasks, each in its window: new items from a list, items
 * already made, settings for the ticked ones, another set to move them to, and
 * the cover picture.
 */

import { useEffect, useState } from "react";
import { Check, Download, ImagePlus, Loader2, Plus, Upload, Wand2, X } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UISearchInput } from "../../components/ui";
import type { StudioCollection } from "../data/api";
import type { TraceItem } from "../geometry/types";
import { hasArt } from "../geometry/types";
import { PICTURES, pictureItem, wordIn } from "../art/pictures";
import { ItemThumb } from "../player/Thumb";
import { Picture } from "../../library/Picture";
import { isPhoto, photoUrl, uploadPhoto } from "../../library/photos";
import { svgMarkupFor } from "../../assets/svg";
import { itemFor, parseList } from "./batch";
import { matches } from "./listView";
import type { TraceDraft } from "./drafts";
import { TraceDrafts, newDraft } from "./drafts";
import { nameOf } from "./standing";
import { Field, inputCls } from "./ui";

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const GRIDS: TraceItem["grid"][] = ["4x3-moeys", "3x3", "baseline-4-lines", "dots", "none"];
/** The picker draws this many at a time; a thumbnail is an SVG of every stroke. */
const PICKER_STEP = 42;

export function FromList({ onCreate }: { onCreate(drafts: TraceDraft[]): void }) {
  const { t } = useT();
  const [text, setText] = useState("");
  const [grid, setGrid] = useState<TraceItem["grid"]>("4x3-moeys");
  const entries = parseList(text);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">{t("traceStudio.col.fromListNote")}</p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
        <Field label={t("traceStudio.col.characters")}>
          <input className={`${inputCls} text-lg`} lang="km" value={text} placeholder="A-Z · 0-9 · ក-អ · ១-៩" onChange={(e) => setText(e.target.value)} />
        </Field>
        <Field label={t("traceStudio.grid")}>
          <select className={inputCls} value={grid} onChange={(e) => setGrid(e.target.value as TraceItem["grid"])}>
            {GRIDS.map((g) => (
              <option key={g} value={g}>
                {t(`traceStudio.gridName.${g}`)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {entries.length > 0 && (
        <p className="flex flex-wrap gap-1 text-lg text-ink" lang="km">
          {entries.slice(0, 60).map((e) => (
            <span key={e} className="rounded-md bg-surface px-1.5">
              {e}
            </span>
          ))}
          {entries.length > 60 && <span className="text-sm text-muted">+{entries.length - 60}</span>}
        </p>
      )}
      <div>
        <UIButton
          icon={<Plus className="h-4 w-4" />}
          disabled={entries.length === 0}
          onClick={() => onCreate(entries.map((e) => newDraft(itemFor(e, uid("t-"), { grid, sensitivity: "balanced" }))))}
        >
          {t("traceStudio.col.createN", { count: entries.length })}
        </UIButton>
      </div>
    </div>
  );
}

export function AddExisting({ exclude, onAdd }: { exclude: Set<string>; onAdd(ids: string[]): void }) {
  const { t } = useT();
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PICKER_STEP);
  useEffect(() => setLimit(PICKER_STEP), [q]);
  const all = TraceDrafts.list().filter((d) => !exclude.has(d.item.id) && matches(d.item.title, q));
  return (
    <div className="flex flex-col gap-3">
      <UISearchInput size="sm" lang="km" label={t("traceStudio.search")} value={q} onChange={(e) => setQ(e.target.value)} />
      {all.length === 0 ? (
        <p className="text-sm text-muted">{t("traceStudio.col.noOthers")}</p>
      ) : (
        <ul className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-5 lg:grid-cols-7">
          {all.slice(0, limit).map((d) => {
            const on = picked.includes(d.item.id);
            return (
              <li key={d.item.id}>
                <button
                  aria-pressed={on}
                  onClick={() => setPicked(on ? picked.filter((x) => x !== d.item.id) : [...picked, d.item.id])}
                  className={`flex w-full flex-col items-center gap-1 rounded-xl border p-2 text-xs ${on ? "border-indigo-500 bg-surface ring-2 ring-indigo-300" : "border-line bg-surface"}`}
                >
                  <span className="flex h-12 items-center text-indigo-700 dark:text-indigo-300">
                    {hasArt(d.item) ? <ItemThumb item={d.item} className="h-12 w-12" /> : <span className="text-2xl font-bold text-muted/60">{nameOf(d.item) || "·"}</span>}
                  </span>
                  <span className="truncate text-body">{nameOf(d.item) || t("traceStudio.untitled")}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {all.length > limit && (
        <UIButton size="sm" variant="secondary" onClick={() => setLimit((n) => n + PICKER_STEP)}>
          {t("traceStudio.col.showMore", { shown: limit, total: all.length })}
        </UIButton>
      )}
      <div>
        <UIButton icon={<Plus className="h-4 w-4" />} disabled={picked.length === 0} onClick={() => onAdd(picked)}>
          {t("traceStudio.col.addN", { count: picked.length })}
        </UIButton>
      </div>
    </div>
  );
}

export function ApplyAll({ onApply }: { onApply(patch: Partial<TraceItem>): void }) {
  const { t } = useT();
  const [patch, setPatch] = useState<Partial<TraceItem>>({});
  const opt = (k: keyof TraceItem, v: string) => setPatch((p) => (v === "" ? Object.fromEntries(Object.entries(p).filter(([key]) => key !== k)) : { ...p, [k]: v }));
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-body">{t("traceStudio.set.settingsNote")}</p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t("traceStudio.grid")}>
          <select className={inputCls} value={patch.grid ?? ""} onChange={(e) => opt("grid", e.target.value)}>
            <option value="">{t("traceStudio.col.keep")}</option>
            {GRIDS.map((g) => (
              <option key={g} value={g}>
                {t(`traceStudio.gridName.${g}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("traceStudio.numerals")}>
          <select className={inputCls} value={patch.numerals ?? ""} onChange={(e) => opt("numerals", e.target.value)}>
            <option value="">{t("traceStudio.col.keep")}</option>
            <option value="khmer">{t("traceStudio.numeralsKhmer")}</option>
            <option value="latin">{t("traceStudio.numeralsLatin")}</option>
          </select>
        </Field>
        <Field label={t("traceStudio.sensitivity")}>
          <select className={inputCls} value={patch.sensitivity ?? ""} onChange={(e) => opt("sensitivity", e.target.value)}>
            <option value="">{t("traceStudio.col.keep")}</option>
            {(["relaxed", "balanced", "strict"] as const).map((s) => (
              <option key={s} value={s}>
                {t(`traceStudio.sens.${s}`)}
              </option>
            ))}
          </select>
        </Field>
        <Field label={t("traceStudio.script")}>
          <select className={inputCls} value={patch.script ?? ""} onChange={(e) => opt("script", e.target.value)}>
            <option value="">{t("traceStudio.col.keep")}</option>
            <option value="khmer">{t("traceStudio.scriptKhmer")}</option>
            <option value="latin">{t("traceStudio.scriptLatin")}</option>
          </select>
        </Field>
      </div>
      <div>
        <UIButton icon={<Check className="h-4 w-4" />} disabled={Object.keys(patch).length === 0} onClick={() => onApply(patch)}>
          {t("traceStudio.set.settingsApply")}
        </UIButton>
      </div>
    </div>
  );
}

/** Koda's ready pictures, each added as a drawing to trace. */
export function ReadyPictures({ onAdd }: { onAdd(d: TraceDraft): void }) {
  const { language } = useT();
  return (
    <div className="flex flex-wrap gap-2">
      {PICTURES.map((p) => (
        <UIButton key={p.id} size="sm" variant="secondary" onClick={() => onAdd(newDraft(pictureItem(p, uid("t-"), language)))}>
          {wordIn(p.title, language)}
        </UIButton>
      ))}
    </div>
  );
}

/** Pick the set the ticked items go to. */
export function MoveTo({ sets, onPick }: { sets: StudioCollection[] | null; onPick(c: StudioCollection): void }) {
  const { t } = useT();
  if (!sets) return <p className="text-muted">{t("traceStudio.col.loading")}</p>;
  if (sets.length === 0) return <p className="text-muted">{t("traceStudio.set.noOther")}</p>;
  return (
    <div className={`${themeSystem.list.group} max-h-80 !overflow-y-auto`}>
      {sets.map((c) => (
        <button key={c.id} type="button" className={themeSystem.list.rowTap} onClick={() => onPick(c)}>
          <span className={themeSystem.list.rowTitle}>{c.title}</span>
          <span className="shrink-0 text-xs text-muted">{t("traceStudio.col.itemCount", { count: c.itemIds.length })}</span>
        </button>
      ))}
    </div>
  );
}

/** What "Make with AI" opens with for a collection's cover: its name, and what it is for. */
export const coverPrompt = (title: string, description: string) => {
  const name = title.trim();
  const about = description.trim() && description.trim() !== name ? ` ${description.trim()}` : "";
  return name ? `A cover illustration for a children's tracing collection called “${name}”.${about}` : "A cover illustration for a children's tracing collection";
};

/** Save a cover to the device: a photo as itself, a drawing as its SVG. */
async function downloadCover(picture: string, name: string): Promise<void> {
  const base = (name.trim() || "cover").replace(/[\\/:*?"<>|]+/g, "-");
  let blob: Blob;
  let ext: string;
  if (isPhoto(picture)) {
    const url = await photoUrl(picture);
    if (!url) throw new Error();
    blob = await (await fetch(url)).blob();
    ext = blob.type === "image/png" ? "png" : blob.type === "image/webp" ? "webp" : "jpg";
  } else {
    const markup = svgMarkupFor(picture);
    if (!markup) throw new Error();
    blob = new Blob([markup], { type: "image/svg+xml" });
    ext = "svg";
  }
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = `${base}.${ext}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/**
 * The collection's cover picture: made with AI like a book's, a photo uploaded
 * from the device, or the cover item drawn when there is none. Whatever it is
 * can be saved back to the device.
 */
export function CoverPicture({ picture, name, onPick, onPicture }: { picture: string | null; name: string; onPick(): void; onPicture(picture: string | null): void }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const upload = async (file: File) => {
    setBusy(true);
    setErr("");
    try {
      onPicture(await uploadPhoto(file, "trace/studio/images"));
    } catch (e) {
      setErr((e instanceof Error && e.message) || t("studio.picture.uploadFailed"));
    } finally {
      setBusy(false);
    }
  };
  const download = () => {
    if (!picture) return;
    setErr("");
    downloadCover(picture, name).catch(() => setErr(t("traceStudio.col.downloadFailed")));
  };
  const uploadButton = (
    // A label, not a button, so the file picker opens; styled as the ghost buttons beside it.
    <label className={themeSystem.button("ghost", "sm", `focus-within:ring-2 focus-within:ring-indigo-500 ${busy ? "pointer-events-none opacity-50" : ""}`)}>
      {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Upload aria-hidden="true" />}
      {busy ? t("studio.picture.saving") : t("traceStudio.col.uploadCover")}
      <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
    </label>
  );
  return (
    <div className="flex min-w-0 flex-col gap-1 text-sm">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">{t("traceStudio.col.coverPicture")}</span>
      {picture ? (
        <div className="flex flex-col gap-2">
          <button type="button" onClick={onPick} aria-label={t("traceStudio.col.changeCover")}
            className="relative block aspect-[16/9] w-full overflow-hidden rounded-xl border border-line bg-play-sky hover:border-indigo-400">
            <Picture name={picture} cover fill />
          </button>
          <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
            <UIButton type="button" size="sm" variant="secondary" icon={<Wand2 aria-hidden="true" />} onClick={onPick}>{t("traceStudio.col.changeCover")}</UIButton>
            {uploadButton}
            <UIButton type="button" size="sm" variant="ghost" icon={<Download aria-hidden="true" />} onClick={download}>{t("traceStudio.col.downloadCover")}</UIButton>
            <UIButton type="button" size="sm" variant="ghost" icon={<X aria-hidden="true" />} onClick={() => onPicture(null)}>{t("traceStudio.col.removeCover")}</UIButton>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <button type="button" onClick={onPick}
            className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-line text-sm font-semibold text-muted transition hover:border-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300">
            <ImagePlus className="h-6 w-6" aria-hidden="true" />
            {t("traceStudio.col.makeCover")}
            <span className="px-4 text-center text-xs font-normal">{t("traceStudio.col.coverNote")}</span>
          </button>
          <div>{uploadButton}</div>
        </div>
      )}
      {err && <p role="alert" className="text-xs font-semibold text-rose-600 dark:text-rose-300">{err}</p>}
    </div>
  );
}

