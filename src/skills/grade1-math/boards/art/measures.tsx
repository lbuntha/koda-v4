import React from "react";
import { Picture } from "../../../kit/early/Picture";
import type { Art } from "../../internal/question";
import { tx } from "../../internal/i18n";
import { FILL } from "./shapes";

type Of<K extends Art["is"]> = Extract<Art, { is: K }>;
const span = (n: number) => Array.from({ length: n }, (_, i) => i);
const LETTERS = ["A", "B"] as const;
const LETTER_PAINT = [FILL.red, FILL.blue];
const INK = "#1e1b4b";

/** A number line; `marks` are ringed, and `hops` jump from the first number. */
export const LineArt: React.FC<{ art: Of<"line"> }> = ({ art: { from, to, marks, by = 1, hops = 0 } }) => {
  const stops = span((to - from) / by + 1), step = 304 / (stops.length - 1), at = (n: number) => 8 + ((n - from) / by) * step;
  const every = stops.length > 13 ? 5 : 1;
  return (
    <svg viewBox="0 0 320 78" className="w-full text-ink" role="img" aria-label={tx("line")}>
      <path d="M4 50H316" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
      {span(hops).map((i) => <path key={i} d={`M${at(from + i * by)} 44Q${at(from + (i + 0.5) * by)} 6 ${at(from + (i + 1) * by)} 44`} fill="none" stroke={FILL.purple} strokeWidth={3} data-hop="" />)}
      {stops.map((i) => {
        const n = from + i * by, marked = marks.includes(n);
        // Hops are counted by the child: only the start is written.
        const written = hops ? n === from : i % every === 0 || marked;
        return (
          <g key={n}>
            <path d={`M${at(n)} ${i % every ? 46 : 43}V57`} stroke="currentColor" strokeWidth={2.5} />
            {marked && !hops && <circle cx={at(n)} cy={50} r={8} fill={FILL.purple} data-mark={n} />}
            {written && <text x={at(n)} y={74} textAnchor="middle" fontSize={marked ? 17 : 13} fontWeight={marked ? 800 : 600} fill="currentColor">{n}</text>}
          </g>
        );
      })}
    </svg>
  );
};

/** Three rows of the hundred chart, with one number hidden. */
export const ChartArt: React.FC<{ hide: number }> = ({ hide }) => {
  const row = Math.min(7, Math.max(0, Math.floor((hide - 1) / 10) - 1));
  return (
    <div className="grid w-full grid-cols-10 gap-0.5" role="img" aria-label={tx("chart")}>
      {span(30).map((i) => {
        const n = row * 10 + i + 1;
        return <span key={n} className={`grid aspect-square place-items-center rounded-md text-sm font-bold tabular-nums ${n === hide ? "bg-violet-700 text-white" : "bg-white text-slate-900"}`}>{n === hide ? "?" : n}</span>;
      })}
    </div>
  );
};

/** Ribbons from the same edge, or not. */
export const BarsArt: React.FC<{ art: Of<"bars"> }> = ({ art: { bars } }) => (
  <svg viewBox={`0 0 104 ${bars.length * 20 + 4}`} className={bars.length > 1 ? "w-60" : "w-full"} aria-hidden="true">
    {bars.length > 1 && <path d={`M4 0V${bars.length * 20 + 4}`} stroke="#64748b" strokeWidth={1.5} strokeDasharray="3 3" />}
    {bars.map(({ length, paint, from = 0 }, i) => <rect key={i} x={4 + from * 10} y={4 + i * 20} width={length * 10} height={14} rx={4} fill={FILL[paint]} data-length={length} />)}
  </svg>
);

const Pencil: React.FC<{ width: number }> = ({ width }) => (
  <g>
    <rect x={0} y={0} width={5} height={12} rx={2} fill="#fb7185" />
    <rect x={5} y={0} width={width - 15} height={12} fill={FILL.purple} />
    <path d={`M${width - 10} 0L${width} 6L${width - 10} 12z`} fill="#fde3cf" /><path d={`M${width - 3.5} 4L${width} 6L${width - 3.5} 8z`} fill={INK} />
  </g>
);
const UNIT = 20;
/** The pencil, and blocks laid along it: end to end, or with a fault. */
export const UnitsArt: React.FC<{ art: Of<"units"> }> = ({ art: { length, fault } }) => {
  // A gap needs fewer blocks to reach the end, and an overlap more.
  const count = fault === "gap" ? length - 1 : fault === "overlap" ? length + 1 : length;
  const step = count === 1 ? 0 : (length * UNIT - UNIT) / (count - 1);
  return (
    <svg viewBox={`-3 -3 ${Math.max(length, 6) * UNIT + 6} 46`} className="mx-auto max-h-28 w-full" role="img" aria-label={tx("blocks")}>
      <Pencil width={length * UNIT} />
      {span(count).map((i) => <rect key={i} x={i * step + 0.8} y={18 + (fault === "overlap" ? (i % 2) * 3 : 0)} width={UNIT - 1.6} height={18} rx={3} fill={FILL.blue} fillOpacity={0.85} stroke="#0c4a6e" strokeWidth={1.4} data-block="" />)}
    </svg>
  );
};
export const RulerArt: React.FC<{ length: number }> = ({ length }) => {
  const cm = 22, end = Math.max(8, length + 2);
  return (
    <svg viewBox={`-10 -4 ${end * cm + 20} 62`} className="w-full" role="img" aria-label={tx("ruler")}>
      <Pencil width={length * cm} />
      <rect x={-8} y={18} width={end * cm + 16} height={34} rx={4} fill="#e0f2fe" stroke="#0369a1" strokeWidth={1.5} />
      {span(end + 1).map((n) => <g key={n}><path d={`M${n * cm} 18v11`} stroke={INK} strokeWidth={1.6} /><text x={n * cm} y={45} textAnchor="middle" fontSize={12} fontWeight={700} fill={INK}>{n}</text></g>)}
    </svg>
  );
};

/** Two ribbons, each laid beside the same piece of string. */
export const StringArt: React.FC<{ art: Of<"string"> }> = ({ art: { string, ribbons } }) => (
  <div className="flex w-full flex-col gap-4" role="img" aria-label={tx("string")}>
    {ribbons.map((length, i) => (
      <div key={i} className="flex items-center gap-2">
        <span className="text-xl font-extrabold text-ink">{LETTERS[i]}</span>
        <svg viewBox="0 0 90 26" className="flex-1" aria-hidden="true">
          <rect x={2} y={2} width={length * 10} height={10} rx={3} fill={LETTER_PAINT[i]} data-length={length} />
          <path d={`M3 19H${string * 10}`} stroke="#64748b" strokeWidth={3} strokeDasharray="4 1.5" strokeLinecap="round" />
        </svg>
      </div>
    ))}
  </div>
);
export const LetterArt: React.FC<{ at: 0 | 1 }> = ({ at }) => <span className="text-4xl font-extrabold" style={{ color: LETTER_PAINT[at] }}><span className="dark:brightness-150">{LETTERS[at]}</span></span>;

export const BalanceArt: React.FC<{ art: Of<"balance"> }> = ({ art: { left, right, down } }) => {
  const tilt = down === "left" ? -9 : 9, dip = down === "left" ? 14 : -14;
  const pan = (name: string, x: number, y: number) => (
    <div className="absolute flex w-24 -translate-x-1/2 -translate-y-full flex-col items-center" style={{ left: x, top: y }}>
      <Picture name={name} className="h-16 w-16 object-contain" />
      <span className="h-3 w-24 rounded-b-full bg-violet-700" />
    </div>
  );
  return (
    <div className="relative mx-auto h-44 w-72" role="img" aria-label={tx("balance")}>
      <svg viewBox="0 0 288 176" className="absolute inset-0" aria-hidden="true">
        <path d="M144 100L112 168H176z" fill="#94a3b8" /><g transform={`rotate(${tilt} 144 100)`}><rect x={40} y={95} width={208} height={10} rx={5} fill="#64748b" /></g><circle cx={144} cy={100} r={9} fill={INK} />
      </svg>
      {pan(left, 48, 98 + dip)}{pan(right, 240, 98 - dip)}
    </div>
  );
};

/** Two jars, and the cups of water each one filled. */
export const JarsArt: React.FC<{ cups: [number, number] }> = ({ cups }) => (
  <div className="flex w-full flex-col gap-3" role="img" aria-label={tx("jars")}>
    {cups.map((count, i) => (
      <div key={i} className="flex min-h-14 items-center gap-2">
        <span className="text-xl font-extrabold text-ink">{LETTERS[i]}</span>
        <Picture name="jar" className="size-12 shrink-0 object-contain" />
        <span className="flex flex-wrap gap-1">
          {span(count).map((n) => (
            <svg key={n} viewBox="0 0 24 28" className="h-8 w-7" aria-hidden="true" data-cup=""><path d="M3 9L5 26H19L21 9z" fill="#38bdf8" /><path d="M2 2L5 26H19L22 2" fill="none" stroke="#0369a1" strokeWidth={2.4} strokeLinejoin="round" /></svg>
          ))}
        </span>
      </div>
    ))}
  </div>
);

/** A clock whose hour hand moves on with the minutes. */
export const ClockArt: React.FC<{ minutes: number; className?: string }> = ({ minutes, className = "size-full" }) => {
  const hand = (turn: number, length: number, width: number, colour: string, name: string) => <path d={`M50 54V${50 - length}`} stroke={colour} strokeWidth={width} strokeLinecap="round" transform={`rotate(${turn} 50 50)`} data-hand={name} data-turn={turn} />;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={tx("clock")}>
      <circle cx={50} cy={50} r={46} fill="#ffffff" stroke={FILL.purple} strokeWidth={5} />
      {span(12).map((i) => {
        const n = i + 1, a = (n * Math.PI) / 6;
        return <text key={n} x={50 + 35 * Math.sin(a)} y={50 - 35 * Math.cos(a) + 3.8} textAnchor="middle" fontSize={11} fontWeight={800} fill={INK}>{n}</text>;
      })}
      {hand((minutes / 2) % 360, 18, 5.5, FILL.red, "hour")}{hand((minutes % 60) * 6, 28, 3.4, INK, "minute")}
      <circle cx={50} cy={50} r={3.6} fill={INK} />
    </svg>
  );
};

/** A month of thirty days. */
export const CalendarArt: React.FC<{ art: Of<"calendar"> }> = ({ art: { first, mark } }) => (
  <div className="grid w-full grid-cols-7 gap-0.5 text-center" role="img" aria-label={tx("calendar")}>
    {span(7).map((d) => <span key={`d${d}`} className="py-1 text-sm font-bold text-body">{tx(`weekday.${d}`)}</span>)}
    {span(first).map((i) => <span key={`x${i}`} />)}
    {span(30).map((i) => <span key={i} data-mark={i + 1 === mark ? mark : undefined} className={`grid h-8 place-items-center rounded-lg text-base font-bold tabular-nums ${i + 1 === mark ? "bg-violet-700 text-white" : "bg-white text-slate-900"}`}>{i + 1}</span>)}
  </div>
);

const NOTE: Record<number, string> = { 100: "#0f766e", 500: "#be185d", 1000: "#6d28d9", 2000: "#0369a1", 5000: "#15803d" };
/** Play money: the number is what matters. */
export const Note: React.FC<{ value: number }> = ({ value }) => (
  <span className="flex h-12 w-24 items-center justify-center rounded-lg border-2 border-white/70 text-lg font-extrabold tabular-nums text-white shadow outline outline-2" style={{ background: NOTE[value], outlineColor: NOTE[value] }} data-note={value}>
    {value.toLocaleString("en-US")}<span className="ml-1 text-2xl leading-none">៛</span>
  </span>
);
const Price: React.FC<{ value: number }> = ({ value }) => <span className="rounded-full bg-rose-700 px-2 text-base font-bold tabular-nums text-white">{value.toLocaleString("en-US")} <span className="text-xl leading-none">៛</span></span>;
export const ShopArt: React.FC<{ art: Of<"shop"> }> = ({ art: { have, items } }) => (
  <div className="flex flex-wrap items-center justify-center gap-4">
    {have !== undefined && <span className="flex flex-col items-center gap-1 rounded-2xl border-2 border-emerald-700 bg-white px-4 py-2 text-emerald-900"><span className="text-sm font-bold">{tx("have")}</span><span className="text-2xl font-extrabold tabular-nums">{have.toLocaleString("en-US")} ៛</span></span>}
    {items.map(({ name, price }) => <span key={name} className="flex flex-col items-center gap-1"><Picture name={name} className="size-14 object-contain" /><Price value={price} /></span>)}
  </div>
);

/** Fives are tied by a line across. */
export const TallyArt: React.FC<{ count: number }> = ({ count }) => (
  <div className="flex flex-wrap items-center justify-center gap-4 text-ink" role="img" aria-label={tx("tally")}>
    {span(Math.ceil(count / 5)).map((g) => {
      const n = Math.min(5, count - g * 5);
      return (
        <svg key={g} viewBox="0 0 50 46" className="h-14 w-16" aria-hidden="true" data-marks={n}>
          {span(Math.min(4, n)).map((i) => <path key={i} d={`M${8 + i * 11} 4V42`} stroke="currentColor" strokeWidth={4} strokeLinecap="round" />)}
          {n === 5 && <path d="M2 36L48 10" stroke={FILL.red} strokeWidth={4} strokeLinecap="round" />}
        </svg>
      );
    })}
  </div>
);
