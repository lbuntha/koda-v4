import React from "react";
import { FILL, Shape } from "../../early/drawn/shapes";
import { Picture } from "../../early/Picture";
import { INK } from "../../early/drawn/objects";
import { Maths } from "../maths";
import { timeText, type Art, type Point } from "../question";
import { kt, useSaid } from "../words";
import { Tally } from "./charts";
import { EDGE } from "./shapes";

type Of<K extends Art["is"]> = Extract<Art, { is: K }>;
const span = (n: number) => Array.from({ length: n }, (_, i) => i);
const PAINTS = ["purple", "blue", "green", "red"] as const;

/** A bar in equal parts, some coloured. */
export const Strip: React.FC<{ parts: number; shaded: number; at?: number }> = ({ parts, shaded, at = 0 }) => (
  <span className="flex h-11 w-full overflow-hidden rounded-lg border-[3px] border-slate-600 bg-white" role="img" aria-label={kt("strip", { n: parts, shaded })} data-strip={`${shaded}/${parts}`}>
    {span(parts).map((i) => <span key={i} className={`h-full flex-1 ${i ? "border-l-2 border-slate-600" : ""}`} style={i < shaded ? { background: `linear-gradient(180deg, rgba(255,255,255,.4), rgba(255,255,255,0) 50%), ${FILL[PAINTS[at % 4]]}` } : undefined} />)}
  </span>
);
export const StripsArt: React.FC<{ art: Of<"strips"> }> = ({ art: { rows } }) => (
  <span className="flex w-full flex-col gap-2">
    {rows.map(({ parts, shaded, label }, i) => <span key={i} className="flex items-center gap-3">{label && <span className="min-w-8 text-center text-xl font-extrabold text-ink"><Maths text={label} /></span>}<Strip parts={parts} shaded={shaded} at={i} /></span>)}
  </span>
);

/** One bar in parts. The sizes are only near enough to see which is more. */
export const ModelArt: React.FC<{ art: Of<"model"> }> = ({ art: { parts, total } }) => (
  <span className="flex w-full flex-col gap-1 text-lg font-extrabold tabular-nums">
    {total && <span className="text-center text-ink">{total}<span className="mt-0.5 block h-2 rounded-t-md border-x-[3px] border-t-[3px] border-slate-500" /></span>}
    <span className="flex gap-1">{parts.map(({ size, label }, i) => <span key={i} className={`grid h-12 min-w-9 place-items-center rounded-lg ${label === "?" ? "border-4 border-dashed border-violet-600 text-violet-700 dark:text-violet-300" : "text-white"}`} style={{ flex: size, ...(label === "?" ? {} : { background: FILL[PAINTS[i ? 1 : 0]] }) }}>{label}</span>)}</span>
  </span>
);

const middle = (points: readonly Point[]): Point => [points.reduce((s, p) => s + p[0], 0) / points.length, points.reduce((s, p) => s + p[1], 0) / points.length];
/** A shape by its corners, in any units: it is drawn to fill its box. */
export const FigureArt: React.FC<{ art: Of<"figure">; small?: boolean }> = ({ art: { points, labels, line, right, open, paint = "blue" }, small }) => {
  const all = line ? [...points, ...line] : points, xs = all.map((p) => p[0]), ys = all.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
  const wide = Math.max(...xs) - x0, high = Math.max(...ys) - y0, scale = Math.min(150 / Math.max(wide, 0.01), 100 / Math.max(high, 0.01)), room = labels ? (small ? 30 : 34) : 10, font = small ? 24 : 14;
  const at = ([x, y]: Point): Point => [room + (x - x0) * scale, room + (y - y0) * scale], p = points.map(at), [mx, my] = middle(p);
  const corner = () => {
    const c = p[right!], ends = [p[(right! + 1) % p.length], p[(right! + p.length - 1) % p.length]].map(([x, y]) => { const d = Math.hypot(x - c[0], y - c[1]); return [((x - c[0]) / d) * 13, ((y - c[1]) / d) * 13]; });
    return `M${c[0] + ends[0][0]} ${c[1] + ends[0][1]}l${ends[1][0]} ${ends[1][1]}L${c[0] + ends[1][0]} ${c[1] + ends[1][1]}`;
  };
  return (
    <svg viewBox={`0 0 ${wide * scale + room * 2} ${high * scale + room * 2}`} className={small ? "max-w-full" : "max-h-52 w-full max-w-64"} style={small ? { width: (wide * scale + room * 2) * (labels ? 0.5 : 0.56) } : undefined} role="img" aria-label={kt("figure")} data-figure={points.length}>
      {open ? <polyline points={p.join(" ")} fill="none" stroke={FILL[paint]} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" /> : <polygon points={p.join(" ")} fill={FILL[paint]} fillOpacity={0.3} stroke={EDGE[paint]} strokeWidth={3} strokeLinejoin="round" className="dark:stroke-sky-300" />}
      {right !== undefined && <path d={corner()} fill="none" stroke={FILL.red} strokeWidth={3} />}
      {line && <path d={`M${at(line[0])}L${at(line[1])}`} stroke={FILL.red} strokeWidth={6} strokeLinecap="round" data-line="" />}
      {labels?.map((label, i) => {
        if (!label) return null;
        const a = p[i], b = p[(i + 1) % p.length], mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n: Point = [(b[1] - a[1]) / d, (a[0] - b[0]) / d];
        const side = (mid[0] + n[0] - mx) ** 2 + (mid[1] + n[1] - my) ** 2 > (mid[0] - mx) ** 2 + (mid[1] - my) ** 2 ? 1 : -1;
        return <text key={i} x={mid[0] + n[0] * side * 19} y={mid[1] + n[1] * side * 15 + font / 2.8} textAnchor="middle" fontSize={font} fontWeight={800} className="fill-ink">{label}</text>;
      })}
    </svg>
  );
};

/** What a solid looks like opened out flat. */
export const NetArt: React.FC<{ art: Of<"net"> }> = ({ art }) => {
  const look = { fill: "#bae6fd", stroke: "#0369a1", strokeWidth: 0.07, strokeLinejoin: "round" as const };
  if ("cells" in art) {
    const w = Math.max(...art.cells.map((c) => c[0])) + 1, h = Math.max(...art.cells.map((c) => c[1])) + 1;
    return <svg viewBox={`-0.1 -0.1 ${w + 0.2} ${h + 0.2}`} className="h-24 max-w-full" aria-hidden="true" data-net={art.cells.length}>{art.cells.map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} {...look} />)}</svg>;
  }
  return (
    <svg viewBox="-0.1 -0.1 4.2 3.7" className="h-24 max-w-full" aria-hidden="true" data-net={art.of}>
      {art.of === "cylinder" && <><rect x={0.3} y={1.1} width={3.4} height={1.3} {...look} /><circle cx={2} cy={0.55} r={0.54} {...look} /><circle cx={2} cy={2.95} r={0.54} {...look} /></>}
      {art.of === "cone" && <><path d="M2 0.1L0.6 2.1A2.45 2.45 0 0 0 3.4 2.1z" {...look} /><circle cx={2} cy={3.02} r={0.48} {...look} /></>}
      {art.of === "pyramid" && <><rect x={1.45} y={1.2} width={1.1} height={1.1} {...look} /><path d="M1.45 1.2L2 0.05L2.55 1.2zM1.45 2.3L2 3.45L2.55 2.3zM1.45 1.2L0.3 1.75L1.45 2.3zM2.55 1.2L3.7 1.75L2.55 2.3z" {...look} /></>}
      {art.of === "box" && <>{[[0, 1.15, 0.7], [0.7, 1.15, 1.3], [2, 1.15, 0.7], [2.7, 1.15, 1.3]].map(([x, y, w]) => <rect key={x} x={x} y={y} width={w} height={1.1} {...look} />)}<rect x={0.7} y={0.45} width={1.3} height={0.7} {...look} /><rect x={0.7} y={2.25} width={1.3} height={0.7} {...look} /></>}
    </svg>
  );
};

export const ShapesArt: React.FC<{ art: Of<"shapes">; small?: boolean }> = ({ art: { tokens, bag }, small }) => (
  <span className={`flex flex-wrap items-center justify-center gap-1 ${bag ? "max-w-64 rounded-b-[2.5rem] rounded-t-xl border-4 border-slate-500 bg-white p-3" : ""}`} data-shapes={tokens.length}>
    {tokens.map((token, i) => (token !== "?" ? <Shape key={i} token={token} className={tokens.length > 8 ? "size-7" : tokens.length > 7 ? "size-8" : small && tokens.length === 1 ? "size-12" : "size-10"} /> : <span key={i} className="grid size-8 place-items-center rounded-lg border-[3px] border-dashed border-violet-600 text-xl font-extrabold text-violet-700 dark:text-violet-300">?</span>))}
  </span>
);

export const TimetableArt: React.FC<{ art: Of<"timetable"> }> = ({ art: { stops, times, find } }) => {
  const said = useSaid(), cell = "border-2 border-slate-300 px-1 py-2 text-center";
  return (
    <div className="flex w-full flex-col items-center gap-2">
      <table className="w-full border-collapse bg-white text-base font-bold tabular-nums text-slate-900">
        <thead><tr><th className={cell}><Picture name="bus" className="mx-auto size-8 object-contain" /></th>{stops.map((s, i) => <th key={i} scope="col" className={`${cell} bg-sky-100`}>{said(s)}</th>)}</tr></thead>
        <tbody>{times.map((row, i) => <tr key={i}><th scope="row" className={`${cell} bg-sky-100`}>{kt("bus", { n: i + 1 })}</th>{row.map((m, j) => <td key={j} className={cell}>{timeText(m)}</td>)}</tr>)}</tbody>
      </table>
      {find && <p className="rounded-full bg-violet-700 px-4 py-1.5 text-center text-base font-bold text-white">{said(find)}</p>}
    </div>
  );
};

/** Grams on a dial, or millilitres in a jug. What one small line is worth is the child's to work out. */
export const GaugeArt: React.FC<{ art: Of<"gauge"> }> = ({ art: { look, at, max, by, named } }) => {
  const ticks = span(Math.round(max / by) + 1).map((i) => i * by);
  if (look === "rain") {
    const y = (n: number) => 142 - (n / max) * 122;
    return (
      <svg viewBox="0 0 130 156" className="h-48" role="img" aria-label={kt("rainGauge")} data-at={at}>
        <path d="M26 4H84L72 18H38z" fill="#bae6fd" stroke="#0369a1" strokeWidth={3} strokeLinejoin="round" /><rect x={38} y={18} width={34} height={128} rx={6} fill="#f0f9ff" /><rect x={38} y={y(at)} width={34} height={146 - y(at)} rx={4} fill="#38bdf8" /><rect x={38} y={18} width={34} height={128} rx={6} fill="none" stroke="#0369a1" strokeWidth={3.5} />
        {ticks.map((n) => <path key={n} d={`M72 ${y(n)}h${named.includes(n) ? 12 : 7}`} className="stroke-ink" strokeWidth={named.includes(n) ? 2.4 : 1.4} />)}
        {named.map((n) => <text key={n} x={88} y={y(n) + 5} fontSize={14} fontWeight={800} className="fill-ink">{n}</text>)}
      </svg>
    );
  }
  if (look === "jug") {
    const y = (n: number) => 142 - (n / max) * 122;
    return (
      <svg viewBox="0 0 150 156" className="h-48" role="img" aria-label={kt("jug")} data-at={at}>
        <path d="M110 40Q140 40 138 72T108 112" fill="none" stroke="#0369a1" strokeWidth={7} />
        <path d="M18 8H112V140Q112 148 104 148H26Q18 148 18 140z" fill="#f0f9ff" /><path d={`M18 ${y(at)}H112V140Q112 148 104 148H26Q18 148 18 140z`} fill="#38bdf8" />
        <path d="M12 6L18 13V140Q18 148 26 148H104Q112 148 112 140V8" fill="none" stroke="#0369a1" strokeWidth={4} strokeLinejoin="round" />
        {ticks.slice(1).map((n) => <path key={n} d={`M112 ${y(n)}H${named.includes(n) ? 88 : 100}`} stroke={INK} strokeWidth={named.includes(n) ? 2.6 : 1.6} />)}
        {named.filter(Boolean).map((n) => <text key={n} x={84} y={y(n) + 5} textAnchor="end" fontSize={13} fontWeight={800} fill={INK} stroke="#fff" strokeWidth={3} paintOrder="stroke">{n} mL</text>)}
      </svg>
    );
  }
  const turn = (n: number) => -135 + (n / max) * 270;
  return (
    <svg viewBox="0 0 160 160" className="h-48" role="img" aria-label={kt("dial")} data-at={at}>
      <rect x={4} y={4} width={152} height={152} rx={24} fill={FILL.purple} /><circle cx={80} cy={80} r={68} fill="#fff" stroke="#4c1d95" strokeWidth={2} />
      {ticks.map((n) => <path key={n} d={`M80 15V${named.includes(n) ? 27 : 22}`} stroke={INK} strokeWidth={named.includes(n) ? 2.8 : 1.5} transform={`rotate(${turn(n)} 80 80)`} />)}
      {named.map((n) => <text key={n} x={80 + 42 * Math.sin((turn(n) * Math.PI) / 180)} y={85 - 42 * Math.cos((turn(n) * Math.PI) / 180)} textAnchor="middle" fontSize={13} fontWeight={800} fill={INK}>{n}</text>)}
      <text x={80} y={124} textAnchor="middle" fontSize={13} fontWeight={800} fill={INK}>g</text>
      <path d="M80 88V26" stroke={FILL.red} strokeWidth={3.4} strokeLinecap="round" transform={`rotate(${turn(at)} 80 80)`} /><circle cx={80} cy={80} r={5} fill={INK} />
    </svg>
  );
};

export const TalliesArt: React.FC<{ art: Of<"tallies"> }> = ({ art: { names, sets } }) => (
  <div className="flex w-full flex-col gap-1.5" role="img" aria-label={kt("table")}>
    {sets.map((counts, at) => (
      <span key={at} className="flex items-center gap-2 rounded-xl bg-white/80 px-2 py-1 dark:bg-white/10">
        <span className="w-14 shrink-0 text-sm font-bold text-ink">{kt("class", { n: at + 1 })}</span>
        <span className="grid flex-1 grid-cols-3 gap-1">{counts.map((n, i) => <span key={i} className="flex items-center gap-1"><Picture name={names[i]} className="size-6 shrink-0 object-contain" /><span className="w-12 origin-left scale-[0.54] [&>span]:flex-nowrap [&_svg]:shrink-0"><Tally count={n} /></span></span>)}</span>
      </span>
    ))}
  </div>
);
