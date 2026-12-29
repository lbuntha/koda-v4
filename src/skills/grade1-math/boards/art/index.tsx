import React from "react";
import { ArrowRight } from "lucide-react";
import { Picture } from "../../../kit/early/Picture";
import type { Art, Line, Row } from "../../internal/question";
import { model } from "../../internal/tens";
import { tx } from "../../internal/i18n";
import { Model } from "../models";
import { BalanceArt, BarsArt, CalendarArt, ChartArt, ClockArt, JarsArt, LetterArt, LineArt, Note, RulerArt, ShopArt, StringArt, TallyArt, UnitsArt } from "./measures";
import { FILL, PartsArt, Shape } from "./shapes";

const span = (n: number) => Array.from({ length: n }, (_, i) => i);
export const said = (line: Line): string => tx(line.key, line.vars);

/** A few of one thing, close enough to count. */
const Group: React.FC<{ row: Row; out?: number; small?: boolean }> = ({ row: { name, count }, out = 0, small }) => (
  <span className="grid justify-center gap-1 rounded-2xl bg-white/70 p-2 dark:bg-white/10" style={{ gridTemplateColumns: `repeat(${Math.min(5, count)}, auto)` }} data-group={count}>
    {span(count).map((i) => (
      <span key={i} className="relative block">
        <Picture name={name} className={`${small ? "size-6" : "size-9"} object-contain ${i >= count - out ? "opacity-45" : ""}`} />
        {i >= count - out && <svg viewBox="0 0 36 36" className="absolute inset-0" aria-hidden="true" data-out=""><path d="M5 5L31 31M31 5L5 31" stroke={FILL.red} strokeWidth={4} strokeLinecap="round" /></svg>}
      </span>
    ))}
  </span>
);

/** Things lying about: a loose grid, each one nudged, so none hides another. */
const Scatter: React.FC<{ things: string[]; seed: number }> = ({ things, seed }) => {
  const columns = things.length > 12 ? 6 : things.length > 6 ? 5 : 4;
  const nudge = (i: number, by: number) => (((seed * (i + 3) * by) % 13) - 6) * 0.9;
  return (
    <div className="grid w-full place-items-center gap-y-2" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }} data-scatter={things.length}>
      {things.map((name, i) => <span key={i} style={{ transform: `translate(${nudge(i, 7)}px, ${nudge(i, 5) * 0.6}px)` }}><Picture name={name} className="size-10 object-contain" /></span>)}
    </div>
  );
};

/** Rows matched one to one, so the difference can be seen. */
export const MatchedRow: React.FC<Row> = ({ name, count }) => (
  <span className="grid w-full gap-1" style={{ gridTemplateColumns: `repeat(${count > 10 ? 15 : 10}, minmax(0, 1fr))` }} data-row={count}>
    {span(count).map((i) => <Picture key={i} name={name} className="aspect-square w-full object-contain" />)}
  </span>
);

const Frames: React.FC<{ first: number; then: number }> = ({ first, then }) => (
  <div className="flex w-full flex-wrap justify-center gap-3">
    {span(first + then > 10 ? 2 : 1).map((f) => (
      <span key={f} className="grid w-40 grid-cols-5 gap-1 rounded-xl border-2 border-slate-500 bg-white p-1.5">
        {span(10).map((c) => {
          const i = f * 10 + c;
          return <span key={c} className="aspect-square rounded-full border-2 border-slate-300" data-dot={i < first ? "first" : i < first + then ? "then" : undefined} style={i < first + then ? { background: i < first ? FILL.purple : FILL.red, borderColor: "transparent" } : undefined} />;
        })}
      </span>
    ))}
  </div>
);

export const Tokens: React.FC<{ art: Extract<Art, { is: "pattern" }>; small?: boolean }> = ({ art: { tokens }, small }) => (
  <span className="flex flex-wrap justify-center gap-1">
    {tokens.map((t, i) => t
      ? <Shape key={i} token={t} className={small ? "size-8" : "size-10"} />
      : <span key={i} className={`grid ${small ? "size-8" : "size-10"} place-items-center rounded-lg border-2 border-dashed border-violet-600 text-xl font-extrabold text-ink`}>?</span>)}
  </span>
);

const Venn: React.FC<{ art: Extract<Art, { is: "venn" }> }> = ({ art: { paint, shape } }) => (
  <svg viewBox="0 0 220 130" className="w-full max-w-xs" role="img" aria-label={tx("venn")}>
    <circle cx={80} cy={65} r={58} fill={FILL[paint]} fillOpacity={0.16} stroke={FILL[paint]} strokeWidth={4} />
    <circle cx={140} cy={65} r={58} fill="#64748b" fillOpacity={0.14} stroke="#64748b" strokeWidth={4} />
    {/* One circle is for a colour, the other for a shape. */}
    <path d="M30 65q10-22 22 0t22 0" fill="none" stroke={FILL[paint]} strokeWidth={13} strokeLinecap="round" transform="translate(-6 0) scale(.95 1)" />
    <svg x={146} y={42} width={46} height={46} viewBox="0 0 100 100"><Shape plain token={{ shape, paint }} /></svg>
    <text x={110} y={76} textAnchor="middle" fontSize={34} fontWeight={800} className="fill-ink">?</text>
  </svg>
);

/** A graph of pictures, one row for each thing. */
export const GraphRow: React.FC<{ row: Row }> = ({ row: { name, count } }) => (
  <span className="flex min-h-10 min-w-0 items-center gap-0.5 border-l-4 border-slate-500 pl-2" data-bar={count}>
    {span(count).map((i) => <Picture key={i} name={name} className="size-8 min-w-0 shrink object-contain" />)}
  </span>
);

/** Any picture a question can show. `small` is for a choice on a card. */
export const ArtView: React.FC<{ art: Art; small?: boolean }> = ({ art, small }) => {
  switch (art.is) {
    case "text": return (
      <span className={`relative text-center font-extrabold tabular-nums text-ink ${small ? "text-2xl" : "text-4xl"}`}>
        {art.text}{art.off && <span className="absolute inset-x-0 top-1/2 h-1.5 -rotate-6 rounded-full bg-rose-600" />}
      </span>
    );
    case "words": return <span className="text-balance text-center text-lg font-bold text-ink">{said(art.line)}</span>;
    case "picture": return <Picture name={art.name} className={`object-contain ${small ? "size-16" : "size-28"}`} />;
    case "groups": return <div className="flex flex-wrap items-center justify-center gap-2">{art.groups.map((row, i) => <Group key={i} row={row} out={art.out} small={art.groups.length > 2} />)}</div>;
    case "scatter": return <Scatter things={art.things} seed={art.seed} />;
    case "rows": return <div className="flex w-full flex-col gap-3">{art.rows.map((row, i) => <MatchedRow key={i} {...row} />)}</div>;
    case "cover": return (
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Group row={{ name: art.name, count: art.shown }} />
        <span className="grid h-24 w-28 place-items-center rounded-2xl bg-violet-700 text-4xl font-extrabold text-white">?</span>
      </div>
    );
    case "model": return (
      <div className={`flex w-full items-start justify-center gap-3 ${art.numbers.length > 1 ? "" : "mx-auto max-w-xs"}`}>
        {art.numbers.map((n, i) => (
          <span key={i} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            {art.named && <span className="text-3xl font-extrabold tabular-nums text-ink">{n}</span>}
            <Model look="sticks" work={model(Math.floor(n / 10), n % 10)} />
          </span>
        ))}
      </div>
    );
    case "frames": return <Frames first={art.first} then={art.then} />;
    case "line": return <LineArt art={art} />;
    case "chart": return <ChartArt hide={art.hide} />;
    case "bars": return <BarsArt art={art} />;
    case "units": return <UnitsArt art={art} />;
    case "ruler": return <RulerArt length={art.length} />;
    case "string": return <StringArt art={art} />;
    case "letter": return <LetterArt at={art.at} />;
    case "balance": return <BalanceArt art={art} />;
    case "jars": return <JarsArt cups={art.cups} />;
    case "clock": return <ClockArt minutes={art.minutes} className={small ? "size-24" : "size-40"} />;
    case "moment": return <span className="flex flex-col items-center gap-1"><Picture name={art.name} className="size-14 object-contain" /><span className="text-center text-sm font-bold text-ink">{said(art.line)}</span></span>;
    case "calendar": return <CalendarArt art={art} />;
    case "notes": return <div className="flex flex-wrap justify-center gap-2">{art.notes.map((n, i) => <Note key={i} value={n} />)}</div>;
    case "shop": return <ShopArt art={art} />;
    case "shapes": return <span className="flex items-center justify-center">{art.shapes.map((t, i) => <Shape key={i} token={t} className={small ? (art.shapes.length > 1 ? "size-12" : "size-16") : "size-32"} />)}</span>;
    case "tower": return <span className="flex flex-col-reverse items-center">{art.solids.map((name, i) => <Picture key={i} name={name} className="-mt-2 size-12 object-contain" />)}</span>;
    case "parts": return <PartsArt art={art} className={small ? "size-20" : "size-36"} />;
    case "pattern": return <Tokens art={art} small={small} />;
    case "venn": return <Venn art={art} />;
    case "tally": return <TallyArt count={art.count} />;
    case "graph": return (
      <div className="flex w-full flex-col gap-2">
        {art.rows.map((row) => <span key={row.name} className="flex items-center gap-2"><Picture name={row.name} className="size-10 shrink-0 object-contain" /><GraphRow row={row} /></span>)}
      </div>
    );
    case "change": return <span className="flex items-center gap-3 text-ink"><Picture name={art.from} className="size-16 object-contain" /><ArrowRight size={40} strokeWidth={3} aria-hidden="true" /><Picture name={art.to} className="size-16 object-contain" /></span>;
  }
};
