import React from "react";
import { Picture } from "../../early/Picture";
import type { Art, Line } from "../question";
import { kt, useSaid } from "../words";
import type { Plan } from "./streets";
import local from "./local.svg";
import region from "./region.svg";
import world from "./world.svg";

const span = (n: number) => Array.from({ length: n }, (_, i) => i);
const B = 60;
type Of<K extends Art["is"]> = Extract<Art, { is: K }>;

/** Streets seen from above, north at the top. `children` lies over it, in percent. */
export const StreetMap: React.FC<{ plan: Plan; path?: readonly number[]; done?: boolean; small?: boolean; children?: React.ReactNode }> = ({ plan, path = [], done, small, children }) => {
  const { cols, rows, places, closed = [], river, metres } = plan, w = cols * B, h = rows * B;
  const x = (n: number) => (n % cols) * B + B / 2, y = (n: number) => Math.floor(n / cols) * B + B / 2;
  const roads = [...span(rows).map((r) => `M${B / 2} ${r * B + B / 2}H${w - B / 2}`)];
  for (let n = 0; n + cols < cols * rows; n += 1) if (!river || Math.floor(n / cols) !== river.after || river.bridges.includes(n % cols)) roads.push(`M${x(n)} ${y(n)}V${y(n) + B}`);
  const mid = river ? (river.after + 1) * B : 0;
  return (
    <figure className="w-full" data-path={path.join("-")}>
      <div className="relative w-full overflow-hidden rounded-2xl border-2 border-emerald-700/40" style={{ aspectRatio: `${w} / ${h}` }}>
        <svg viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 size-full" role="img" aria-label={kt("streetMap")}>
          <rect width={w} height={h} fill="#cdebd3" />
          {river && <path d={`M0 ${mid - 11}Q${w / 4} ${mid - 17} ${w / 2} ${mid - 11}T${w} ${mid - 11}V${mid + 11}Q${(w * 3) / 4} ${mid + 17} ${w / 2} ${mid + 11}T0 ${mid + 11}Z`} fill="#7cc4f5" stroke="#3b82c4" strokeWidth={1.5} />}
          <path d={roads.join("")} stroke="#64748b" strokeWidth={15} strokeLinecap="round" />
          <path d={roads.join("")} stroke="#fff" strokeWidth={11.5} strokeLinecap="round" />
          {river?.bridges.map((c) => <g key={c} data-bridge={c}><rect x={c * B + B / 2 - 11} y={mid - 17} width={22} height={34} rx={3} fill="#b07a4f" stroke="#6b4226" strokeWidth={2} />{[-9, 0, 9].map((d) => <path key={d} d={`M${c * B + B / 2 - 11} ${mid + d}h22`} stroke="#6b4226" strokeWidth={1.2} />)}
            {river.under?.includes(c) && <g data-under={c}><rect x={c * B + B / 2 - 16} y={mid - 10} width={32} height={20} rx={8} fill="#5fb0ea" opacity={0.92} /><path d={`M${c * B + B / 2 - 7} ${mid - 7}l14 14m0 -14l-14 14`} stroke="#be123c" strokeWidth={4.5} strokeLinecap="round" /></g>}</g>)}
          {closed.map(([p, q], i) => <g key={i} transform={`translate(${(x(p) + x(q)) / 2} ${(y(p) + y(q)) / 2})`} data-closed={`${p}-${q}`}><circle r={11} fill="#fff" stroke="#be123c" strokeWidth={2.5} /><path d="M-5 -5L5 5M5 -5L-5 5" stroke="#be123c" strokeWidth={4} strokeLinecap="round" /></g>)}
          {path.length > 1 && <polyline points={path.map((n) => `${x(n)},${y(n)}`).join(" ")} fill="none" stroke={done ? "#059669" : "#7c3aed"} strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" />}
          <g transform={`translate(${w - 13} 15)`}><path d="M0 -11L5 2H-5Z" fill="#1e293b" /><text y={13} textAnchor="middle" fontSize={11} fontWeight={800} fill="#1e293b">N</text></g>
        </svg>
        {places.map(({ at, name, letter }) => (
          <span key={at} className="pointer-events-none absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-slate-500 bg-white" style={{ left: `${(x(at) / w) * 100}%`, top: `${(y(at) / h) * 100}%`, width: `${66 / cols}%`, aspectRatio: "1" }} data-place={at}>
            {name ? <Picture name={name} className="size-[86%] object-contain" /> : <b className={`${small ? "text-sm" : "text-xl"} font-extrabold text-slate-900`}>{letter}</b>}
          </span>
        ))}
        {children}
      </div>
      {metres && <figcaption className="mt-1.5 flex items-center gap-2 text-base font-bold text-ink"><svg viewBox={`0 0 ${w} 12`} className="h-3" style={{ width: `${100 / cols}%` }} preserveAspectRatio="none" aria-hidden="true"><path d={`M2 0V12M${w - 2} 0V12M2 6H${w - 2}`} stroke="currentColor" strokeWidth={3} vectorEffect="non-scaling-stroke" fill="none" /></svg>{kt("oneBlock", { n: metres })}</figcaption>}
    </figure>
  );
};
export const StreetsArt: React.FC<{ art: Of<"streets"> }> = ({ art: { maps } }) => {
  const said = useSaid();
  return <div className={`grid w-full items-end gap-2.5 ${maps.length > 1 ? "grid-cols-2" : ""}`}>{maps.map(({ title, plan, path }, i) => <div key={i} className="min-w-0">{title && <p className="pb-1 text-center text-lg font-extrabold text-ink">{said(title)}</p>}<StreetMap plan={plan} path={path} small={maps.length > 1} /></div>)}</div>;
};

/** The real maps, each with the corners it was cut at: west, north, east, south. */
export type MapName = "world" | "region" | "cambodia";
const MAPS: Record<MapName, { src: string; box: [number, number, number, number]; ratio: string }> = {
  world: { src: world, box: [-180, 90, 180, -90], ratio: "2 / 1.15" },
  region: { src: region, box: [96, 24, 112, 6], ratio: "16 / 17" },
  cambodia: { src: local, box: [101.8, 14.9, 107.9, 10.1], ratio: "6.1 / 4.9" },
};
export type Spot = [lon: number, lat: number];
export const placed = (map: MapName, [lon, lat]: Spot): [x: number, y: number] => { const [w, n, e, s] = MAPS[map].box; return [((lon - w) / (e - w)) * 100, ((n - lat) / (n - s)) * 100]; };
const SAP: Spot[] = [[104.5, 12.45], [104.67, 12.25], [104.72, 11.98], [104.85, 11.75], [104.92, 11.56]];
const LAKE: Spot[] = [[103.55, 13.2], [103.75, 13.25], [104.0, 13.05], [104.25, 12.75], [104.5, 12.5], [104.55, 12.4], [104.35, 12.4], [104.1, 12.6], [103.85, 12.75], [103.6, 12.95]];
export interface MapLabel { at: Spot; line?: Line; letter?: string }

/** A real map with names on it. `children` lies over it, in percent. */
export const WorldMap: React.FC<{ map: MapName; labels?: readonly MapLabel[]; path?: readonly Spot[]; halves?: boolean; children?: React.ReactNode }> = ({ map, labels = [], path, halves, children }) => {
  const said = useSaid(), at = (spot: Spot) => placed(map, spot), points = (list: readonly Spot[]) => list.map((s) => at(s).join(",")).join(" ");
  return (
    <div className={`relative mx-auto overflow-hidden rounded-2xl border-2 border-sky-400 bg-sky-200 ${map === "region" ? "w-5/6" : "w-full"}`} style={{ aspectRatio: MAPS[map].ratio }} role="img" aria-label={kt(`map.${map}`)}>
      <img src={MAPS[map].src} alt="" draggable={false} className="absolute inset-0 size-full" />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden="true">
        {map === "cambodia" && <polygon points={points(LAKE)} fill="#6bb8ee" stroke="#257ac0" strokeWidth={1.2} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
        {map === "cambodia" && <polyline points={points(SAP)} fill="none" stroke="#257ac0" strokeWidth={2.4} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />}
        {halves && <path d="M0 50H100M50 0V100" stroke="#be123c" strokeWidth={3} vectorEffect="non-scaling-stroke" />}
        {path && <polyline points={points(path)} fill="none" stroke="#7c3aed" strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />}
      </svg>
      {path?.map((s, i) => <span key={i} className={`absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white ${i ? "bg-violet-700" : "bg-emerald-600"}`} style={{ left: `${at(s)[0]}%`, top: `${at(s)[1]}%` }} />)}
      {labels.map(({ at: s, line, letter }, i) => <span key={i} className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded bg-white/80 px-1 text-xs font-extrabold leading-snug text-slate-900" style={{ left: `${at(s)[0]}%`, top: `${at(s)[1]}%` }}>{line ? said(line) : letter}</span>)}
      <span className="absolute right-1.5 top-1 rounded bg-white/80 px-1 text-xs font-extrabold text-slate-900">N ↑</span>
      {children}
    </div>
  );
};
