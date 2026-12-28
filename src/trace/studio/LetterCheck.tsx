/**
 * Look at each letter being written, and say if it is right.
 *
 * The Studio has already test-written every step; whether the strokes go the
 * way they are taught is the one thing only a person can tell. So: one letter
 * at a time, written stroke by stroke over its printed form, and two buttons.
 */

import { useState } from "react";
import { Check, ChevronLeft, ChevronRight, Pencil, RotateCcw } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIBadge, UIButton, UIProgressBar } from "../../components/ui";
import { strokePolyline } from "../geometry/bezier";
import { pointAt, polylineLength, track } from "../geometry/polyline";
import type { Point, TraceItem } from "../geometry/types";
import { dist } from "../geometry/vec";
import { looked, looksRight, needsLook } from "./autoTest";
import { TraceDrafts, type TraceDraft } from "./drafts";
import { IconButton } from "./ui";
import "./letterCheck.css";

/** Seconds to write a stroke across the whole page, and the pause between strokes. */
const PER_PAGE = 1.1;
const PAUSE = 0.35;

const BADGE = 34;

/** Where each stroke's number goes: at its start, or further along it when another number is already there. */
function badges(strokes: { pts: Point[] }[]): Point[] {
  const out: Point[] = [];
  for (const { pts } of strokes) {
    const line = track(pts);
    let at = pts[0];
    for (let s = 0; s <= line.length && out.some((b) => dist(b, at) < 2 * BADGE + 4); s += 10) at = pointAt(line, s);
    out.push(at);
  }
  return out;
}

/** The letter written over its printed form, one numbered stroke after another. */
export function WrittenOrder({ item, className = "" }: { item: TraceItem; className?: string }) {
  let at = 0.2;
  const strokes = [...item.strokes].sort((a, b) => a.order - b.order).map((s) => {
    const pts = strokePolyline(s, 1);
    const lasts = Math.max(0.25, (polylineLength(pts) / 1000) * PER_PAGE);
    const from = at;
    at += lasts + PAUSE;
    return { s, pts, lasts, from };
  });
  const numbers = badges(strokes);
  const glyph = item.guide?.glyph;
  return (
    <svg viewBox="0 0 1000 1000" className={className} role="img" aria-label={item.title}>
      {item.carrier && (
        <text x={item.carrier.box.x} y={item.carrier.box.y + item.carrier.box.h * 0.8} fontSize={item.carrier.box.h} className="fill-line" fontFamily='"Noto Sans Khmer", system-ui, sans-serif'>
          {item.carrier.text}
        </text>
      )}
      {glyph?.text && !glyph.hidden && (
        <text x={glyph.x} y={glyph.y} fontSize={glyph.size} textAnchor="middle" className="fill-line" fontFamily='"Noto Sans Khmer", system-ui, sans-serif'>
          {glyph.text}
        </text>
      )}
      {strokes.map(({ s, pts, lasts, from }) =>
        pts.length === 1 ? (
          <circle key={s.id} cx={pts[0].x} cy={pts[0].y} r={(s.radius ?? 20) + 6} className="trace-order-dot fill-indigo-600" style={{ animationDelay: `${from}s` }} />
        ) : (
          <polyline
            key={s.id}
            points={pts.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)}`).join(" ")}
            pathLength={1}
            fill="none"
            stroke="currentColor"
            strokeWidth={30}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="trace-order-line text-indigo-600 dark:text-indigo-400"
            style={{ animationDuration: `${lasts}s`, animationDelay: `${from}s` }}
          />
        ),
      )}
      {strokes.map(({ s }, i) => (
        <g key={s.id}>
          <circle cx={numbers[i].x} cy={numbers[i].y} r={BADGE} className="fill-emerald-600" />
          <text x={numbers[i].x} y={numbers[i].y + 15} fontSize={42} fontWeight={700} textAnchor="middle" className="fill-white">
            {s.order}
          </text>
        </g>
      ))}
    </svg>
  );
}

const waiting = (d: TraceDraft) => needsLook(d) && !looked(d);

/** Walk through a set's letters. `onFix` opens the editor on one that is wrong. */
export function LetterCheck({ drafts, onFix, onDone }: { drafts: TraceDraft[]; onFix(id: string): void; onDone(): void }) {
  const { t } = useT();
  const [at, setAt] = useState(() => Math.max(0, drafts.findIndex(waiting)));
  const [again, setAgain] = useState(0);
  const draft = drafts[Math.min(at, drafts.length - 1)];
  if (!draft) return null;
  const left = drafts.filter(waiting).length;
  const km = draft.item.script === "khmer" ? "km" : undefined;
  const go = (to: number) => setAt((to + drafts.length) % drafts.length);
  const right = () => {
    TraceDrafts.save(looksRight(draft));
    const next = [...drafts.keys()].map((k) => (at + 1 + k) % drafts.length).find((k) => k !== at && waiting(drafts[k]));
    if (next === undefined) onDone();
    else setAt(next);
  };

  return (
    <section className={themeSystem.card("default", "flex flex-col gap-4 p-4")} aria-label={t("traceStudio.written.title")}>
      <div className="flex flex-col gap-1.5 pr-10">
        <h3 className="font-semibold text-ink">{t("traceStudio.written.title")}</h3>
        <p className="text-sm text-muted">{t("traceStudio.written.intro")}</p>
      </div>
      <UIProgressBar value={drafts.length - left} max={drafts.length} />
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-3">
        <div className="flex w-full items-center justify-between gap-2">
          <IconButton label={t("traceStudio.written.previous")} onClick={() => go(at - 1)}><ChevronLeft className="h-5 w-5" /></IconButton>
          <span className="flex items-center gap-2 font-bold text-ink">
            <span lang={km}>{draft.item.title}</span>
            <span className="text-sm font-normal tabular-nums text-muted">{at + 1} / {drafts.length}</span>
            {!waiting(draft) && <UIBadge variant="success"><Check className="h-3.5 w-3.5" /></UIBadge>}
          </span>
          <IconButton label={t("traceStudio.written.next")} onClick={() => go(at + 1)}><ChevronRight className="h-5 w-5" /></IconButton>
        </div>
        <WrittenOrder key={`${draft.item.id}-${again}`} item={draft.item} className="aspect-square w-full max-w-xs rounded-2xl border border-line bg-surface" />
        <div className="flex flex-wrap justify-center gap-2">
          <UIButton variant="secondary" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setAgain((n) => n + 1)}>{t("traceStudio.written.again")}</UIButton>
          <UIButton variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => onFix(draft.item.id)}>{t("traceStudio.written.fix")}</UIButton>
          <UIButton icon={<Check className="h-4 w-4" />} onClick={right}>{t("traceStudio.written.right")}</UIButton>
        </div>
      </div>
    </section>
  );
}
