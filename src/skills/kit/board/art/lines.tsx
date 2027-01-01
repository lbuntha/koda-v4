import React from "react";
import { FILL } from "../../early/drawn/shapes";
import { INK, Pencil, Ribbon } from "../../early/drawn/objects";
import { grouped, type Art } from "../question";
import { kt } from "../words";

type Of<K extends Art["is"]> = Extract<Art, { is: K }>;
const span = (n: number) => Array.from({ length: n }, (_, i) => i);

export interface LineProps {
  from: number; to: number; by: number;
  /** The numbers that are written; a child works out the rest. */
  named: readonly number[];
  marks?: readonly number[]; ask?: readonly number[];
  /** Where the flag is. */
  flag?: number;
  /** One whole is this many steps. */
  whole?: number;
  years?: boolean;
  hops?: { start: number; hop: number; count: number };
}
/** A number line that says only what it has to. */
export const NumberLine: React.FC<LineProps> = ({ from, to, by, named, marks = [], ask = [], flag, hops, whole, years }) => {
  const stops = Math.round((to - from) / by), edge = to >= 1000 ? 26 : 16, at = (n: number) => edge + ((n - from) / (to - from)) * (320 - edge * 2), high = hops || flag !== undefined ? 34 : 14;
  return (
    <svg viewBox={`0 0 320 ${high + 40}`} className="w-full text-ink" role="img" aria-label={kt("numberLine")}>
      <path d={`M6 ${high}H314`} stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      {span(stops + 1).map((i) => {
        const n = from + i * by, big = named.includes(n);
        return <path key={i} d={`M${at(n)} ${high - (big ? 9 : 5)}V${high + (big ? 9 : 5)}`} stroke="currentColor" strokeWidth={big ? 3 : 1.8} />;
      })}
      {named.map((n) => <text key={n} x={at(n)} y={high + 28} textAnchor="middle" fontSize={15} fontWeight={800} fill="currentColor">{whole ? (n % whole ? `${n}⁄${whole}` : n / whole) : to > 1000 && !years ? grouped(n) : n}</text>)}
      {ask.map((n) => <text key={n} x={at(n)} y={high + 28} textAnchor="middle" fontSize={17} fontWeight={800} className="fill-violet-700 dark:fill-violet-300">?</text>)}
      {marks.map((n) => <circle key={n} cx={at(n)} cy={high} r={7} fill={FILL.purple} stroke="#fff" strokeWidth={1.5} data-mark={n} />)}
      {hops && span(hops.count).map((i) => {
        const a = at(hops.start + i * hops.hop), b = at(hops.start + (i + 1) * hops.hop);
        return <path key={i} d={`M${a} ${high - 6}Q${(a + b) / 2} ${high - 6 - Math.min(26, 10 + Math.abs(b - a) * 0.6)} ${b} ${high - 6}`} fill="none" stroke={FILL.red} strokeWidth={3} strokeLinecap="round" data-hop="" />;
      })}
      {flag !== undefined && (
        <g transform={`translate(${at(flag)} ${high})`} data-flag={flag} style={{ transition: "transform 200ms ease-out" }}>
          <path d="M0 0V-30" stroke={INK} strokeWidth={2.6} strokeLinecap="round" className="dark:stroke-white" /><path d="M1 -30L18 -23L1 -16z" fill={FILL.red} /><circle r={5} fill={FILL.red} stroke="#fff" strokeWidth={1.5} />
        </g>
      )}
    </svg>
  );
};

const CM = 22;
/** A ruler, with whatever lies on it drawn above. Zero is a little way in from the end, as on a real one. */
export const Ruler: React.FC<{ long: number; high: number; children: React.ReactNode }> = ({ long, high, children }) => (
  <svg viewBox={`${-14} -4 ${long * CM + 28} ${high + 44}`} className="w-full" role="img" aria-label={kt("ruler")}>
    {children}
    <rect x={-12} y={high} width={long * CM + 24} height={34} rx={4} fill="#e0f2fe" stroke="#0369a1" strokeWidth={1.5} />
    {span(long * 2 + 1).map((i) => <path key={i} d={`M${(i * CM) / 2} ${high}v${i % 2 ? 6 : 11}`} stroke={INK} strokeWidth={i % 2 ? 1 : 1.6} />)}
    {span(long + 1).map((n) => <text key={n} x={n * CM} y={high + 25} textAnchor="middle" fontSize={12} fontWeight={700} fill={INK}>{n}</text>)}
  </svg>
);
export const TapeArt: React.FC<{ art: Of<"tape"> }> = ({ art: { ribbons, ruler } }) => {
  const long = Math.max(8, ...ribbons.map((r) => r.from + r.length + 1)), high = ribbons.length * 22;
  const drawn = ribbons.map((r, i) => <Ribbon key={i} x={r.from * CM} y={i * 22} width={r.length * CM} height={16} colour={FILL[r.paint]} />);
  if (ruler) return <Ruler long={long} high={high}>{drawn}</Ruler>;
  return <svg viewBox={`-14 -4 ${long * CM + 28} ${high + 4}`} className="w-full" role="img" aria-label={kt("ribbons")}>{drawn}</svg>;
};
/** A pencil line drawn from zero. */
export const DrawnLine: React.FC<{ long: number; to: number }> = ({ long, to }) => (
  <Ruler long={long} high={30}>
    {to > 0 && <path d={`M0 25H${to * CM}`} stroke={FILL.red} strokeWidth={5} data-drawn={to} />}
    <g transform={`translate(${to * CM} 25) rotate(-115) scale(-1 1)`}><Pencil width={44} /></g>
  </Ruler>
);

/** Seats in rows of ten, and the one the flag is at. */
export const Seats: React.FC<{ seats: number; at: number }> = ({ seats, at }) => (
  <svg viewBox={`0 0 206 ${Math.ceil(seats / 10) * 20 + 6}`} className="mx-auto max-h-60 w-full" role="img" aria-label={kt("seats")}>
    {span(seats).map((i) => {
      const x = 13 + (i % 10) * 20, y = 13 + Math.floor(i / 10) * 20, here = i + 1 === at;
      return <rect key={i} x={x - 8} y={y - 8} width={16} height={16} rx={5} fill={here ? FILL.red : "#bae6fd"} stroke={here ? "#881337" : "#0369a1"} strokeWidth={1.4} data-seat={here ? at : undefined} />;
    })}
  </svg>
);

/** A whole over its two parts. */
export const WholeArt: React.FC<{ whole: number; part: number }> = ({ whole, part }) => (
  <div className="flex w-full flex-col gap-1.5 text-3xl font-extrabold tabular-nums text-white" role="img" aria-label={kt("whole", { whole, part })}>
    <span className="grid h-14 place-items-center rounded-xl bg-violet-700">{whole}</span>
    <span className="flex gap-1.5">
      <span className="grid h-14 place-items-center rounded-xl bg-sky-700" style={{ flex: Math.max(part, whole * 0.25) }}>{part}</span>
      <span className="grid h-14 place-items-center rounded-xl border-4 border-dashed border-violet-600 text-violet-700 dark:text-violet-300" style={{ flex: Math.max(whole - part, whole * 0.25) }}>?</span>
    </span>
  </div>
);
