import React from "react";
import { Picture } from "./Picture";

/*
 * Amounts a child can count: one small picture for each. Shared by the
 * science and world lessons in place of tables of numbers. Import this file
 * directly, as with Picture, so other skills never load the picture list.
 */

/** Plain blocks, for an amount no picture shows truly. */
export const BLOCKS = "blocks";
/** A picture per unit, or a list with one picture for each value. */
export type Look = string | string[];

export const Tally: React.FC<{ look: Look; value: number }> = ({ look, value }) => {
  if (Array.isArray(look)) return <Picture name={look[(value - 1) % look.length]} className="mx-auto h-9 w-9 object-contain" />;
  return (
    <div className="flex flex-wrap justify-center gap-0.5">
      {Array.from({ length: value }, (_, i) =>
        look === BLOCKS ? <span key={i} className="h-3.5 w-3.5 rounded-[3px] bg-violet-600" /> : <Picture key={i} name={look} className="h-5 w-5 object-contain" />,
      )}
    </div>
  );
};

/** One plan or setup: its name, and a drawn row for each thing it holds. */
export const TallyCard: React.FC<{ name: string; fields?: string[]; looks: Look[]; values: number[]; className?: string }> = ({ name, fields = [], looks, values, className = "" }) => (
  <div className={className}>
    <b>{name}</b>
    {values.map((v, i) => (
      <div key={i} className="mt-1">
        <div className="text-xs font-semibold text-muted">
          {fields[i]} {!Array.isArray(looks[i]) && v}
        </div>
        <Tally look={looks[i]} value={v} />
      </div>
    ))}
  </div>
);

/** A glass holding `value` of up to 20. */
export const Cup: React.FC<{ value: number; fill?: string }> = ({ value, fill = "#38a7e0" }) => (
  <svg viewBox="0 0 80 90" className="mx-auto h-20" aria-hidden="true">
    <rect x="13" y={84 - value * 3.8} width="54" height={value * 3.8} fill={fill} />
    <path d="M10 6 V86 H70 V6" stroke="#64748b" strokeWidth="4" strokeLinejoin="round" fill="none" />
  </svg>
);
