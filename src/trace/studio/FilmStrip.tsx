/** Every letter of the set in a row: where you are, what is done, and one tap to any other. */

import { useEffect, useRef } from "react";
import { Check, Wrench } from "lucide-react";
import { useT } from "../../lib/i18n";
import { hasArt } from "../geometry/types";
import { ItemThumb } from "../player/Thumb";
import type { TraceDraft } from "./drafts";
import { nameOf, type Standing } from "./standing";

/** Drawn this far either side of the current one; a hundred pictures at once would be slow. */
const NEAR = 24;

export function FilmStrip({ drafts, current, standing, onPick }: { drafts: readonly TraceDraft[]; current: string; standing(d: TraceDraft): Standing | null; onPick(id: string): void }) {
  const { t } = useT();
  const row = useRef<HTMLDivElement>(null);
  const at = drafts.findIndex((d) => d.item.id === current);
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>('[aria-current="true"]');
    if (el && on) el.scrollLeft = on.offsetLeft - el.offsetLeft - el.clientWidth / 2 + on.clientWidth / 2;
  }, [current]);
  if (drafts.length < 2) return null;
  return (
    <nav ref={row} aria-label={t("traceStudio.set.strip")} className="flex gap-1.5 overflow-x-auto px-1 pb-2 pt-1.5">
      {drafts.map((d, i) => {
        const s = standing(d);
        return (
          <button
            key={d.item.id}
            type="button"
            aria-current={d.item.id === current}
            aria-label={`${nameOf(d.item) || t("traceStudio.untitled")}${s ? `, ${t(`traceStudio.state.${s}`)}` : ""}`}
            title={nameOf(d.item)}
            onClick={() => onPick(d.item.id)}
            className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-2 text-indigo-700 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 ${
              d.item.id === current ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50" : "border-line bg-surface hover:border-indigo-300"
            }`}
          >
            {hasArt(d.item) && Math.abs(i - at) <= NEAR ? <ItemThumb item={d.item} className="h-11 w-11" /> : <span className="max-w-full truncate px-1 text-sm font-bold text-muted" lang={d.item.script === "khmer" ? "km" : undefined}>{nameOf(d.item) || i + 1}</span>}
            {(s === "ready" || s === "fix") && (
              <span aria-hidden="true" className={`absolute -right-1 -top-1 flex h-[18px] w-[18px] items-center justify-center rounded-full text-white ${s === "ready" ? "bg-emerald-600" : "bg-rose-600"}`}>
                {s === "ready" ? <Check className="h-3 w-3" strokeWidth={3.5} /> : <Wrench className="h-2.5 w-2.5" strokeWidth={3} />}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
}
