import React from "react";
import { Clock, INK, Note } from "../../early/drawn/objects";
import { FILL } from "../../early/drawn/shapes";
import { Picture } from "../../early/Picture";
import { grouped, type Art } from "../question";
import { kt } from "../words";

type Of<K extends Art["is"]> = Extract<Art, { is: K }>;
const span = (n: number) => Array.from({ length: n }, (_, i) => i);
export { Note };

export const ClockArt: React.FC<{ minutes: number; hourAt?: number; className?: string }> = (props) => <Clock {...props} ticks label={kt("clock")} />;

/** A kitchen scale. `kg` left out is one nobody has read yet. */
export const Dial: React.FC<{ kg?: number; max: number; name?: string }> = ({ kg, max, name }) => {
  const turn = (n: number) => -135 + (n / max) * 270;
  return (
    <div className="flex flex-col items-center" role="img" aria-label={kt("dial")}>
      {name && <Picture name={name} className="-mb-2 size-16 object-contain" />}
      <svg viewBox="0 0 120 118" className="h-40">
        <path d="M14 4H106Q98 16 60 16Q22 16 14 4z" fill={FILL.purple} /><rect x={54} y={14} width={12} height={8} fill="#64748b" />
        <rect x={12} y={20} width={96} height={96} rx={16} fill={FILL.purple} /><circle cx={60} cy={68} r={42} fill="#fff" stroke="#4c1d95" strokeWidth={2} />
        {span(max + 1).map((n) => (
          <g key={n}>
            <path d="M60 28V35" stroke={INK} strokeWidth={2} transform={`rotate(${turn(n)} 60 68)`} />
            {(max <= 10 || n % 2 === 0) && <text x={60 + 28 * Math.sin((turn(n) * Math.PI) / 180)} y={71.5 - 28 * Math.cos((turn(n) * Math.PI) / 180)} textAnchor="middle" fontSize={10} fontWeight={800} fill={INK}>{n}</text>}
          </g>
        ))}
        <text x={60} y={96} textAnchor="middle" fontSize={9} fontWeight={800} fill={INK}>kg</text>
        {kg !== undefined && <path d="M60 72V37" stroke={FILL.red} strokeWidth={3} strokeLinecap="round" transform={`rotate(${turn(kg)} 60 68)`} data-kg={kg} />}
        <circle cx={60} cy={68} r={4} fill={INK} />
      </svg>
    </div>
  );
};

/** A jug of water with a line for each litre and a shorter one for each half. */
export const Jug: React.FC<{ halves: number; max: number; className?: string }> = ({ halves, max, className = "h-44" }) => {
  const y = (h: number) => 108 - (h / (max * 2)) * 88;
  return (
    <svg viewBox="0 0 110 118" className={className} role="img" aria-label={kt("jug")} data-halves={halves}>
      <path d="M82 30Q106 30 104 56T80 88" fill="none" stroke="#0369a1" strokeWidth={6} />
      <path d="M14 8H84V104Q84 112 76 112H22Q14 112 14 104z" fill="#f0f9ff" />
      <path d={`M14 ${y(halves)}H84V104Q84 112 76 112H22Q14 112 14 104z`} fill="#38bdf8" /><path d={`M14 ${y(halves)}H84`} stroke="#0369a1" strokeWidth={2.4} />
      <path d="M8 6L14 12V104Q14 112 22 112H76Q84 112 84 104V8" fill="none" stroke="#0369a1" strokeWidth={3.4} strokeLinejoin="round" />
      {span(max * 2 + 1).slice(1).map((h) => (
        <g key={h}>
          <path d={`M84 ${y(h)}H${h % 2 ? 72 : 62}`} stroke={INK} strokeWidth={h % 2 ? 1.6 : 2.4} />
          {h % 2 === 0 && <text x={56} y={y(h) + 4} textAnchor="end" fontSize={11} fontWeight={800} fill={INK} stroke="#fff" strokeWidth={3} paintOrder="stroke">{h / 2} L</text>}
        </g>
      ))}
    </svg>
  );
};

/** A bottle filled a cup at a time. */
export const Bottle: React.FC<{ share: number; litres: number }> = ({ share, litres }) => (
  <svg viewBox="0 0 80 130" className="h-40" role="img" aria-label={kt("bottle", { n: litres })}>
    <path d="M30 6H50V24Q68 32 68 52V116Q68 124 60 124H20Q12 124 12 116V52Q12 32 30 24z" fill="#f0f9ff" />
    <clipPath id="g2-bottle"><path d="M30 6H50V24Q68 32 68 52V116Q68 124 60 124H20Q12 124 12 116V52Q12 32 30 24z" /></clipPath>
    <rect x={8} y={124 - share * 84} width={64} height={share * 84} fill="#38bdf8" clipPath="url(#g2-bottle)" style={{ transition: "y 220ms, height 220ms" }} data-share={share} />
    <path d="M10 40H70" stroke={FILL.red} strokeWidth={2.4} strokeDasharray="5 3" />
    <path d="M30 6H50V24Q68 32 68 52V116Q68 124 60 124H20Q12 124 12 116V52Q12 32 30 24z" fill="none" stroke="#0369a1" strokeWidth={3.4} />
    <text x={40} y={80} textAnchor="middle" fontSize={15} fontWeight={800} fill={INK}>{litres} L</text>
  </svg>
);
export const CupArt: React.FC<{ className?: string }> = ({ className = "size-10" }) => (
  <svg viewBox="0 0 24 28" className={className} aria-hidden="true"><path d="M3 9L5 26H19L21 9z" fill="#38bdf8" /><path d="M2 2L5 26H19L22 2" fill="none" stroke="#0369a1" strokeWidth={2.4} strokeLinejoin="round" /></svg>
);

/** A month; `tail` keeps only its last two weeks and one empty day after it. */
export const CalendarArt: React.FC<{ art: Of<"calendar"> }> = ({ art: { first, days, mark, tail } }) => {
  const from = tail ? Math.floor((first + days - 1) / 7) * 7 - 7 : 0, cells = Math.ceil((first + days + (tail ? 1 : 0)) / 7) * 7;
  return (
    <div className="grid w-full grid-cols-7 gap-0.5 text-center" role="img" aria-label={kt("calendar")}>
      {span(7).map((d) => <span key={`d${d}`} className="py-1 text-sm font-bold text-body">{kt(`weekday.${d}`)}</span>)}
      {span(cells - from).map((i) => {
        const day = from + i - first + 1;
        if (day < 1 || day > days + (tail ? 1 : 0)) return <span key={i} />;
        const next = day > days, here = day === mark || next;
        return <span key={i} data-day={day} className={`grid h-8 place-items-center rounded-lg text-base font-bold tabular-nums ${here ? "bg-violet-700 text-white" : "bg-white text-slate-900"}`}>{next ? "1?" : day}</span>;
      })}
    </div>
  );
};

export const Price: React.FC<{ value: number }> = ({ value }) => <span className="whitespace-nowrap rounded-full bg-rose-700 px-2 text-base font-bold tabular-nums text-white">{grouped(value)} <span className="text-xl leading-none">៛</span></span>;
export const BillArt: React.FC<{ art: Of<"bill"> }> = ({ art: { have, paid, items } }) => (
  <div className="flex flex-wrap items-center justify-center gap-4">
    {have !== undefined && <span className="flex flex-col items-center gap-1 rounded-2xl border-2 border-emerald-700 bg-white px-4 py-2 text-emerald-900"><span className="text-sm font-bold">{kt(paid ? "paid" : "have")}</span><span className="text-2xl font-extrabold tabular-nums">{grouped(have)} ៛</span></span>}
    {items.map(({ name, price }, i) => <span key={i} className="flex flex-col items-center gap-1"><Picture name={name} className="size-14 object-contain" /><Price value={price} /></span>)}
  </div>
);
/** What a shop prints: each thing, the total, what was paid and the change. */
export const ReceiptArt: React.FC<{ art: Of<"receipt"> }> = ({ art: { items, total, paid, change } }) => {
  const row = (label: React.ReactNode, n: number, strong = false) => <span className={`flex items-center justify-between gap-4 ${strong ? "text-xl font-extrabold" : "text-lg font-bold"}`}><span>{label}</span><span className="tabular-nums">{grouped(n)} ៛</span></span>;
  return (
    <div className="flex w-full max-w-64 flex-col gap-1 rounded-lg bg-white px-4 py-3 text-slate-900 shadow-md">
      {items.map(({ name, price }, i) => <React.Fragment key={i}>{row(<Picture name={name} className="size-9 object-contain" />, price)}</React.Fragment>)}
      <span className="border-t-2 border-dashed border-slate-400" />
      {row(kt("total"), total, true)}
      {paid !== undefined && row(kt("paid"), paid)}
      {change !== undefined && row(kt("change"), change)}
    </div>
  );
};
