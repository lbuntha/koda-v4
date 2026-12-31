import React from "react";
import { FILL, type Paint } from "../../../kit/early/drawn/shapes";
import { edgesOf, squaresOf } from "../../internal/geometry";
import type { Art, PolyName } from "../../internal/question";
import { tx } from "../../internal/i18n";

type Of<K extends Art["is"]> = Extract<Art, { is: K }>;
export const EDGE: Record<Paint, string> = { red: "#881337", blue: "#0c4a6e", green: "#064e3b", purple: "#4c1d95" };

const POLY: Record<PolyName, string> = {
  triangle: "50,10 92,84 8,84", "right-triangle": "14,12 14,86 86,86", square: "16,16 84,16 84,84 16,84", rectangle: "5,28 95,28 95,72 5,72",
  trapezoid: "28,24 72,24 94,78 6,78", lean: "30,26 96,26 70,76 4,76", kite: "50,6 78,38 50,94 22,38",
  pentagon: "50,6 92,37 76,87 24,87 8,37", hexagon: "27,12 73,12 96,50 73,88 27,88 4,50", house: "50,6 90,42 90,92 10,92 10,42",
};
/** How many sides, and whether any corner is square. */
export const POLY_FACTS: Record<PolyName, { sides: number; square: boolean }> = {
  triangle: { sides: 3, square: false }, "right-triangle": { sides: 3, square: true }, square: { sides: 4, square: true }, rectangle: { sides: 4, square: true },
  trapezoid: { sides: 4, square: false }, lean: { sides: 4, square: false }, kite: { sides: 4, square: false }, pentagon: { sides: 5, square: false }, hexagon: { sides: 6, square: false }, house: { sides: 5, square: true },
};
export const PolyArt: React.FC<{ art: Of<"poly">; className?: string }> = ({ art: { name, paint, turn = 0 }, className = "size-24" }) => (
  <svg viewBox="-6 -6 112 112" className={className} aria-hidden="true" data-poly={name}>
    <polygon points={POLY[name]} fill={FILL[paint]} stroke={EDGE[paint]} strokeWidth={4} strokeLinejoin="round" transform={`rotate(${turn} 50 50)`} />
  </svg>
);

/** Squares side by side, all the same size. */
export const GridArt: React.FC<{ cols: number; rows: number; bite?: number; edge?: boolean; most?: number }> = ({ cols, rows, bite = 0, edge, most = cols }) => (
  <svg viewBox={`-0.15 -0.15 ${cols + 0.3} ${rows + 0.3}`} style={{ width: `${(cols / most) * 100}%`, maxWidth: cols * 40, maxHeight: 200 }} role="img" aria-label={tx("grid")}>
    {squaresOf(cols, rows, bite).map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} fill="#7dd3fc" stroke="#0369a1" strokeWidth={0.05} data-square="" />)}
    {edge && edgesOf(cols, rows, bite).filter((e) => e.outside).map(({ id, a, b }) => <path key={id} d={`M${a}L${b}`} stroke={FILL.red} strokeWidth={0.13} strokeLinecap="round" data-side="" />)}
  </svg>
);

/** Tiles laid on a sheet. With a fault one leaves a hole, or lies on another. */
export const TilesArt: React.FC<{ art: Of<"tiles"> }> = ({ art: { cols, rows, fault } }) => {
  const odd = cols + 1;
  return (
    <svg viewBox={`-0.1 -0.1 ${cols + 0.2} ${rows + 0.2}`} className="h-20 max-w-full" aria-hidden="true" data-tiles={fault ?? "right"}>
      <rect width={cols} height={rows} fill="#fff" stroke="#475569" strokeWidth={0.06} />
      {squaresOf(cols, rows).map(([x, y], i) => {
        const shift = i === odd ? (fault === "overlap" ? -0.4 : fault === "gap" ? 9 : 0) : 0;
        return shift === 9 ? null : <rect key={i} x={x + shift + 0.03} y={y + (shift ? 0.12 : 0.03)} width={0.94} height={0.94} rx={0.08} fill={FILL.blue} fillOpacity={i === odd && fault ? 0.85 : 1} stroke="#0c4a6e" strokeWidth={0.05} />;
      })}
    </svg>
  );
};
