/**
 * Look at each letter being written, and say if it is right.
 *
 * The Studio has already test-written every step; whether the strokes go the
 * way they are taught is the one thing only a person can tell. So: one letter
 * at a time, written stroke by stroke over its printed form, and two buttons.
 */

import { useEffect, useRef, useState } from "react";
import { Check, Pencil, RotateCcw, Wrench } from "lucide-react";
import { useT } from "../../lib/i18n";
import { themeSystem } from "../../lib/themeSystem";
import { UIButton, UIProgressBar } from "../../components/ui";
import { strokePolyline } from "../geometry/bezier";
import { pointAt, polylineLength, track } from "../geometry/polyline";
import type { Point, TraceItem } from "../geometry/types";
import { dist } from "../geometry/vec";
import { looksRight, looksWrong, verdict } from "./autoTest";
import { TraceDrafts, type TraceDraft } from "./drafts";
import { FilmStrip } from "./FilmStrip";
import { nameOf, type Standing } from "./standing";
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
export function WrittenOrder({ item, className = "", slow = false }: { item: TraceItem; className?: string; slow?: boolean }) {
  let at = 0.2;
  const pace = slow ? 2.4 : 1;
  const strokes = [...item.strokes].sort((a, b) => a.order - b.order).map((s) => {
    const pts = strokePolyline(s, 1);
    const lasts = Math.max(0.25, (polylineLength(pts) / 1000) * PER_PAGE) * pace;
    const from = at;
    at += lasts + PAUSE * pace;
    return { s, pts, lasts, from };
  });
  const numbers = badges(strokes);
  const glyph = item.guide?.glyph;
  return (
    <svg viewBox="0 0 1000 1000" className={className} role="img" aria-label={nameOf(item)}>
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

const waiting = (d: TraceDraft) => verdict(d) === null;

/**
 * Walk through a set's letters. Each gets its own answer — right, or needs
 * fixing — and the next one comes; nothing approves many at once. `onEdit`
 * opens the editor, `onDone` is told when every letter has an answer.
 */
export function LetterCheck({ drafts, standing, onEdit, onDone }: { drafts: TraceDraft[]; standing(d: TraceDraft): Standing | null; onEdit(id: string): void; onDone(): void }) {
  const { t } = useT();
  const [id, setId] = useState(() => (drafts.find(waiting) ?? drafts[0])?.item.id);
  const [again, setAgain] = useState(0);
  const [slow, setSlow] = useState(false);
  const at = Math.max(0, drafts.findIndex((d) => d.item.id === id));
  const draft = drafts[at];

  const go = (to: number) => setId(drafts[(to + drafts.length) % drafts.length].item.id);
  const answer = (right: boolean) => {
    TraceDrafts.save(right ? looksRight(draft) : looksWrong(draft));
    const next = drafts.map((_, k) => (at + 1 + k) % drafts.length).find((k) => k !== at && waiting(drafts[k]));
    if (next === undefined) onDone();
    else go(next);
  };
  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  keys.current = (e) => {
    const el = e.target as HTMLElement | null;
    if (!draft || e.metaKey || e.ctrlKey || e.altKey || e.repeat || el?.closest?.("input, textarea, select, [role=dialog]")) return;
    // A focused button keeps Enter for itself.
    if (e.key === "Enter" && el?.closest?.("button, a")) return;
    const act = { Enter: () => answer(true), f: () => answer(false), ArrowRight: () => go(at + 1), ArrowLeft: () => go(at - 1) }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!act) return;
    e.preventDefault();
    act();
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e);
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  if (!draft) return null;

  const km = draft.item.script === "khmer" ? "km" : undefined;
  const said = verdict(draft);
  const printed = draft.item.guide?.glyph?.text || draft.item.title;
  return (
    <section className="flex flex-col gap-3" aria-label={t("traceStudio.written.title")}>
      <UIProgressBar value={drafts.filter((d) => !waiting(d)).length} max={drafts.length} />
      <FilmStrip drafts={drafts} current={draft.item.id} standing={standing} onPick={setId} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex flex-col gap-3">
          <WrittenOrder key={`${draft.item.id}-${again}-${slow}`} item={draft.item} slow={slow} className={`${themeSystem.card("default")} h-[46vh] w-full p-2 lg:h-[54vh]`} />
          <div className="grid grid-cols-2 gap-3">
            <UIButton size="lg" variant="secondary" aria-pressed={said === "wrong"} icon={<Wrench className="h-5 w-5" />} onClick={() => answer(false)}>{t("traceStudio.written.wrong")}</UIButton>
            <UIButton size="lg" variant="success" aria-pressed={said === "right"} icon={<Check className="h-5 w-5" />} onClick={() => answer(true)}>{t("traceStudio.written.right")}</UIButton>
          </div>
        </div>
        <div className="flex flex-col gap-3">
          <div className={themeSystem.card("default", "flex items-center justify-between gap-3 px-4 py-2 lg:flex-col lg:py-4")}>
            <span lang={km} className="text-5xl leading-[1.6] text-ink lg:text-8xl lg:leading-[1.5]">{printed}</span>
            <span className="text-right text-sm text-muted lg:text-center">{draft.item.title !== printed && <b className="block text-ink" lang={km}>{nameOf(draft.item)}</b>}{t("traceStudio.written.printed")}</span>
          </div>
          <div className={themeSystem.card("default", "flex flex-col gap-1.5 p-4 text-sm text-body")}>
            <p className="font-bold text-ink">{t("traceStudio.written.two")}</p>
            <p>{t("traceStudio.written.start")}</p>
            <p>{t("traceStudio.written.order")}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <UIButton size="sm" variant="secondary" icon={<RotateCcw className="h-4 w-4" />} onClick={() => setAgain((n) => n + 1)}>{t("traceStudio.written.again")}</UIButton>
            <UIButton size="sm" variant="secondary" aria-pressed={slow} onClick={() => setSlow(!slow)}>{t(slow ? "traceStudio.written.normal" : "traceStudio.written.slower")}</UIButton>
            <UIButton size="sm" variant="secondary" icon={<Pencil className="h-4 w-4" />} onClick={() => onEdit(draft.item.id)}>{t("traceStudio.written.fix")}</UIButton>
          </div>
          <p className="hidden text-sm text-muted lg:block">{t("traceStudio.written.keys")}</p>
        </div>
      </div>
    </section>
  );
}
