import React from "react";
import { FILL } from "../../early/drawn/shapes";
import { Picture } from "../../early/Picture";
import type { Art, Look } from "../question";
import { kt } from "../words";

const span = (n: number) => Array.from({ length: n }, (_, i) => i);
const PAINTS = [FILL.purple, FILL.blue, FILL.green, FILL.red];

/** Marks in fives, the fifth across the other four. */
export const Tally: React.FC<{ count: number }> = ({ count }) => (
  <span className="flex flex-wrap items-center gap-2 text-ink" data-tally={count}>
    {span(Math.ceil(count / 5)).map((g) => {
      const n = Math.min(5, count - g * 5);
      return (
        <svg key={g} viewBox="0 0 50 46" className="h-8 w-9" aria-hidden="true">
          {span(Math.min(4, n)).map((i) => <path key={i} d={`M${8 + i * 11} 4V42`} stroke="currentColor" strokeWidth={5} strokeLinecap="round" />)}
          {n === 5 && <path d="M2 36L48 10" stroke={FILL.red} strokeWidth={5} strokeLinecap="round" />}
        </svg>
      );
    })}
  </span>
);

/** One row of a chart: `count` marks, pictures or squares of a bar. */
export const ChartRow: React.FC<{ name: string; count: number; look: Look; at: number }> = ({ name, count, look, at }) => (
  <span className="flex min-h-10 min-w-0 flex-1 items-center gap-0.5 border-l-4 border-slate-500 pl-2" data-bar={count}>
    {look === "tally" ? <Tally count={count} />
      : look === "bars" ? span(count).map((i) => <span key={i} className="h-7 min-w-0 max-w-7 flex-1 border border-white first:rounded-l-sm last:rounded-r-md dark:border-slate-900" style={{ background: PAINTS[at % 4] }} />)
        : span(Math.ceil(count)).map((i) => <span key={i} className="block min-w-0 shrink" style={i + 1 > count ? { clipPath: "inset(0 50% 0 0)" } : undefined} data-half={i + 1 > count ? "" : undefined}><Picture name={name} className="size-7 object-contain" /></span>)}
  </span>
);

/** What one picture is worth. */
export const ChartKey: React.FC<{ name: string; each: number }> = ({ name, each }) => (
  <span className="flex items-center gap-1.5 self-center rounded-full bg-white px-3 py-1 text-base font-bold text-slate-900" data-key={each}>
    <Picture name={name} className="size-7 object-contain" />= {each}
  </span>
);

export const ChartArt: React.FC<{ art: Extract<Art, { is: "chart" }> }> = ({ art: { names, counts, each, look } }) => (
  <div className="flex w-full flex-col gap-1.5" role="img" aria-label={kt("chart")}>
    {look === "pictures" && <ChartKey name={names[0]} each={each} />}
    {names.map((name, i) => (
      <span key={name} className="flex items-center gap-2"><Picture name={name} className="size-9 shrink-0 object-contain" /><ChartRow name={name} count={counts[i] / each} look={look} at={i} /></span>
    ))}
    {look === "bars" && <span className="flex pl-12 text-xs font-bold text-body"><span className="flex w-full max-w-[17.5rem] justify-between">{span(3).map((i) => <span key={i}>{i * 5}</span>)}</span></span>}
  </div>
);

export const TableArt: React.FC<{ names: string[]; counts: number[] }> = ({ names, counts }) => (
  <div className="flex flex-wrap justify-center gap-4" role="img" aria-label={kt("table")}>
    {names.map((name, i) => <span key={name} className="flex flex-col items-center"><Picture name={name} className="size-12 object-contain" /><span className="text-2xl font-extrabold tabular-nums text-ink">{counts[i]}</span></span>)}
  </div>
);
