import React, { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { Press } from "../../early";
import { SceneView } from "../art/scenes";
import { MOVES } from "../answers";
import { kt, useSaid } from "../words";
import { edge, span, TRAY } from "./parts";
import type { ReplyProps } from "./types";

const PACE = 900;
/** Guess, run the test three times, see it happen, and only then say what it shows. */
export const Trial: React.FC<ReplyProps<"trial">> = ({ reply: { sides, unit, same }, made, live, solved, move }) => {
  const said = useSaid(), [guess, ran, answer] = made.list, [shown, show] = useState(ran ? 3 : 0);
  useEffect(() => {
    if (!ran) { show(0); return; }
    show((now) => now || 1);
    const later = [2, 3].map((n, i) => setTimeout(() => show((now) => Math.max(now, n)), PACE * (i + 1)));
    return () => later.forEach(clearTimeout);
  }, [ran]);
  const numbers = sides.flatMap((s) => s.results.map((r) => (typeof r === "number" ? r : 0))), most = Math.max(1, ...numbers);
  const step = !ran ? (guess < 0 ? "guess" : "run") : "decide", picked = ran ? answer : guess;
  const look = (i: number) => (picked === i ? (solved ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950" : "border-violet-600 bg-violet-50 dark:bg-violet-950") : "border-line bg-surface");
  const mine = (i: number) => ran > 0 && guess === i && <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-bold text-violet-900">{kt("trial.mine")}</span>;
  return (
    <div className="flex w-full flex-col gap-2">
      <p className="text-center text-base font-bold text-body" data-trial={step}>{kt(`trial.${step}`)}</p>
      <div className="grid grid-cols-2 gap-2">
        {sides.map(({ label, scene, results }, i) => {
          const now = shown ? results[shown - 1] : null;
          return (
            <Press key={i} name={`side-${i}`} label={`${"AB"[i]}: ${said(label)}${shown ? `. ${results.slice(0, shown).map((r) => (typeof r === "number" ? r : said({ key: r }))).join(", ")}${unit ? ` ${said(unit)}` : ""}` : ""}`} pressed={picked === i} onClick={() => move(MOVES.side(i))} disabled={!live}
              className={`flex min-w-0 flex-col items-center gap-1.5 border-4 p-1.5 ${look(i)}`}>
              <span className="flex min-h-10 items-center text-balance text-center text-base font-bold leading-tight text-ink">{said(label)}</span>
              <SceneView scene={scene} n={now === null ? null : typeof now === "number" ? now : 1} part={typeof now === "number" ? now / most : 1} />
              {ran > 0 && (typeof results[0] === "number"
                ? <span className="grid w-full grid-cols-3 gap-1">{span(3).map((r) => <span key={r} className="rounded-lg bg-sky-100 py-1 text-lg font-extrabold tabular-nums text-slate-900">{r < shown ? results[r] : " "}</span>)}</span>
                : <span className="text-base font-extrabold text-ink">{now === null ? " " : said({ key: String(now) })}</span>)}
              {mine(i)}
            </Press>
          );
        })}
      </div>
      {ran > 0 && unit && <p className="text-center text-sm font-bold text-body">{kt("trial.three")} {said(unit)}</p>}
      <Press name="side-2" pressed={picked === 2} onClick={() => move(MOVES.side(2))} disabled={!live} className={`flex items-center justify-center gap-2 border-4 px-3 text-base font-bold text-ink ${look(2)}`}>{said(same)}{mine(2)}</Press>
      {!ran && <Press name="run" onClick={() => move(MOVES.run)} disabled={!live || guess < 0} className={`flex items-center justify-center gap-2 border-4 border-violet-700 bg-violet-700 text-lg font-bold text-white ${guess < 0 ? "opacity-40" : ""}`}><Play size={20} fill="currentColor" aria-hidden="true" />{kt("trial.go")}</Press>}
    </div>
  );
};

/** One point over each time, then the line that joins them. */
export const Plot: React.FC<ReplyProps<"plot">> = ({ reply: { want, by, rows, up, along }, made, live, solved, move }) => {
  const said = useSaid(), cols = want.length, points = made.list.flatMap((r, c) => (r < 0 ? [] : [[c + 0.5, rows - r + 0.5]]));
  return (
    <div className={`${TRAY} ${edge(solved)} !p-2 text-sm font-bold text-ink`}>
      <span className="pl-1">{said(up)}</span>
      <div className="grid grid-cols-[2.2rem_1fr]">
        <span className="grid" style={{ gridTemplateRows: `repeat(${rows + 1}, 2.75rem)` }}>{span(rows + 1).map((i) => <span key={i} className="grid place-items-center tabular-nums">{(rows - i) * by}</span>)}</span>
        <span className="relative grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows + 1}, 2.75rem)` }}>
          {span(rows + 1).flatMap((i) => span(cols).map((c) => {
            const r = rows - i, on = made.list[c] === r;
            return <button key={`${i}-${c}`} type="button" data-early={`spot-${c}-${r}`} aria-pressed={on} aria-label={kt("trial.spot", { x: c + 1, y: r * by })} onClick={() => move(MOVES.part(c, r))} disabled={!live}
              className="relative grid touch-manipulation place-items-center border border-slate-300 bg-white focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600 dark:border-slate-600 dark:bg-slate-900"><span className={`size-5 rounded-full ${on ? (solved ? "bg-emerald-500" : "bg-violet-700") : "border-2 border-slate-300 dark:border-slate-600"}`} /></button>;
          }))}
          <svg viewBox={`0 0 ${cols} ${rows + 1}`} preserveAspectRatio="none" className="pointer-events-none absolute inset-0 size-full"><polyline points={points.join(" ")} fill="none" stroke={solved ? FILL_DONE : "#7c3aed"} strokeWidth={4} vectorEffect="non-scaling-stroke" /></svg>
        </span>
        <span /><span className="grid text-center tabular-nums" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>{span(cols).map((c) => <span key={c}>{c + 1}</span>)}</span>
      </div>
      <p className="text-center">{said(along)}</p>
    </div>
  );
};
const FILL_DONE = "#10b981";
