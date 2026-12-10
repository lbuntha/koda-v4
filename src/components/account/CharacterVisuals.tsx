import React from "react";
import { motion, useReducedMotion } from "motion/react";

import { KodaFace } from "../KodaFace";

/**
 * Six tints, and no more.
 *
 * Enough that three or four characters are obviously distinct, few enough that
 * every one is checked against both themes. Each is a *tint*, not a brand
 * colour: the surface stays quiet and the ring carries the identity, because a
 * card that shouts is a card that competes with the one beside it.
 */
const TINTS = [
  { bg: "bg-indigo-50 dark:bg-indigo-500/15", ring: "ring-indigo-200 dark:ring-indigo-500/40", text: "text-indigo-700 dark:text-indigo-300" },
  { bg: "bg-emerald-50 dark:bg-emerald-500/15", ring: "ring-emerald-200 dark:ring-emerald-500/40", text: "text-emerald-700 dark:text-emerald-300" },
  { bg: "bg-teal-50 dark:bg-teal-500/15", ring: "ring-teal-200 dark:ring-teal-500/40", text: "text-teal-700 dark:text-teal-300" },
  { bg: "bg-sky-50 dark:bg-sky-500/15", ring: "ring-sky-200 dark:ring-sky-500/40", text: "text-sky-700 dark:text-sky-300" },
  { bg: "bg-rose-50 dark:bg-rose-500/15", ring: "ring-rose-200 dark:ring-rose-500/40", text: "text-rose-700 dark:text-rose-300" },
  { bg: "bg-violet-50 dark:bg-violet-500/15", ring: "ring-violet-200 dark:ring-violet-500/40", text: "text-violet-700 dark:text-violet-300" },
] as const;

export type CharacterTint = (typeof TINTS)[number];

/**
 * A stable tint for an id.
 *
 * Deterministic, so a character does not change colour between two screens or
 * between two loads of the same one — which would undo the whole point of
 * having a colour. A plain sum rather than a real hash: the input is a short
 * slug and the output space is six.
 */
export const tintFor = (personaId: string): CharacterTint => {
  let total = 0;
  for (let i = 0; i < personaId.length; i += 1) total += personaId.charCodeAt(i);
  return TINTS[total % TINTS.length];
};

/** Sizes an avatar is drawn at, so three screens cannot invent a fourth. */
const SIZES = {
  sm: "h-10 w-10",
  md: "h-14 w-14",
  lg: "h-20 w-20",
} as const;

const PIXELS: Record<keyof typeof SIZES, number> = { sm: 40, md: 56, lg: 80 };

/** The shared Koda portrait against each teacher’s existing roster tint. */
export const CharacterAvatar: React.FC<{
  personaId: string;
  size?: keyof typeof SIZES;
  muted?: boolean;
  animated?: boolean;
  className?: string;
}> = ({ personaId, size = "md", muted = false, animated = false, className = "" }) => {
  const reduceMotion = useReducedMotion();
  const tint = personaId === "koda" ? TINTS[5] : tintFor(personaId);

  return (
    <motion.span
      aria-hidden="true"
      className={[
        "inline-grid shrink-0 place-items-center rounded-full ring-1 ring-inset",
        SIZES[size],
        tint.bg,
        tint.ring,
        muted ? "opacity-50 grayscale" : "",
        className,
      ].join(" ")}
      whileHover={animated && !reduceMotion ? { y: -2, scale: 1.06, rotate: -3 } : undefined}
      transition={{ type: "spring", stiffness: 250, damping: 21, mass: 0.75 }}
    >
      <KodaFace size={Math.round(PIXELS[size] * 0.88)} />
    </motion.span>
  );
};
