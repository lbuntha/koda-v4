import React from "react";
import type { PatternPlace } from "./pattern";
import { Picture } from "./Picture";

/*
 * Like Picture, imported from this file and not through the kit, so other skills never load the pictures.
 */

/** The widest a thing is drawn; a long row makes them smaller to fit. */
const SIZES = { board: "2.75rem", card: "2.25rem", single: "3.5rem" } as const;
/** The most that can be told apart across a phone. */
const ACROSS = 8;

export interface PatternRowProps {
  places: readonly PatternPlace[];
  /** `board` for the pattern itself, `card` for a few on an answer card, `single` for one alone. */
  size?: keyof typeof SIZES;
  /** How many places the beat has. A new line then starts with a whole part, never in the middle of one. */
  beat?: number;
  /** Places from here on are the child's own. */
  mine?: number;
}

/** A pattern of 3D pictures, with a dashed box where one is missing. The card or board around it carries the name. */
export const PatternRow: React.FC<PatternRowProps> = ({ places, size = "board", beat = 1, mine = Infinity }) => {
  const line = Math.min(places.length, Math.floor(ACROSS / beat) * beat);
  return (
    <span className="grid w-full justify-center gap-1" style={{ gridTemplateColumns: `repeat(${line}, minmax(0, ${SIZES[size]}))` }} data-pattern={places.length} data-line={line}>
      {places.map((name, i) => name
        ? <Picture key={i} name={name} className={`aspect-square w-full object-contain ${i >= mine ? "rounded-lg bg-violet-100 dark:bg-violet-900/60" : ""}`} />
        : <span key={i} className="grid aspect-square w-full place-items-center rounded-lg border-2 border-dashed border-violet-600 text-xl font-extrabold text-ink dark:border-violet-400" data-gap="">?</span>)}
    </span>
  );
};
