import React from "react";

/** A flat of a hundred, a rod of ten and a single one, all to the same scale and lit from above. */
const LOOK = [
  { base: "#059669", light: "#6ee7b7", line: "#064e3b" },
  { base: "#7c3aed", light: "#c4b5fd", line: "#4c1d95" },
  { base: "#0284c7", light: "#7dd3fc", line: "#0c4a6e" },
] as const;

/** `unit` is the side of a single one, in pixels. */
export const PlaceBlock: React.FC<{ place: 0 | 1 | 2; unit?: number }> = ({ place, unit = 4.4 }) => {
  const { base, light, line } = LOOK[place], w = place === 0 ? 10 : 1, h = place === 2 ? 1 : 10, side = place === 2 ? unit * 2.6 : unit;
  return (
    <svg viewBox={`-0.15 -0.15 ${w + 0.3} ${h + 0.3}`} width={w * side} height={h * side} aria-hidden="true" data-block={place} className="block shrink-0">
      <defs><linearGradient id={`g2-block-${place}`} x1={0} y1={0} x2={1} y2={1}><stop offset={0} stopColor={light} /><stop offset={0.45} stopColor={base} /><stop offset={1} stopColor={line} /></linearGradient></defs>
      <rect width={w} height={h} rx={0.18} fill={`url(#g2-block-${place})`} stroke={line} strokeWidth={0.22} />
      <path d={`${Array.from({ length: w - 1 }, (_, i) => `M${i + 1} 0V${h}`).join("")}${Array.from({ length: h - 1 }, (_, i) => `M0 ${i + 1}H${w}`).join("")}`} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={0.12} />
    </svg>
  );
};

/** A pile of one kind, set out so it can be counted: rods in fives, ones in fives. */
export const Pile: React.FC<{ place: 0 | 1 | 2; count: number; unit?: number }> = ({ place, count, unit }) => {
  const columns = place === 0 ? (count > 4 ? 3 : 2) : count > 10 && place === 1 ? 10 : 5;
  return (
    <span className="inline-grid justify-items-center gap-[3px]" style={{ gridTemplateColumns: `repeat(${Math.min(columns, Math.max(1, count))}, auto)` }} data-pile={count}>
      {Array.from({ length: count }, (_, i) => <PlaceBlock key={i} place={place} unit={unit} />)}
    </span>
  );
};

/** A number in blocks, biggest first. */
export const Blocks: React.FC<{ places: readonly number[]; unit?: number; label: string }> = ({ places, unit = 3.8, label }) => (
  <span className="flex flex-wrap items-end justify-center gap-4" role="img" aria-label={label}>
    {([0, 1, 2] as const).map((p) => places[p] > 0 && <Pile key={p} place={p} count={places[p]} unit={unit} />)}
  </span>
);
