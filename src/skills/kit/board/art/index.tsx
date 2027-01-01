import React from "react";
import { MoveRight } from "lucide-react";
import { PartsArt } from "../../early/drawn/shapes";
import { Picture } from "../../early/Picture";
import type { Art, Card } from "../question";
import { inWords, toKhmer } from "../numerals";
import { StreetsArt, WorldMap } from "../maps";
import { kt, useSaid } from "../words";
import { Blocks } from "./blocks";
import { ChartArt, TableArt } from "./charts";
import { NumberLine, TapeArt, WholeArt } from "./lines";
import { ReceiptArt, BillArt, CalendarArt, ClockArt, Dial, Jug, Note } from "./measures";
import { Maths } from "../maths";
import { FigureArt, GaugeArt, ModelArt, NetArt, ShapesArt, StripsArt, TalliesArt, TimetableArt } from "./more";
import { BedsArt, ChainsArt, ColumnsArt, HeightsArt, RaceArt, RangesArt, ReportArt, ThermometerArt } from "./records";
import { GridArt, PolyArt, TilesArt } from "./shapes";

const span = (n: number) => Array.from({ length: n }, (_, i) => i);

/** A few of one thing in its own box. */
export const Group: React.FC<{ name: string; count: number; small?: boolean }> = ({ name, count, small }) => (
  <span className="grid justify-center gap-0.5 rounded-2xl bg-white/80 p-1.5 dark:bg-white/10" style={{ gridTemplateColumns: `repeat(${count > 6 ? 4 : count > 4 ? 3 : 2}, auto)` }} data-group={count}>
    {span(count).map((i) => <Picture key={i} name={name} className={`${small ? "size-5" : "size-6"} object-contain`} />)}
  </span>
);
/** Rows and columns; `split` leaves a space after that many columns. */
export const ArrayArt: React.FC<{ name: string; rows: number; cols: number; split?: number }> = ({ name, rows, cols, split }) => (
  <span className="flex flex-col items-center gap-1" role="img" aria-label={kt("array")} data-array={`${rows}x${cols}`}>
    {span(rows).map((r) => (
      <span key={r} className="flex gap-1">{span(cols).map((c) => <Picture key={c} name={name} className={`${cols > 8 ? "size-6" : "size-7"} object-contain ${split === c ? "ml-5" : ""}`} />)}</span>
    ))}
  </span>
);

const CardArt: React.FC<{ card: Card; small?: boolean }> = ({ card: { name, label, line }, small }) => {
  const said = useSaid();
  return (
  <span className="flex min-w-0 flex-col items-center gap-0.5">
    {name && <Picture name={name} className={`${small ? "size-11" : "size-16"} object-contain`} />}
    {label && <span className={`whitespace-nowrap font-extrabold tabular-nums text-ink ${small ? "text-lg" : "text-2xl"}`}><Maths text={label} /></span>}
    {line && <span className="text-center text-sm font-bold leading-snug text-ink">{said(line)}</span>}
  </span>
  );
};
const Sign: React.FC<{ sign: string }> = ({ sign }) => (sign === ">" ? <MoveRight size={26} strokeWidth={3} className="shrink-0 text-violet-700 dark:text-violet-300" aria-hidden="true" /> : <span className="text-3xl font-extrabold text-ink">{sign}</span>);

/** Two bars from the same edge. */
const Gap: React.FC<{ rows: Extract<Art, { is: "gap" }>["rows"] }> = ({ rows }) => {
  const most = Math.max(...rows.map((r) => r.n));
  return (
    <div className="flex w-full flex-col gap-2" role="img" aria-label={kt("gap")}>
      {rows.map((r, i) => (
        <span key={i} className="flex items-center gap-2">
          {r.name && <Picture name={r.name} className="size-11 shrink-0 object-contain" />}
          <span className="block flex-1"><span className={`grid h-11 place-items-center rounded-r-xl text-xl font-extrabold tabular-nums text-white ${i ? "bg-sky-700" : "bg-violet-700"}`} style={{ width: `${(r.n / most) * 100}%` }}>{r.label ?? r.n}</span></span>
        </span>
      ))}
    </div>
  );
};

const Frames: React.FC<{ first: number; then: number }> = ({ first, then }) => (
  <div className="flex w-full flex-wrap justify-center gap-3" role="img" aria-label={kt("frames")}>
    {span(first + then > 10 ? 2 : 1).map((f) => <Frame key={f} dots={span(10).map((c) => { const i = f * 10 + c; return i < first ? 1 : i < first + then ? 2 : 0; })} />)}
  </div>
);
/** Ten places; each is empty, the first colour or the second. */
export const Frame: React.FC<{ dots: number[] }> = ({ dots }) => (
  <span className="grid w-40 grid-cols-5 gap-1 rounded-xl border-2 border-slate-500 bg-white p-1.5" data-frame={dots.filter(Boolean).length}>
    {dots.map((d, i) => <span key={i} className={`aspect-square rounded-full border-2 ${d === 1 ? "border-violet-900 bg-gradient-to-br from-violet-300 to-violet-700" : d === 2 ? "border-rose-900 bg-gradient-to-br from-rose-300 to-rose-600" : "border-slate-300"}`} />)}
  </span>
);

const Scatter: React.FC<{ things: string[]; seed: number }> = ({ things, seed }) => {
  const nudge = (i: number, by: number) => (((seed * (i + 3) * by) % 13) - 6) * 0.8;
  return (
    <div className="grid w-full place-items-center gap-y-1.5" style={{ gridTemplateColumns: `repeat(${things.length > 14 ? 7 : 6}, minmax(0, 1fr))` }} data-scatter={things.length}>
      {things.map((name, i) => <span key={i} style={{ transform: `translate(${nudge(i, 7)}px, ${nudge(i, 5) * 0.6}px)` }}><Picture name={name} className="size-9 object-contain" /></span>)}
    </div>
  );
};

/** Any picture a question can show. `small` is for a choice on a card. */
export const ArtView: React.FC<{ art: Art; small?: boolean }> = ({ art, small }) => {
  const said = useSaid();
  switch (art.is) {
    case "text": return (
      <span className={`relative text-center font-extrabold tabular-nums text-ink ${small ? "text-2xl" : art.text.length > 12 ? "text-3xl" : "text-4xl"}`}>
        <Maths text={art.text} />{art.off && <span className="absolute inset-x-0 top-1/2 h-1.5 -rotate-3 rounded-full bg-rose-600" />}
      </span>
    );
    case "words": return <span className={`text-balance text-center font-bold text-ink ${small ? "text-lg" : "text-xl"}`}><Maths text={said(art.line)} /></span>;
    case "numeral": return <span className={`text-balance text-center font-extrabold text-ink ${art.as === "khmer" ? "text-5xl leading-relaxed" : small ? "text-lg leading-relaxed" : "text-2xl leading-relaxed"}`}>{art.as === "khmer" ? toKhmer(art.n) : inWords(art.n)}{art.riel && ` ${kt("rielWord")}`}</span>;
    case "picture": return <Picture name={art.name} className={`object-contain ${small ? "size-16" : "size-28"}`} />;
    case "cards": return (
      <div className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-1">
        {art.cards.map((card, i) => <React.Fragment key={i}>{i > 0 && art.signs?.[i - 1] && <Sign sign={art.signs[i - 1]} />}<CardArt card={card} small={small || art.cards.length > 3} /></React.Fragment>)}
      </div>
    );
    case "blocks": return <div className="flex w-full flex-wrap items-end justify-center gap-6">{art.sets.map((set, i) => <Blocks key={i} places={set} unit={art.sets.length > 1 ? 3 : 3.8} label={kt("blocks")} />)}</div>;
    case "frames": return <Frames first={art.first} then={art.then} />;
    case "streets": return <StreetsArt art={art} />;
    case "atlas": return <WorldMap {...art} />;
    case "line": return <NumberLine {...art} />;
    case "groups": return <div className="flex flex-wrap justify-center gap-2">{art.counts.map((count, i) => <Group key={i} name={art.name} count={count} small={small} />)}</div>;
    case "array": return <ArrayArt {...art} />;
    case "whole": return <WholeArt {...art} />;
    case "gap": return <Gap rows={art.rows} />;
    case "notes": return <div className="flex flex-wrap justify-center gap-2">{art.notes.map((n, i) => <Note key={i} value={n} />)}</div>;
    case "bill": return <BillArt art={art} />;
    case "report": return <ReportArt art={art} />;
    case "race": return <RaceArt art={art} />;
    case "columns": return <ColumnsArt art={art} />;
    case "ranges": return <RangesArt art={art} />;
    case "heights": return <HeightsArt art={art} />;
    case "chains": return <ChainsArt art={art} />;
    case "beds": return <BedsArt art={art} />;
    case "thermometer": return <ThermometerArt at={art.at} max={art.max} />;
    case "strips": return <StripsArt art={art} />;
    case "model": return <ModelArt art={art} />;
    case "figure": return <FigureArt art={art} small={small} />;
    case "net": return <NetArt art={art} />;
    case "shapes": return <ShapesArt art={art} small={small} />;
    case "timetable": return <TimetableArt art={art} />;
    case "gauge": return <GaugeArt art={art} />;
    case "tallies": return <TalliesArt art={art} />;
    case "receipt": return <ReceiptArt art={art} />;
    case "clues": return <ol className="flex w-full flex-col gap-1.5">{art.lines.map((line, i) => <li key={i} className="rounded-xl bg-white px-3 py-2 text-center text-lg font-bold text-slate-900">{said(line)}</li>)}</ol>;
    case "sum": return <WrittenSum {...art} />;
    case "dial": return <Dial kg={art.kg} max={art.max} />;
    case "jug": return <Jug halves={art.halves} max={art.max} />;
    case "both": return <div className="flex items-end justify-center gap-4"><Dial kg={art.kg} max={6} /><Jug halves={art.halves} max={3} className="h-36" /></div>;
    case "clock": return <ClockArt minutes={art.minutes} hourAt={art.hourAt} className={small ? "size-24" : "size-44"} />;
    case "clocks": return <div className="flex items-center justify-center gap-2"><ClockArt minutes={art.from} className="size-32" /><Sign sign=">" /><ClockArt minutes={art.to} className="size-32" /></div>;
    case "calendar": return <CalendarArt art={art} />;
    case "tape": return <TapeArt art={art} />;
    case "poly": return <PolyArt art={art} className={small ? "size-16" : "size-32"} />;
    case "parts": return <PartsArt art={art} className={small ? "size-20" : "size-36"} />;
    case "grids": return <div className="flex w-full flex-wrap items-center justify-center gap-4">{art.sizes.map(([cols, rows], i) => <span key={i} className="flex min-w-0 flex-1 justify-center"><GridArt cols={cols} rows={rows} bite={art.bite} edge={art.edge} /></span>)}</div>;
    case "tiles": return <TilesArt art={art} />;
    case "chart": return <ChartArt art={art} />;
    case "table": return <TableArt names={art.names} counts={art.counts} />;
    case "scatter": return <Scatter things={art.things} seed={art.seed} />;
    case "claim": return (
      <div className="flex w-full flex-col gap-3">
        <ChartArt art={art.chart} />
        <p className="flex flex-wrap items-center justify-center gap-2 rounded-2xl bg-white p-2 text-center text-base font-bold text-slate-900">
          <Picture name={art.a} className="size-9 object-contain" />{said(art.line)}{art.b && <Picture name={art.b} className="size-9 object-contain" />}
        </p>
      </div>
    );
  }
};

/** A sum set out in columns. `shift` moves the second number to the left, which is the usual mistake. */
export const WrittenSum: React.FC<{ a: number; b: number; op: "+" | "−" | "×"; shift?: number }> = ({ a, b, op, shift = 0 }) => {
  const width = Math.max(3, String(a).length, String(b).length + shift);
  const row = (n: number, by = 0) => <span className="grid" style={{ gridTemplateColumns: `repeat(${width}, auto)` }}>{span(width).map((i) => { const at = String(n).padStart(width - by, " ").padEnd(width, " "); return <span key={i} className="w-7 text-center">{at[i]?.trim() || " "}</span>; })}</span>;
  return (
    <span className="inline-flex items-end gap-1 text-3xl font-extrabold tabular-nums text-ink" data-sum={`${a}${op}${b}`} data-shift={shift}>
      <span>{op}</span><span className="flex flex-col border-b-4 border-ink pb-1">{row(a)}{row(b, shift)}</span>
    </span>
  );
};
