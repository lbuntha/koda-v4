import React, { useEffect, useState } from "react";
import { X } from "lucide-react";
import { GLASS_CLOSE, glassChip } from "../ui/glass";
import type { ExploreMap, Flat } from "./types";

interface Props {
  map: ExploreMap;
  title: string;
  close: string;
  /** The name of a part of the place. */
  nameOf(zone: string): string;
  /** Where Koda is now. */
  where(): Flat;
  /** Parts Koda has been to; the others are still pale. */
  visited: ReadonlySet<string>;
  /** Hiding places already looked at in this search. */
  looked: ReadonlySet<string>;
  /** Parts where somebody hides, when the map is the clue. */
  marked?: ReadonlySet<string>;
  /** What a "?" on the map says to a screen reader. */
  unknown?: string;
  /** What the child has found, as a second page. */
  finds?: { title: string; count: string; page: React.ReactNode };
  onGo(zone: string): void;
  onClose(): void;
}

/** How much land the map shows: the steps of a short walk. */
const SPAN = 31;

/** The child's map in glass: paths, water, where Koda is. Tap a part and Koda walks there. */
export const ExploreMapPanel: React.FC<Props> = ({ map, title, close, nameOf, where, visited, looked, marked, unknown, finds, onGo, onClose }) => {
  const [page, setPage] = useState<"map" | "finds">("map");
  const [koda, setKoda] = useState<Flat>(where);
  useEffect(() => {
    const clock = window.setInterval(() => setKoda(where()), 300);
    return () => window.clearInterval(clock);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  /* The land round where Koda stood when the map was opened; a place further off shows at the edge, so the way there is clear. */
  const [{ left, back }] = useState(() => ({ left: koda.x - SPAN / 2, back: koda.z - SPAN * 0.6 }));
  const edge = (share: number) => `${Math.max(14, Math.min(86, share * 100))}%`;
  const inside = ({ x, z }: Flat) => x > left && x < left + SPAN && z > back && z < back + SPAN;
  const { colors, blocks } = map.drawing;
  const line = (points: readonly Flat[]) => points.map(({ x, z }) => `${x},${z}`).join(" ");
  const [wide, deep] = [SPAN, SPAN];
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-violet-950/20 p-3" onClick={onClose}>
      <div role="dialog" aria-label={title} onClick={(e) => e.stopPropagation()} className="koda-glass-strong koda-thought flex max-h-full max-w-full flex-col rounded-[2rem] p-3">
        <div className="flex items-center justify-between gap-2 pl-1">
          {finds ? (
            <div role="tablist" aria-label={title} className="flex min-w-0 gap-1.5">
              <button type="button" role="tab" aria-selected={page === "map"} onClick={() => setPage("map")} className={glassChip(page === "map")}>{title}</button>
              <button type="button" role="tab" aria-selected={page === "finds"} onClick={() => setPage("finds")} className={glassChip(page === "finds")}>{finds.title} {finds.count}</button>
            </div>
          ) : <h2 className="text-lg font-black text-slate-900">{title}</h2>}
          <button type="button" autoFocus onClick={onClose} aria-label={close} className={`${GLASS_CLOSE} shrink-0`}><X className="size-6" /></button>
        </div>
        {page === "finds" && finds ? <div className="mt-2 w-[26rem] max-w-full min-h-0 overflow-y-auto overscroll-contain rounded-2xl">{finds.page}</div> : <div className="relative mt-2 overflow-hidden rounded-3xl" style={{ aspectRatio: `${wide} / ${deep}`, height: "min(26rem, calc(100dvh - 300px), 88vw)", minHeight: "11rem" }}>
          <svg aria-hidden viewBox={`${left} ${back} ${wide} ${deep}`} className="absolute inset-0 size-full">
            <rect x={left} y={back} width={wide} height={deep} fill={colors.ground} opacity={0.75} />
            <g fill="none" strokeLinecap="round" strokeLinejoin="round">
              {map.drawing.water.map((river, i) => <polyline key={`w${i}`} points={line(river)} stroke={colors.water} strokeWidth={map.drawing.waterWidth} />)}
              {map.drawing.paths.map((path, i) => <polyline key={i} points={line(path)} stroke={colors.path} strokeWidth={1} />)}
            </g>
            {blocks.map(({ x, z, w, d, color }, i) => <rect key={i} x={x - w / 2} y={z - d / 2} width={w} height={d} rx={0.3} fill={color ?? "#b89a81"} />)}
            {map.drawing.bridges.map(({ x, z }) => <rect key={`${x},${z}`} x={x - 1.6} y={z - 0.7} width={3.2} height={1.4} rx={0.25} fill="#95623f" />)}
            {map.spots.map(({ id, x, z }) => <circle key={id} cx={x} cy={z} r={0.55} fill={looked.has(id) ? "#7c3aed" : "#4f9a3f"} stroke="#ffffff" strokeWidth={looked.has(id) ? 0.2 : 0.1} />)}
            <circle cx={koda.x} cy={koda.z} r={0.95} fill="#ffffff" />
            <circle cx={koda.x} cy={koda.z} r={0.7} fill="#7c3aed" />
          </svg>
          {map.zones.filter(({ id, name, x, z }) => (name && inside({ x, z })) || marked?.has(id)).map(({ id, name, x, z }) => (
            <button key={id} type="button" onClick={() => onGo(id)} style={{ left: edge((x - left) / wide), top: edge((z - back) / deep) }}
              className={`koda-press koda-glass-strong absolute min-h-11 max-w-[38%] -translate-x-1/2 -translate-y-1/2 rounded-full px-3 text-xs font-bold leading-tight text-slate-900 sm:text-sm ${marked?.has(id) ? "z-10 outline-4 outline-violet-500" : visited.has(id) ? "" : "opacity-80"}`}>
              {name && nameOf(name)}{marked?.has(id) ? <span aria-label={unknown} className={name ? "ml-1" : "text-lg"}>?</span> : null}
            </button>
          ))}
        </div>}
      </div>
    </div>
  );
};
