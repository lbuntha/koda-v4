import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2, Upload } from "lucide-react";

import { formatNumber, useT } from "../../lib/i18n";
import { saveArtImage } from "../../lib/artImagesApi";
import { listSvgAssets, saveSvgAsset } from "../../lib/svgAssetsApi";
import { ACCEPT, PictureError, VALID_ID, idFromFileName, kindOf, prepareRaster, runLimited, type PictureKind } from "../../lib/pictureUpload";
import { inspectSvgMarkup, preprocessSvgMarkup } from "../../utils/svg";
import { UIButton, UIInput } from "../ui";

type Status = "ready" | "working" | "done" | "failed";

interface Row {
  key: string;
  file: File;
  kind: PictureKind;
  id: string;
  preview: string;
  status: Status;
  error?: string;
  /** Bytes sent, once known: shown beside the file's own size. */
  sent?: number;
  converted?: boolean;
}

const kb = (n: number) => `${formatNumber(Math.max(1, Math.round(n / 1024)))} KB`;

/**
 * Many pictures into one Image Studio category at once.
 *
 * Drop or choose SVG, WebP, PNG or JPEG files; each file's name becomes its
 * id (editable before upload). Raster files become WebP within 1024 px and
 * 256 KB in the browser. A name that already exists is marked: uploading it
 * replaces that picture and keeps its id, so whoever bought it sees the new one.
 */
export function PictureUploader({ category, existingIds, onDone }: { category: string; existingIds: ReadonlySet<string>; onDone?: (saved: number) => void }) {
  const { t } = useT();
  const u = (key: string, vars?: Record<string, string | number>) => t(`imageStudio.upload.${key}`, vars);
  const input = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  // Object URLs for previews are freed when the list changes or the page closes.
  useEffect(() => () => rows.forEach((r) => URL.revokeObjectURL(r.preview)), [rows]);

  const add = (files: FileList | File[]) => {
    const next: Row[] = [];
    for (const file of Array.from(files)) {
      const kind = kindOf(file);
      if (!kind) continue;
      next.push({ key: `${file.name}-${file.size}-${Math.random()}`, file, kind, id: idFromFileName(file.name), preview: URL.createObjectURL(file), status: "ready" });
    }
    setRows((r) => [...r.filter((x) => x.status !== "done"), ...next]);
  };
  const patch = (key: string, p: Partial<Row>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...p } : x)));

  const counts = new Map<string, number>();
  for (const r of rows) if (r.status !== "done") counts.set(r.id, (counts.get(r.id) ?? 0) + 1);
  const problem = (r: Row): string | null => (!VALID_ID.test(r.id) ? u("badName") : (counts.get(r.id) ?? 0) > 1 ? u("sameName") : null);
  const waiting = rows.filter((r) => r.status === "ready" || r.status === "failed");
  const ready = waiting.filter((r) => !problem(r));
  const done = rows.filter((r) => r.status === "done").length;

  const upload = async () => {
    setBusy(true);
    let saved = 0;
    let svgSaved = false;
    await runLimited(ready, 3, async (row) => {
      patch(row.key, { status: "working", error: undefined });
      try {
        if (row.kind === "svg") {
          const markup = await row.file.text();
          if (inspectSvgMarkup(markup).state !== "ok") throw new PictureError("unreadable");
          await saveSvgAsset(row.id, preprocessSvgMarkup(markup.trim()), category);
          svgSaved = true;
          patch(row.key, { status: "done", sent: markup.length });
        } else {
          const ready = await prepareRaster(row.file);
          await saveArtImage(row.id, category, ready.blob);
          patch(row.key, { status: "done", sent: ready.blob.size, converted: ready.converted });
        }
        saved += 1;
      } catch (error) {
        const code = error instanceof PictureError ? error.code : "failed";
        patch(row.key, { status: "failed", error: u(`error.${code}`) });
      }
    });
    if (svgSaved) await listSvgAssets().catch(() => undefined);
    setBusy(false);
    onDone?.(saved);
  };

  return (
    <div className="space-y-3" data-testid="picture-uploader">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          add(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-5 text-center transition ${over ? "border-violet-500 bg-violet-50 dark:bg-violet-500/10" : "border-line bg-surface"}`}
      >
        <ImagePlus className="h-7 w-7 text-violet-600" aria-hidden />
        <p className="text-sm font-bold text-ink">{u("dropHere")}</p>
        <p className="text-xs text-muted">{u("formats")}</p>
        <UIButton size="sm" variant="secondary" onClick={() => input.current?.click()} disabled={busy}>
          {u("choose")}
        </UIButton>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          aria-label={u("choose")}
          onChange={(e) => {
            if (e.currentTarget.files) add(e.currentTarget.files);
            e.currentTarget.value = "";
          }}
        />
        <p className="text-[11px] text-muted">{u("into", { category })}</p>
      </div>

      {rows.length ? (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {rows.map((r) => {
              const issue = problem(r);
              const replaces = existingIds.has(r.id) && r.status !== "done";
              return (
                <li key={r.key} className="flex items-center gap-3 p-2" data-testid={`upload-row-${r.id}`}>
                  <img src={r.preview} alt="" className="h-12 w-12 shrink-0 rounded-lg bg-surface-muted object-contain" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <UIInput
                      aria-label={u("nameFor", { file: r.file.name })}
                      value={r.id}
                      disabled={busy || r.status === "done"}
                      onChange={(e) => patch(r.key, { id: e.currentTarget.value.trim().toLowerCase() })}
                      className="!py-1 font-mono text-xs"
                    />
                    <p className="truncate text-[11px] text-muted">
                      {r.kind === "svg" ? "SVG" : r.file.type.replace("image/", "").toUpperCase() || "IMAGE"} {kb(r.file.size)}
                      {r.sent !== undefined && r.kind === "raster" ? ` → WebP ${kb(r.sent)}` : ""}
                      {replaces ? <span className="ml-1 font-bold text-violet-700 dark:text-violet-300">· {u("replaces")}</span> : null}
                    </p>
                    {issue || r.error ? <p className="text-[11px] font-bold text-rose-600">{issue ?? r.error}</p> : null}
                  </div>
                  <span className={`shrink-0 text-xs font-bold ${r.status === "done" ? "text-emerald-600" : r.status === "failed" ? "text-rose-600" : "text-muted"}`}>
                    {u(`status.${r.status}`)}
                  </span>
                  {r.status !== "working" && r.status !== "done" ? (
                    <UIButton size="sm" variant="ghost" icon={<Trash2 aria-hidden />} aria-label={u("remove", { file: r.file.name })} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))} disabled={busy} />
                  ) : null}
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap items-center gap-2">
            <UIButton icon={<Upload aria-hidden />} onClick={() => void upload()} disabled={busy || !ready.length} data-testid="upload-all">
              {busy ? u("uploading") : u("uploadCount", { count: formatNumber(ready.length) })}
            </UIButton>
            {done ? <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{u("doneCount", { count: formatNumber(done) })}</span> : null}
            <UIButton size="sm" variant="ghost" onClick={() => setRows([])} disabled={busy}>
              {u("clear")}
            </UIButton>
          </div>
        </>
      ) : null}
    </div>
  );
}
