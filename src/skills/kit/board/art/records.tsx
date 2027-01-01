import React from "react";
import { MoveRight } from "lucide-react";
import { FILL } from "../../early/drawn/shapes";
import { Picture } from "../../early/Picture";
import { INK } from "../../early/drawn/objects";
import type { Art, Cell } from "../question";
import { kt, useSaid } from "../words";

/* Pictures for reading evidence: reports, heights, rain by the month, layers of rock and food chains. */
type Of<K extends Art["is"]> = Extract<Art, { is: K }>;
const span = (n: number) => Array.from({ length: n }, (_, i) => i);
const ticksTo = (max: number, by: number) => span(Math.floor(max / by) + 1).map((i) => i * by);

const CellView: React.FC<{ cell: Cell }> = ({ cell }) => {
  const said = useSaid();
  return typeof cell === "string" ? <>{cell}</> : "pic" in cell ? <Picture name={cell.pic} className="mx-auto size-10 object-contain" /> : <>{said(cell)}</>;
};
/** A table in plain words. The first column says what each row is about. */
export const ReportArt: React.FC<{ art: Of<"report"> }> = ({ art: { title, head, rows } }) => {
  const said = useSaid();
  return (
    <div className="flex w-full flex-col gap-2">
      {title && <p className="text-balance text-center text-lg font-bold leading-snug text-ink">{said(title)}</p>}
      <table className="w-full table-auto border-separate border-spacing-0 overflow-hidden rounded-xl border-2 border-sky-300 bg-white text-center text-base font-bold leading-snug text-slate-900">
        {head && <thead><tr>{head.map((cell, i) => <th key={i} className="border-b-2 border-sky-300 bg-sky-100 px-1.5 py-2 text-sm"><CellView cell={cell} /></th>)}</tr></thead>}
        <tbody>{rows.map((row, r) => <tr key={r}>{row.map((cell, i) => <td key={i} className={`px-1.5 py-2 tabular-nums ${r ? "border-t border-sky-200" : ""} ${i ? "border-l border-sky-200" : "bg-sky-50"}`}><CellView cell={cell} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  );
};

/** Carts on one ruler, each with the mark it started from. */
export const RaceArt: React.FC<{ art: Of<"race"> }> = ({ art: { rows, max } }) => {
  const x = (n: number) => 6 + (n / max) * 84;
  return (
    <div className="relative w-full pb-8" role="img" aria-label={kt("ruler")}>
      {rows.map(({ from, to }, i) => (
        <span key={i} className="relative mb-1 block h-14 rounded-xl bg-white/80 dark:bg-white/10" data-race={`${from}-${to}`}>
          <span className="absolute left-1 top-0 text-lg font-extrabold text-ink">{"ABC"[i]}</span>
          <span className="absolute bottom-2 h-1.5 border-t-4 border-dotted border-violet-500" style={{ left: `${x(from)}%`, width: `${x(to) - x(from)}%` }} />
          <span className="absolute bottom-0 h-7 w-1 rounded bg-rose-600" style={{ left: `${x(from)}%` }} />
          <span className="absolute bottom-1 size-11 -translate-x-1/2" style={{ left: `${x(to)}%` }}><Picture name="car" className="size-full object-contain" /></span>
          <span className="absolute bottom-0 h-3 w-0.5 bg-slate-700 dark:bg-slate-200" style={{ left: `${x(to)}%` }} />
        </span>
      ))}
      <span className="absolute inset-x-0 bottom-0 h-8 border-t-[3px] border-slate-700 dark:border-slate-200">
        {span(max + 1).map((n) => <span key={n} className="absolute top-0 flex -translate-x-1/2 flex-col items-center text-sm font-bold text-ink" style={{ left: `${x(n)}%` }}><span className="h-2 w-0.5 bg-slate-700 dark:bg-slate-200" />{n % 2 ? "" : n}</span>)}
      </span>
    </div>
  );
};

/** Columns on a scale: rain for each month. */
export const ColumnsArt: React.FC<{ art: Of<"columns"> }> = ({ art: { counts, max, by, unit, foot } }) => {
  const said = useSaid(), y = (n: number) => 128 - (n / max) * 112, w = 270 / counts.length;
  return (
    <figure className="flex w-full flex-col gap-0.5 text-center text-sm font-bold text-ink">
      <figcaption>{said(unit)}</figcaption>
      <svg viewBox="0 0 310 148" className="w-full" role="img" aria-label={kt("chart")}>
        {ticksTo(max, by).map((n) => <g key={n}><path d={`M34 ${y(n)}H306`} className="stroke-slate-300 dark:stroke-slate-600" strokeWidth={1} /><text x={30} y={y(n) + 4} textAnchor="end" fontSize={12} fontWeight={700} className="fill-ink">{n}</text></g>)}
        {counts.map((n, i) => <g key={i}><rect x={36 + i * w + w * 0.14} y={y(n)} width={w * 0.72} height={128 - y(n)} rx={3} fill={FILL.blue} /><text x={36 + (i + 0.5) * w} y={143} textAnchor="middle" fontSize={12} fontWeight={700} className="fill-ink">{i + 1}</text></g>)}
      </svg>
      {foot && <span>{said(foot)}</span>}
    </figure>
  );
};

/** Bars from one number to another on the same scale: how long a stage lasts, or what a forecast allows. */
export const RangesArt: React.FC<{ art: Of<"ranges"> }> = ({ art: { rows, max, by, unit } }) => {
  const said = useSaid(), x = (n: number) => (n / max) * 100;
  return (
    <div className="flex w-full flex-col gap-1 text-sm font-bold text-ink">
      {rows.map(({ label, from, to }, i) => (
        <span key={i} className="flex flex-col"><span className="leading-snug">{said(label)}</span>
          <span className="relative mx-3 block h-7 rounded bg-white/80 dark:bg-white/10" data-range={`${from}-${to}`}>
            {ticksTo(max, by).map((n) => <span key={n} className="absolute inset-y-0 w-px bg-slate-300 dark:bg-slate-600" style={{ left: `${x(n)}%` }} />)}
            <span className="absolute inset-y-1 rounded" style={{ left: `${x(from)}%`, width: `${x(to - from)}%`, background: FILL[(["purple", "blue", "green", "red"] as const)[i % 4]] }} />
          </span>
        </span>
      ))}
      <span className="relative mx-3 block h-5 tabular-nums">{ticksTo(max, by).map((n) => <span key={n} className="absolute -translate-x-1/2" style={{ left: `${x(n)}%` }}>{n}</span>)}</span>
      <span className="text-center">{said(unit)}</span>
    </div>
  );
};

/** Plants against one ruler. */
export const HeightsArt: React.FC<{ art: Of<"heights"> }> = ({ art: { counts, max, by } }) => (
  <div className="relative mt-4 h-48 w-full" role="img" aria-label={kt("ruler")}>
    {ticksTo(max, by).map((n) => <span key={n} className="absolute inset-x-0 flex items-center" style={{ bottom: `${8 + (n / max) * 84}%` }}><span className="absolute w-8 -translate-y-px text-right text-sm font-bold text-ink">{n}</span><span className="ml-9 h-px flex-1 bg-slate-400/70" /></span>)}
    <span className="absolute inset-y-0 left-9 right-0 grid" style={{ gridTemplateColumns: `repeat(${counts.length}, 1fr)` }}>
      {counts.map((n, i) => <span key={i} className="relative" data-height={n}>
        <span className="absolute left-1/2 w-2 -translate-x-1/2 rounded-full bg-emerald-600" style={{ bottom: "8%", height: `${(n / max) * 84}%` }} />
        <svg viewBox="0 0 44 24" className="absolute left-1/2 w-11 -translate-x-1/2" style={{ bottom: `calc(${8 + (n / max) * 84}% - 16px)` }}><path d="M22 18C14 20 5 15 3 7C13 4 21 9 22 18C23 9 31 4 41 7C39 15 30 20 22 18Z" fill="#22c55e" stroke="#15803d" strokeWidth={1.5} /></svg>
        <span className="absolute left-1/2 h-0.5 w-14 -translate-x-1/2 bg-rose-600" style={{ bottom: `${8 + (n / max) * 84}%` }} />
        <span className="absolute inset-x-0 -bottom-0.5 text-center text-sm font-extrabold text-ink">{"ABCD"[i]}</span>
      </span>)}
    </span>
    <span className="absolute -top-4 left-0 text-xs font-bold text-ink">cm</span>
  </div>
);

/** What is eaten, and what eats it; or places along a river. */
export const ChainsArt: React.FC<{ art: Of<"chains"> }> = ({ art: { title, rows } }) => {
  const said = useSaid();
  return (
    <div className="flex w-full flex-col gap-2">
      {title && <p className="text-balance text-center text-lg font-bold leading-snug text-ink">{said(title)}</p>}
      {rows.map((row, r) => (
        <span key={r} className="flex items-center justify-center gap-1">
          {row.map(({ name, line }, i) => (
            <React.Fragment key={i}>
              {i > 0 && <MoveRight size={22} strokeWidth={3} className="shrink-0 text-violet-700 dark:text-violet-300" aria-hidden="true" />}
              <span className="flex min-w-0 flex-col items-center">
                {name ? <Picture name={name} className={`${row.length > 3 ? "size-12" : "size-16"} object-contain`} /> : <span className="grid size-14 place-items-center rounded-2xl border-4 border-dashed border-violet-500 text-2xl font-extrabold text-violet-700 dark:text-violet-300">?</span>}
                {line && <span className="text-center text-sm font-bold leading-tight text-ink">{said(line)}</span>}
              </span>
            </React.Fragment>
          ))}
        </span>
      ))}
    </div>
  );
};

const BEDS = ["linear-gradient(180deg,#c4a488,#9a7355)", "linear-gradient(180deg,#a5b4c7,#64748b)", "linear-gradient(180deg,#d9a99a,#a8604c)", "linear-gradient(180deg,#9fc7b6,#4f8a74)", "linear-gradient(180deg,#b9a7d6,#7a62a8)"];
/** Layers of rock as they lie, the top one first. */
export const BedsArt: React.FC<{ art: Of<"beds"> }> = ({ art: { letters } }) => (
  <div className="w-60 max-w-full overflow-hidden rounded-xl border-2 border-slate-600" role="img" aria-label={kt("layers", { list: letters.join(", ") })}>
    {letters.map((l) => <span key={l} className="grid h-11 place-items-center border-b-2 border-white/50 text-xl font-extrabold text-white last:border-0" style={{ background: BEDS["ABCDE".indexOf(l)], textShadow: "0 1px 3px #000" }}>{l}</span>)}
  </div>
);

export const ThermometerArt: React.FC<{ at: number; max: number }> = ({ at, max }) => {
  const y = (n: number) => 112 - (n / max) * 92;
  return (
    <svg viewBox="0 0 90 150" className="h-36" role="img" aria-label={kt("thermometer")}>
      <rect x={30} y={8} width={20} height={112} rx={10} fill="#fff" stroke="#475569" strokeWidth={3} /><circle cx={40} cy={126} r={17} fill="#e11d48" stroke="#475569" strokeWidth={3} />
      <rect x={36} y={y(at)} width={8} height={126 - y(at)} fill="#e11d48" />
      {ticksTo(max, 10).map((n) => <g key={n}><path d={`M52 ${y(n)}h6`} stroke={INK} strokeWidth={2} className="dark:stroke-white" /><text x={61} y={y(n) + 4} fontSize={11} fontWeight={700} className="fill-ink">{n}</text></g>)}
    </svg>
  );
};
