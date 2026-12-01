/**
 * Choosing a word's picture in the Khmer Path Studio.
 *
 * Three places a picture comes from, in one window:
 *  - Koda's own icons (drawn, tiny, already on every phone),
 *  - a picture uploaded from this device — made anywhere, including with
 *    another AI — kept in the library like a book's photo,
 *  - a picture already in the library (any book's, or one uploaded here before).
 *
 * What is stored is a key: an icon name (`island`) or a photo key (`photo-<hash>`).
 */

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ImageOff, ImagePlus, Search } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UIInput, UIModal } from "../../components/ui";
import { WordPicture } from "../../puzzles/ui/WordPicture";
import { ICON_ART } from "../../rebus/icons/library";
import { listAiPictures, PHOTO_ACCEPT, uploadPhoto, type AiPicture } from "../../library/photos";
import { pictureId } from "../content";

const ICON_NAMES = Object.keys(ICON_ART).sort();
const SHOWN = 48;

/** Icons whose name matches the search, the closest first. */
export function matchIcons(query: string, names: readonly string[] = ICON_NAMES): string[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, "-");
  if (!q) return names.slice(0, SHOWN);
  const starts = names.filter((n) => n.startsWith(q));
  const contains = names.filter((n) => !n.startsWith(q) && n.includes(q));
  return [...starts, ...contains].slice(0, SHOWN);
}

interface Props {
  value: string | null | undefined;
  /** What the picture shows, for its label and as the first search. */
  label: string;
  onChange(picture: string | null): void;
}

export const PicturePicker: React.FC<Props> = ({ value, label, onChange }) => {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [library, setLibrary] = useState<AiPicture[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const icons = useMemo(() => matchIcons(query), [query]);

  // The library is asked only once the window is open, and again as the search changes.
  useEffect(() => {
    if (!open) return;
    let live = true;
    const timer = setTimeout(() => {
      void listAiPictures(query, 24, true).then((found) => live && setLibrary(found ?? []));
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [open, query]);

  const choose = (picture: string | null) => {
    onChange(picture);
    setOpen(false);
  };

  const upload = async (f: File) => {
    setBusy(true);
    setError("");
    try {
      choose(await uploadPhoto(f));
    } catch (e) {
      setError(e instanceof Error ? e.message : t("khmerPathStudio.picker.uploadFailed"));
    } finally {
      setBusy(false);
    }
  };

  const tile = (key: string, name: string) => (
    <button
      key={key}
      type="button"
      onClick={() => choose(key)}
      aria-label={name}
      title={name}
      className={`grid aspect-square place-items-center rounded-2xl border-2 p-1 transition hover:border-indigo-400 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300 ${
        key === value ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950" : "border-line bg-surface"
      }`}
    >
      <WordPicture id={pictureId(key)} label={name} size={56} />
    </button>
  );

  return (
    <div className="flex items-end gap-2">
      <button
        type="button"
        onClick={() => {
          setQuery(value && !value.startsWith("photo-") ? value : label.trim().toLowerCase());
          setOpen(true);
        }}
        aria-label={t("khmerPathStudio.picker.choose", { what: label || "…" })}
        className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl border-2 border-dashed border-line bg-surface hover:border-indigo-400 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-300"
      >
        {value ? <WordPicture id={pictureId(value)} label={label} size={52} /> : <ImagePlus className="h-6 w-6 text-muted" aria-hidden />}
      </button>

      <UIModal isOpen={open} onClose={() => !busy && setOpen(false)} title={t("khmerPathStudio.picker.title", { what: label || "…" })} tone="plain">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <UIButton size="sm" icon={<ImagePlus />} isLoading={busy} onClick={() => file.current?.click()}>
              {t("khmerPathStudio.picker.upload")}
            </UIButton>
            <input
              ref={file}
              type="file"
              accept={PHOTO_ACCEPT}
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void upload(f);
              }}
            />
            {value ? (
              <UIButton size="sm" variant="ghost" icon={<ImageOff />} onClick={() => choose(null)}>
                {t("khmerPathStudio.picker.none")}
              </UIButton>
            ) : null}
          </div>
          <p className="text-sm text-muted">{t("khmerPathStudio.picker.uploadHelp")}</p>
          {error ? (
            <p role="alert" className={themeSystem.flash("error")}>
              {error}
            </p>
          ) : null}

          <label className="relative block">
            <span className="sr-only">{t("khmerPathStudio.picker.search")}</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <UIInput value={query} placeholder={t("khmerPathStudio.picker.search")} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
          </label>

          <section className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">{t("khmerPathStudio.picker.icons")}</h3>
            {icons.length ? (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">{icons.map((n) => tile(n, n))}</div>
            ) : (
              <p className="text-sm text-muted">{t("khmerPathStudio.picker.noIcons")}</p>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">{t("khmerPathStudio.picker.library")}</h3>
            {library === null ? (
              <p className="text-sm text-muted">{t("khmerPathStudio.picker.loading")}</p>
            ) : library.length ? (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">{library.map((p) => tile(p.key, p.prompt || label))}</div>
            ) : (
              <p className="text-sm text-muted">{t("khmerPathStudio.picker.noLibrary")}</p>
            )}
          </section>
        </div>
      </UIModal>
    </div>
  );
};
