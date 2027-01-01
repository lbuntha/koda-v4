import React from "react";

/** A single one, a rod of ten, a flat of a hundred and a cube of a thousand, all to the same scale and lit from above. */
const LOOK = [
  { base: "#0284c7", light: "#7dd3fc", line: "#0c4a6e" },
  { base: "#7c3aed", light: "#c4b5fd", line: "#4c1d95" },
  { base: "#059669", light: "#6ee7b7", line: "#064e3b" },
  { base: "#e11d48", light: "#fda4af", line: "#881337" },
] as const;

/** How many zeros it is worth: 0 is a one, 3 is a thousand. */
export type Power = 0 | 1 | 2 | 3;
const powerAt = (at: number, width: number) => (width - 1 - at) as Power;

/** `unit` is the side of a single one, in pixels. */
export const PlaceBlock: React.FC<{ power: Power; unit?: number }> = ({ power, unit = 4.4 }) => {
  const { base, light, line } = LOOK[power], w = power > 1 ? 10 : 1, h = power ? 10 : 1, side = power ? unit : unit * 2.6, deep = power === 3 ? 3 : 0;
  return (
    <svg viewBox={`-0.15 ${-0.15 - deep} ${w + deep + 0.3} ${h + deep + 0.3}`} width={(w + deep) * side} height={(h + deep) * side} aria-hidden="true" data-block={power} className="block shrink-0">
      <defs><linearGradient id={`board-block-${power}`} x1={0} y1={0} x2={1} y2={1}><stop offset={0} stopColor={light} /><stop offset={0.45} stopColor={base} /><stop offset={1} stopColor={line} /></linearGradient></defs>
      {deep > 0 && <><path d={`M0 0L${deep} ${-deep}H${w + deep}L${w} 0z`} fill={light} stroke={line} strokeWidth={0.22} /><path d={`M${w} 0L${w + deep} ${-deep}V${h - deep}L${w} ${h}z`} fill={line} stroke={line} strokeWidth={0.22} /></>}
      <rect width={w} height={h} rx={0.18} fill={`url(#board-block-${power})`} stroke={line} strokeWidth={0.22} />
      <path d={`${Array.from({ length: w - 1 }, (_, i) => `M${i + 1} 0V${h}`).join("")}${Array.from({ length: h - 1 }, (_, i) => `M0 ${i + 1}H${w}`).join("")}`} stroke="#ffffff" strokeOpacity={0.55} strokeWidth={0.12} />
    </svg>
  );
};

/** A pile of one kind, set out so it can be counted: rods in fives, ones in fives. */
export const Pile: React.FC<{ power: Power; count: number; unit?: number; narrow?: boolean }> = ({ power, count, unit, narrow }) => {
  const columns = power > 1 ? (count > 4 && !narrow ? 3 : 2) : count > 10 && power === 1 && !narrow ? 10 : 5;
  return (
    <span className="inline-grid justify-items-center gap-[3px]" style={{ gridTemplateColumns: `repeat(${Math.min(columns, Math.max(1, count))}, auto)` }} data-pile={count}>
      {Array.from({ length: count }, (_, i) => <PlaceBlock key={i} power={power} unit={unit} />)}
    </span>
  );
};

/** A number in blocks, biggest first. */
export const Blocks: React.FC<{ places: readonly number[]; unit?: number; label: string }> = ({ places, unit = 3.8, label }) => (
  <span className="flex flex-wrap items-end justify-center gap-4" role="img" aria-label={label}>
    {places.map((count, at) => count > 0 && <Pile key={at} power={powerAt(at, places.length)} count={count} unit={unit} />)}
  </span>
);
