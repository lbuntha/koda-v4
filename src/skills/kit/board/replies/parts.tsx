import React from "react";
import { Minus, Plus } from "lucide-react";
import { Press, QUIET } from "../../early";
import { MOVES, type Made } from "../answers";
import { toKhmer } from "../numerals";
import { grouped } from "../question";
import { kt } from "../words";

export const span = (n: number) => Array.from({ length: n }, (_, i) => i);
export const edge = (solved: boolean) => (solved ? "border-emerald-500" : "border-sky-200 dark:border-sky-800");
/** Where the child works. */
export const TRAY = "w-full rounded-3xl border-4 bg-sky-50 p-3 dark:bg-sky-950/40";
export type Move = (change: (now: Made) => Made | null) => void;

/** A box to type in; tap it to type there next. */
export const Box: React.FC<{ at: number; made: Made; live: boolean; solved: boolean; move: Move; small?: boolean; khmer?: boolean; comma?: boolean; label?: string }> = ({ at, made, live, solved, move, small, khmer, comma, label }) => {
  const value = made.boxes[at] ?? "", here = made.at === at && !solved;
  return (
    <button type="button" data-early={`box-${at}`} onClick={() => made.at !== at && move(MOVES.box(at))} disabled={!live}
      aria-label={`${label ?? kt("boxN", { n: at + 1 })}: ${value || kt("nothing")}`}
      className={`inline-grid touch-manipulation place-items-center rounded-2xl border-4 bg-surface px-1.5 align-middle font-extrabold tabular-nums text-ink focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600
        ${small ? "min-h-12 min-w-12 text-xl" : "min-h-14 min-w-16 text-3xl"} ${solved ? "border-emerald-500" : here ? "border-violet-600" : "border-line"}`}>
      {khmer ? toKhmer(value) : comma && value ? grouped(Number(value)) : value}
    </button>
  );
};

/** One more, or one less. */
export const Stepper: React.FC<{ name: string; less: () => void; more: () => void; live: boolean; label: string; upright?: boolean }> = ({ name, less, more, live, label, upright }) => (
  <span className={`flex gap-2 ${upright ? "w-full flex-col-reverse items-center" : ""}`}>
    <Press name={`${name}-less`} label={`${label}: ${kt("oneLess")}`} onClick={less} disabled={!live} className={`grid w-12 place-items-center ${QUIET}`}><Minus size={24} strokeWidth={3} aria-hidden="true" /></Press>
    <Press name={`${name}-more`} label={`${label}: ${kt("oneMore")}`} onClick={more} disabled={!live} className={`grid w-12 place-items-center ${QUIET}`}><Plus size={24} strokeWidth={3} aria-hidden="true" /></Press>
  </span>
);

/** A word to tap, one of two or three: it stays on. */
export const Say: React.FC<{ options: { value: number; words: string }[]; made: Made; live: boolean; solved: boolean; move: Move }> = ({ options, made, live, solved, move }) => (
  <div className="grid w-full grid-cols-2 gap-2">
    {options.map(({ value, words }) => {
      const on = made.held === value;
      return (
        <Press key={value} name={`say-${value}`} pressed={on} onClick={() => move(MOVES.say(value))} disabled={!live}
          className={`border-4 px-3 text-lg font-bold ${on ? (solved ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-violet-600 bg-violet-50 text-violet-900") : "border-line bg-surface text-ink"}`}>{words}</Press>
      );
    })}
  </div>
);
