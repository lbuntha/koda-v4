import React from "react";
import { Clock } from "lucide-react";

export interface UITimeAlertProps {
  /** A few words: "6 minutes left today". */
  title: string;
  /** One short sentence. */
  message?: string;
}

/**
 * A short heads-up over whatever is on screen: a soft violet flash, then a card
 * in the middle that fades away by itself (about 4 seconds, `ALERT_MS`).
 *
 * It never takes a tap: the whole layer lets touches through, so a child in the
 * middle of an answer carries on. For a passing notice only (time running low);
 * a verdict is `UIAnswerFlash`, a closed door is its own screen. Read out to
 * screen readers politely; every movement stops for less motion.
 */
export const UITimeAlert: React.FC<UITimeAlertProps> = ({ title, message }) => (
  <div role="status" aria-live="polite" className="pointer-events-none fixed inset-0 z-[70] grid place-items-center p-6">
    <div aria-hidden className="ui-time-flash absolute inset-0 bg-violet-500/30 dark:bg-violet-400/25" />
    <div className="ui-time-card relative flex max-w-sm items-center gap-4 rounded-3xl border-2 border-violet-200 bg-white/95 px-6 py-5 shadow-2xl dark:border-violet-800 dark:bg-slate-900/95">
      <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300">
        <Clock className="h-8 w-8" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-xl font-black text-ink">{title}</span>
        {message ? <span className="mt-0.5 block text-sm text-body">{message}</span> : null}
      </span>
    </div>
  </div>
);
