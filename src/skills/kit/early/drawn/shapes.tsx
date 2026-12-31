import React from "react";

export type Paint = "red" | "blue" | "green" | "purple";
export type ShapeName = "triangle" | "square" | "rectangle" | "circle" | "pentagon" | "hexagon" | "half" | "slope" | "house" | "cone";
export interface Token { shape: ShapeName; paint: Paint; turn?: number }
/** How a shape is cut. The `bad` ones have unequal parts. */
export type Cut = "none" | "half-v" | "half-h" | "half-d" | "bad-half" | "thirds" | "cross" | "strips" | "x" | "bad-strips" | "bad-cross";
export interface Parts { shape: "circle" | "square" | "rectangle"; cut: Cut; paint: Paint; shaded?: number }

/** Strong colours that stay readable on light and dark, and never yellow. */
export const FILL: Record<Paint, string> = { red: "#e11d48", blue: "#0284c7", green: "#059669", purple: "#7c3aed" };
const EDGE: Record<Paint, string> = { red: "#881337", blue: "#0c4a6e", green: "#064e3b", purple: "#4c1d95" };

const ring = (sides: number, spin = -90) => Array.from({ length: sides }, (_, i) => {
  const a = ((spin + (360 / sides) * i) * Math.PI) / 180;
  return `${(50 + 44 * Math.cos(a)).toFixed(1)},${(50 + 44 * Math.sin(a)).toFixed(1)}`;
}).join(" ");
const POINTS: Partial<Record<ShapeName, string>> = {
  triangle: "50,10 92,86 8,86", slope: "12,14 12,88 86,88", square: "14,14 86,14 86,86 14,86", rectangle: "4,26 96,26 96,74 4,74",
  pentagon: ring(5), hexagon: ring(6, 0), house: "50,4 92,42 80,42 80,96 20,96 20,42 8,42",
};
const PATHS: Partial<Record<ShapeName, string>> = {
  circle: "M50 8a42 42 0 1 0 .01 0z", half: "M8 70a42 42 0 0 1 84 0z", cone: "M22 40a28 28 0 0 1 56 0L50 97z",
};

export const Shape: React.FC<{ token: Token; className?: string; /** Only its outline matters: any colour will do. */ plain?: boolean }> = ({ token: { shape, paint, turn = 0 }, className = "size-full", plain }) => {
  const look = { fill: plain ? "#cbd5e1" : FILL[paint], stroke: plain ? "#475569" : EDGE[paint], strokeWidth: 3, strokeLinejoin: "round" as const, transform: `rotate(${turn} 50 50)` };
  return (
    <svg viewBox="-6 -6 112 112" className={className} aria-hidden="true" data-shape={shape} data-paint={paint}>
      {POINTS[shape] ? <polygon points={POINTS[shape]} {...look} /> : <path d={PATHS[shape]} {...look} />}
    </svg>
  );
};

/** The box each whole fills. */
const BOX: Record<Parts["shape"], [x: number, y: number, w: number, h: number]> = { circle: [6, 6, 88, 88], square: [8, 8, 84, 84], rectangle: [2, 20, 96, 60] };
type Point = [number, number];
const box = (x: number, y: number, w: number, h: number): Point[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const across = (...stops: number[]): Point[][] => stops.slice(1).map((s, i) => box(stops[i], 0, s - stops[i], 1));
/** The pieces of each cut, in a unit square laid over the whole. */
export const PIECES: Record<Cut, Point[][]> = {
  none: [box(0, 0, 1, 1)],
  "half-v": across(0, 0.5, 1),
  "half-h": [box(0, 0, 1, 0.5), box(0, 0.5, 1, 0.5)],
  "half-d": [[[0, 0], [1, 0], [0, 1]], [[1, 0], [1, 1], [0, 1]]],
  "bad-half": across(0, 0.3, 1),
  thirds: across(0, 1 / 3, 2 / 3, 1),
  cross: [box(0, 0, 0.5, 0.5), box(0.5, 0, 0.5, 0.5), box(0.5, 0.5, 0.5, 0.5), box(0, 0.5, 0.5, 0.5)],
  strips: across(0, 0.25, 0.5, 0.75, 1),
  x: [[[0, 0], [1, 0], [0.5, 0.5]], [[1, 0], [1, 1], [0.5, 0.5]], [[1, 1], [0, 1], [0.5, 0.5]], [[0, 1], [0, 0], [0.5, 0.5]]],
  "bad-strips": across(0, 0.15, 0.5, 0.7, 1),
  "bad-cross": [box(0, 0, 0.3, 0.35), box(0.3, 0, 0.7, 0.35), box(0.3, 0.35, 0.7, 0.65), box(0, 0.35, 0.3, 0.65)],
};

/** A whole, cut into parts, some of them coloured in. */
export const PartsArt: React.FC<{ art: Parts; className?: string }> = ({ art: { shape, cut, paint, shaded = 0 }, className = "size-full" }) => {
  const id = React.useId(), [x, y, w, h] = BOX[shape];
  const outline = shape === "circle" ? <ellipse cx={50} cy={50} rx={44} ry={44} /> : <rect x={x} y={y} width={w} height={h} rx={2} />;
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true" data-cut={cut}>
      <clipPath id={id}>{outline}</clipPath>
      <g clipPath={`url(#${id})`}>
        {PIECES[cut].map((piece, i) => (
          <polygon key={i} points={piece.map(([px, py]) => `${x + px * w},${y + py * h}`).join(" ")} fill={i < shaded ? FILL[paint] : "#ffffff"} stroke={EDGE[paint]} strokeWidth={2.5} />
        ))}
      </g>
      <g fill="none" stroke={EDGE[paint]} strokeWidth={4}>{outline}</g>
    </svg>
  );
};
