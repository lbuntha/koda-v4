import React from "react";
import { translate } from "../../../lib/i18n";

/**
 * The look of "Let's do it together", shared by every skill.
 *
 * `TOGETHER_RING` marks the one thing to tap next — the same violet ring in
 * every activity, so a child who has met it once knows it everywhere.
 * `TogetherCue` is the one short line above the work ("Tap the glowing dot").
 * Activities pass their own words when the thing has a name (dot, box, hop);
 * the default fits anything.
 */
export const TOGETHER_RING = "ring-4 ring-violet-600 ring-offset-2 ring-offset-white dark:ring-offset-slate-900";

/** Something not yet reached in the walk-through: there, but quiet. */
export const TOGETHER_WAITING = "opacity-45";

export const TogetherCue: React.FC<{ text?: string; className?: string }> = ({ text, className = "" }) => (
  <p role="status" className={`text-center text-sm font-bold text-violet-800 dark:text-violet-200 ${className}`}>
    {text ?? translate("round.together.tap")}
  </p>
);
