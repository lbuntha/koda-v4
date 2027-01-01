import React from "react";
import { ChevronLeft, ChevronRight, Minus, Plus, RotateCw, Scissors } from "lucide-react";
import { Press, QUIET } from "../../early";
import { FILL } from "../../early/drawn/shapes";
import { Picture } from "../../early/Picture";
import { ChartKey, ChartRow } from "../art/charts";
import { DrawnLine, NumberLine, Seats } from "../art/lines";
import { ClockArt } from "../art/measures";
import { Strip } from "../art/more";
import { EDGE } from "../art/shapes";
import { MOVES } from "../answers";
import { dotAt, DOTS, edgesOf, PUZZLES, squaresOf } from "../geometry";
import { timeText } from "../question";
import { kt } from "../words";
import { edge, span, TRAY } from "./parts";
import type { ReplyProps } from "./types";

/** Move the flag along, or the pencil, one tick or a whole row at a time. */
export const Mark: React.FC<ReplyProps<"mark">> = ({ reply, made, live, solved, move }) => {
  const { from, to, by, named, look, whole, years } = reply, at = made.list[0], here = at ?? from;
  const go = (step: number) => () => move(() => { const next = here + step; return next < from || next > to ? null : { ...made, list: [next] }; });
  const jump = look === "seats" ? 10 : 0;
  const button = (name: string, step: number, child: React.ReactNode, label: string) => <Press key={name} name={name} label={label} onClick={go(step)} disabled={!live} className={`grid min-w-14 place-items-center px-3 text-base font-bold ${QUIET}`}>{child}</Press>;
  return (
    <div className="flex w-full flex-col items-center gap-3" data-at={here}>
      <div className={`${TRAY} ${edge(solved)}`}>
        {look === "seats" ? <Seats seats={to} at={here} /> : look === "ruler" ? <DrawnLine long={to} to={here} /> : look === "strip" ? <Strip parts={to} shaded={here} /> : <NumberLine from={from} to={to} by={by} named={named} flag={here} whole={whole} years={years} />}
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {jump > 0 && button("row-back", -jump, "− 10", kt("back", { n: jump }))}
        {button("back", -by, <ChevronLeft size={28} strokeWidth={3} aria-hidden="true" />, kt("back", { n: by }))}
        {button("on", by, <ChevronRight size={28} strokeWidth={3} aria-hidden="true" />, kt("on", { n: by }))}
        {jump > 0 && button("row-on", jump, "+ 10", kt("on", { n: jump }))}
      </div>
    </div>
  );
};

/** Move the hands: they turn together, as on a real clock. */
export const SetClock: React.FC<ReplyProps<"clock">> = ({ reply: { steps }, made, live, solved, move }) => {
  const words = (by: number) => kt(by === 60 ? "hourStep" : by === 30 ? "halfStep" : by === 1 ? "minuteStep" : "minutesStep", { n: by });
  const button = (name: string, by: number, label: string) => <Press key={name} name={name} label={label} onClick={() => move(MOVES.turnClock(by))} disabled={!live} className={`px-2 text-base font-bold ${QUIET}`}>{label}</Press>;
  const last = steps[steps.length - 1]; // the smallest step also goes back
  return (
    <div className="flex w-full flex-col items-center gap-3" data-time={timeText(made.list[0])}>
      <span className={`rounded-full border-4 p-1 ${solved ? "border-emerald-500" : "border-transparent"}`}><ClockArt minutes={made.list[0]} className="size-52" /></span>
      <div className="grid w-full auto-cols-fr grid-flow-col gap-2">{button("off", -last, `− ${words(last)}`)}{steps.map((by) => button(`on-${by}`, by, `+ ${words(by)}`))}</div>
    </div>
  );
};

/** A chart to fill, a row at a time. */
export const MakeChart: React.FC<ReplyProps<"chart">> = ({ reply: { names, each, look, half }, made, live, solved, move }) => (
  <div className={`${TRAY} ${edge(solved)} flex flex-col gap-2`}>
    {look === "pictures" && <ChartKey name={names[0]} each={each} />}
    {names.map((name, i) => (
      <div key={name} className="flex items-center gap-1.5">
        <Picture name={name} className="size-9 shrink-0 object-contain" /><ChartRow name={name} count={made.list[i]} look={look} at={i} />
        <Press name={`less-${i}`} label={kt("oneLess")} onClick={() => move(MOVES.by(i, -1, 15))} disabled={!live} className={`grid w-12 shrink-0 place-items-center ${QUIET}`}><Minus size={22} strokeWidth={3} aria-hidden="true" /></Press>
        <Press name={`more-${i}`} label={kt("oneMore")} onClick={() => move(MOVES.by(i, 1, look === "tally" ? 15 : 10))} disabled={!live} className={`grid w-12 shrink-0 place-items-center ${QUIET}`}><Plus size={22} strokeWidth={3} aria-hidden="true" /></Press>
        {half && <Press name={`half-${i}`} label={kt("half")} onClick={() => move(MOVES.by(i, 0.5, 10))} disabled={!live} className={`grid w-12 shrink-0 place-items-center text-xl font-bold ${QUIET}`}>½</Press>}
      </div>
    ))}
  </div>
);

/** A strip to cut. The marks are all the same distance apart; where to cut is the child's to find. */
export const CutStrip: React.FC<ReplyProps<"cut">> = ({ reply: { width, look }, made, live, solved, move }) => {
  const at = [0, ...[...made.list].sort((a, b) => a - b), width], unit = 100 / width;
  return (
    <div className={`${TRAY} ${edge(solved)} flex flex-col gap-1`}>
      <span className="flex h-24 w-full gap-1.5" data-cuts={made.list.length}>
        {at.slice(1).map((stop, i) => (
          <span key={i} className="h-full rounded-md border-2 transition-[flex] duration-200" data-piece={stop - at[i]}
            style={{ flex: stop - at[i], borderColor: EDGE[look], background: `linear-gradient(180deg, rgba(255,255,255,.45), rgba(255,255,255,0) 45%, rgba(15,23,42,.25)), repeating-linear-gradient(90deg, transparent 0 calc(${100 / (stop - at[i])}% - 1px), rgba(255,255,255,.65) calc(${100 / (stop - at[i])}% - 1px) ${100 / (stop - at[i])}%), ${FILL[look]}` }} />
        ))}
      </span>
      <span className="relative block h-12 w-full">
        {span(width - 1).map((i) => {
          const on = made.list.includes(i + 1);
          return (
            <button key={i} type="button" data-early={`cut-${i + 1}`} aria-pressed={on} aria-label={kt("cutAt", { n: i + 1 })} onClick={() => move(MOVES.toggle(i + 1))} disabled={!live}
              className="absolute top-0 grid h-12 -translate-x-1/2 touch-manipulation place-items-center rounded-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" style={{ left: `${(i + 1) * unit}%`, width: `${Math.min(unit, 16)}%` }}>
              <Scissors size={20} strokeWidth={2.6} className={`-rotate-90 ${on ? "text-rose-600 dark:text-rose-400" : "text-slate-500 dark:text-slate-400"}`} aria-hidden="true" />
            </button>
          );
        })}
      </span>
    </div>
  );
};

const COLOURS = ["#ffffff", FILL.purple, FILL.blue, FILL.red, FILL.green];
/** Tap a square to colour it; each tap is the next colour. */
export const Paint: React.FC<ReplyProps<"paint">> = ({ reply: { cols, rows, colours }, made, live, solved, move }) => (
  <div className={`${TRAY} ${edge(solved)} grid place-items-center`}>
    <span className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, ${cols > 5 ? 44 : 52}px)` }}>
      {span(cols * rows).map((i) => (
        <button key={i} type="button" data-early={`square-${i}`} data-colour={made.list[i]} aria-label={kt("square", { n: i + 1, colour: made.list[i] })} onClick={() => move(MOVES.paint(i, colours))} disabled={!live}
          className="aspect-square touch-manipulation rounded-md border-2 border-slate-500 focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" style={{ background: COLOURS[made.list[i]] }} />
      ))}
    </span>
  </div>
);

/** Dots to join. The last side closes by itself. */
export const Dots: React.FC<ReplyProps<"dots">> = ({ reply: { begin, board = DOTS, legs }, made, live, solved, move }) => {
  const corners = legs ? 3 : 4, size = board * 60, at = (i: number) => dotAt(i, board).map((v) => 30 + v * 60), path = made.list.map((i) => at(i).join(",")).join(" ");
  return (
    <div className={`${TRAY} ${edge(solved)} grid place-items-center`}>
      <span className="relative block" style={{ width: size, height: size }}>
        <svg viewBox={`0 0 ${size} ${size}`} className="absolute inset-0" aria-hidden="true">
          {made.list.length === corners ? <polygon points={path} fill={FILL.purple} fillOpacity={0.25} stroke={FILL.purple} strokeWidth={5} strokeLinejoin="round" /> : <polyline points={path} fill="none" stroke={FILL.purple} strokeWidth={5} strokeLinecap="round" />}
        </svg>
        {span(board * board).map((i) => {
          const [x, y] = at(i), on = made.list.includes(i);
          return (
            <button key={i} type="button" data-early={`dot-${i}`} aria-pressed={on} aria-label={kt("dot", { row: dotAt(i, board)[1] + 1, n: dotAt(i, board)[0] + 1 })} onClick={() => move(MOVES.dot(i, begin.length, corners))} disabled={!live}
              className="absolute grid size-14 -translate-x-1/2 -translate-y-1/2 touch-manipulation place-items-center rounded-full focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" style={{ left: x, top: y }}>
              <span className={`rounded-full ${on ? "size-5 bg-violet-700 dark:bg-violet-300" : "size-3.5 bg-slate-500"}`} />
            </button>
          );
        })}
      </span>
    </div>
  );
};

/** A figure whose every edge can be tapped. */
export const Edges: React.FC<ReplyProps<"edges">> = ({ reply: { cols, rows, bite }, made, live, solved, move }) => (
  <div className={`${TRAY} ${edge(solved)} grid place-items-center`}>
    <svg viewBox={`-0.3 -0.3 ${cols + 0.6} ${rows + 0.6}`} style={{ width: Math.min(320, cols * 68), maxWidth: "100%" }}>
      {squaresOf(cols, rows, bite).map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#7dd3fc" />)}
      {edgesOf(cols, rows, bite).map(({ id, a, b }, i) => {
        const on = made.list.includes(i), tap = () => live && move(MOVES.toggle(i));
        return (
          <g key={id} role="button" tabIndex={live ? 0 : -1} aria-pressed={on} aria-label={kt("side", { n: i + 1 })} data-early={`edge-${i}`} onClick={tap} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(); } }} className="cursor-pointer touch-manipulation focus:outline-none">
            <path d={`M${a}L${b}`} stroke={on ? FILL.red : "#0369a1"} strokeWidth={on ? 0.14 : 0.06} strokeLinecap="round" />
            {/* A finger is wider than a line. */}
            <path d={`M${a}L${b}`} stroke="transparent" strokeWidth={0.5} pointerEvents="stroke" />
          </g>
        );
      })}
    </svg>
  </div>
);

/** Turn a piece until the two of them fill the shape. */
export const TurnPiece: React.FC<ReplyProps<"turn">> = ({ reply: { puzzle }, made, live, solved, move }) => {
  const { whole, stays, piece, spin } = PUZZLES[puzzle], quarter = made.list[0];
  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div className={`${TRAY} ${edge(solved)} grid place-items-center overflow-hidden`} data-quarter={quarter}>
        <svg viewBox="-1 -0.9 6 5.8" className="h-52" role="img" aria-label={kt("puzzle", { n: quarter })}>
          <polygon points={whole} fill="#fff" stroke="#475569" strokeWidth={0.07} strokeDasharray="0.2 0.14" />
          <polygon points={stays} fill={FILL.purple} stroke={EDGE.purple} strokeWidth={0.05} strokeLinejoin="round" />
          <g transform={`rotate(${quarter * 90} ${spin[0]} ${spin[1]})`}><polygon points={piece} fill={FILL.red} fillOpacity={0.88} stroke={EDGE.red} strokeWidth={0.05} strokeLinejoin="round" /></g>
        </svg>
      </div>
      <Press name="turn" onClick={() => move((m) => ({ ...m, list: [(m.list[0] + 1) % 4] }))} disabled={!live} className="flex items-center gap-2 bg-violet-700 px-5 text-base font-bold text-white disabled:opacity-40"><RotateCw size={22} aria-hidden="true" />{kt("turnIt")}</Press>
    </div>
  );
};
