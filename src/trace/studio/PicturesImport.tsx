/**
 * Adding many drawing lessons at once: choose a file, see what is ready and
 * what needs fixing, and add the good ones as drafts, already in collections
 * by age. Adding the same file again updates its pictures instead of doubling them.
 */

import { useRef, useState } from "react";
import { AlertCircle, Check, FileUp } from "lucide-react";
import { UIButton, UIModal } from "../../components/ui";
import { useT } from "../../lib/i18n";
import { MAX_PICTURES, checkPicture, readPictures, type CheckedPicture } from "../art/pictures";
import { fetchStudioCollections, saveStudioCollection } from "../data/api";
import type { TraceItem } from "../geometry/types";
import { TraceDrafts, newDraft } from "./drafts";

/** A collection a child can finish, and quick to download. */
const PER_COLLECTION = 40;
const uid = () => "c-" + crypto.randomUUID().slice(0, 13);

/** New pictures in groups by age, each group cut into collections of a comfortable size. */
export function collectionsFor(items: readonly TraceItem[], taken: ReadonlySet<string>) {
  const groups = new Map<string, TraceItem[]>();
  for (const item of items) {
    if (taken.has(item.id)) continue;
    const key = item.guided!.ages.join("-");
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.values()].flatMap((group) =>
    Array.from({ length: Math.ceil(group.length / PER_COLLECTION) }, (_, i) => ({
      ages: group[0].guided!.ages,
      itemIds: group.slice(i * PER_COLLECTION, (i + 1) * PER_COLLECTION).map((x) => x.id),
    })),
  );
}

export function PicturesImport({ onDone }: { onDone(): void }) {
  const { t, language } = useT();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState<CheckedPicture[]>([]);
  const [error, setError] = useState("");
  const [state, setState] = useState<"choose" | "checking" | "adding" | "done">("choose");
  const ready = checked.flatMap((c) => (c.item ? [c.item] : []));
  const bad = checked.filter((c) => c.problems.length);

  const read = async (file: File) => {
    setChecked([]);
    setState("choose");
    const list = readPictures(await file.text());
    if (!list) return setError(t("artFlow.file.notFile"));
    if (list.length > MAX_PICTURES) return setError(t("artFlow.file.tooMany", { count: list.length, max: MAX_PICTURES }));
    setError("");
    setState("checking");
    const seen = new Set<string>();
    const out: CheckedPicture[] = [];
    for (const [i, raw] of list.entries()) {
      out.push(checkPicture(raw, i + 1, seen));
      // Checking measures every area; let the page breathe and count up.
      if (i % 5 === 4) {
        setChecked([...out]);
        await new Promise((r) => setTimeout(r));
      }
    }
    setChecked(out);
    setState("choose");
  };

  const add = async () => {
    setState("adding");
    setError("");
    try {
      TraceDrafts.saveAll(ready.map(newDraft));
      await TraceDrafts.flush();
      const cols = await fetchStudioCollections();
      const taken = new Set(cols.flatMap((c) => c.itemIds));
      const names = new Set(cols.map((c) => c.title));
      for (const c of collectionsFor(ready, taken)) {
        const base = t("artFlow.file.set", { from: c.ages[0], to: c.ages[1] });
        let n = 1;
        while (names.has(`${base} · ${n}`)) n++;
        const title = `${base} · ${n}`;
        names.add(title);
        await saveStudioCollection({ id: uid(), title, description: "", language, itemIds: c.itemIds, order: 100, ages: c.ages });
      }
      setState("done");
    } catch {
      setError(t("artFlow.file.failed"));
      setState("choose");
    }
  };

  return (
    <>
      <UIButton size="sm" icon={<FileUp className="h-4 w-4" />} onClick={() => setOpen(true)}>
        {t("artFlow.file.button")}
      </UIButton>
      <UIModal isOpen={open} onClose={() => state !== "adding" && setOpen(false)} title={t("artFlow.file.title")} tone="plain">
        <div className="flex flex-col gap-4 text-body">
          <p>{t("artFlow.file.intro", { max: MAX_PICTURES })}</p>
          <input
            ref={input}
            type="file"
            accept=".json,application/json"
            className="hidden"
            aria-label={t("artFlow.file.choose")}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void read(file);
            }}
          />
          <UIButton variant="secondary" disabled={state === "checking" || state === "adding"} onClick={() => input.current?.click()}>
            {t("artFlow.file.choose")}
          </UIButton>
          {error && <p role="alert" className="flex gap-2 font-semibold text-rose-700 dark:text-rose-300"><AlertCircle className="h-5 w-5 shrink-0" />{error}</p>}
          {checked.length > 0 && state !== "done" && (
            <p role="status" className="flex items-center gap-2 font-bold text-ink"><Check className="h-5 w-5 text-emerald-600" />{t("artFlow.file.ready", { count: ready.length })}</p>
          )}
          {bad.length > 0 && state !== "done" && (
            <div>
              <p className="font-bold text-ink">{t("artFlow.file.bad", { count: bad.length })}</p>
              <ul className="mt-1 max-h-52 list-disc overflow-y-auto pl-5 text-sm">
                {bad.map((c) => (
                  <li key={c.n}>
                    <b>{c.n}. {c.name}</b>: {c.problems.map((p) => (p.part ? t("artFlow.file.part", { n: p.part }) + " " : "") + t(`artFlow.file.problem.${p.id}`)).join("; ")}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {state === "done" ? (
            <>
              <p role="status" className="font-bold text-ink">{t("artFlow.file.done", { count: ready.length })}</p>
              <UIButton onClick={() => { setOpen(false); onDone(); }}>{t("artFlow.file.see")}</UIButton>
            </>
          ) : (
            ready.length > 0 && (
              <UIButton disabled={state !== "choose"} onClick={() => void add()}>
                {state === "adding" ? t("artFlow.file.adding") : t("artFlow.file.add", { count: ready.length })}
              </UIButton>
            )
          )}
        </div>
      </UIModal>
    </>
  );
}
