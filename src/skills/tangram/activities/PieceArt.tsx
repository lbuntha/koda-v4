import { useId } from "react";
import { PIECES, type Point } from "../internal/geometry";

export const points = (polygon: readonly Point[]) => polygon.map(([x, y]) => `${x},${y}`).join(" ");

export function PieceArt({ piece, polygon, preview = false }: {
  piece: number;
  polygon: readonly Point[];
  preview?: boolean;
}) {
  const { color, edge } = PIECES[piece];
  const gradient = useId();
  return (
    <g>
      <defs>
        <linearGradient id={gradient} x1="0%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor={color} stopOpacity=".57" />
          <stop offset="45%" stopColor={color} />
          <stop offset="100%" stopColor={edge} />
        </linearGradient>
      </defs>
      <polygon points={points(polygon)} fill={`url(#${gradient})`} stroke={edge} strokeWidth=".075" strokeLinejoin="round" />
      <polyline points={points(polygon.slice(0, 3))} fill="none" stroke="white" opacity=".42"
        strokeWidth=".035" strokeLinecap="round" strokeLinejoin="round" />
      {preview && <polygon points={points(polygon)} fill="none" stroke="white" strokeWidth=".065"
        strokeDasharray=".18 .11" strokeLinejoin="round" />}
    </g>
  );
}
