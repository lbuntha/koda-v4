import React from "react";
import type { PatternPlace } from "./pattern";
import { Picture } from "./Picture";

/*
 * Like Picture, imported from this file and not through the kit, so other skills never load the pictures.
 */

const SIZES = {
  /** On the board. */
  board: { thing: "size-11", gap: "size-10" },
  /** A few together on an answer card. */
  card: { thing: "size-9", gap: "size-8" },
  /** One alone on an answer card. */
  single: { thing: "size-14", gap: "size-14" },
} as const;

export interface PatternRowProps {
  places: readonly PatternPlace[];
  size?: keyof typeof SIZES;
}

/** A pattern of 3D pictures, with a dashed box where one is missing. The card or board around it carries the name. */
export const PatternRow: React.FC<PatternRowProps> = ({ places, size = "board" }) => (
  <span className="flex flex-wrap justify-center gap-1" data-pattern={places.length}>
    {places.map((name, i) => name
      ? <Picture key={i} name={name} className={`object-contain ${SIZES[size].thing}`} />
      : <span key={i} className={`grid place-items-center rounded-lg border-2 border-dashed border-violet-600 text-xl font-extrabold text-ink dark:border-violet-400 ${SIZES[size].gap}`} data-gap="">?</span>)}
  </span>
);
