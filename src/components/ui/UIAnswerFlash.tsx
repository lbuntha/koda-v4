import React, { useEffect, useRef } from "react";
import { Check, RotateCcw } from "lucide-react";
import { themeSystem, type AnswerFlashTone } from "../../lib/themeSystem";
import { useSystem } from "../../lib/sync";
import { AnswerMascot, type AnswerReaction } from "./AnswerMascot";
import { UIBurst } from "./UIBurst";

export interface UIAnswerFlashProps {
  tone: AnswerFlashTone;
  reaction?: AnswerReaction;
  /** A few words. Read first, and often the only thing read. */
  title: string;
  /** One short sentence. */
  message?: string;
  retryVisual?: React.ReactNode;
  /** Shown as a reward chip, e.g. 20 for "+20 XP". */
  xpEarned?: number;
  /** The primary action. */
  actionLabel: string;
  onAction: () => void;
  /** Open the activity's worked example, when one is available. */
  exampleAction?: { label: string; onClick: () => void };
  /** A second, quieter choice under the main button (e.g. "Try again myself"). */
  secondaryAction?: { label: string; onClick: () => void };
}

/**
 * The verdict on an answer, flashed into the middle of the screen.
 *
 * A strip along the bottom was easy to miss on a big screen and crowded the
 * work on a phone. This pops up where the child is already looking: a big
 * medallion that says it before the words do (a tick that pops, or arrows
 * that give one gentle shake), a short title, and one button that already has
 * focus, so Enter or a tap moves on. A right answer also throws one burst of
 * confetti. Never colour alone — each tone has its own icon and words — and
 * every movement stops for a player who asked for less motion.
 *
 * Use it wisely — it is Koda's one way of giving a verdict, so it should mean
 * something every time it appears:
 *  - Once per answer the child has finished: right, or not yet. Not for a step
 *    inside an answer (a pair joined in a match, a letter traced): the board
 *    already shows that, and a pop-up on every step nags.
 *  - A wrong-answer verdict can carry one instruction supplied by the activity.
 *    Hints requested while working are shown beside the question instead.
 *  - Short words: a 2–4 word title and a short instruction.
 *  - Right moves on by itself (keep "Next" for a child who wants to go now);
 *    "Try again" only closes the card, so the child is back on the question.
 */
export const UIAnswerFlash: React.FC<UIAnswerFlashProps> = ({
  tone,
  reaction,
  title,
  message,
  retryVisual,
  xpEarned,
  actionLabel,
  onAction,
  exampleAction,
  secondaryAction,
}) => {
  const s = themeSystem.answerFlash;
  const button = useRef<HTMLButtonElement>(null);
  const Icon = tone === "correct" ? Check : RotateCcw;
  const { allows } = useSystem();
  const showMascot = (reaction || tone === "tryAgain") && allows("ui.kodaMascot");

  useEffect(() => {
    button.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className={s.layer}>
      <div className={s.scrim} aria-hidden="true" />
      <div
        className={`${s.card(tone)}${showMascot ? " koda-ask-glass max-h-[calc(100dvh-2rem-env(safe-area-inset-bottom))] overflow-y-auto" : retryVisual ? "max-h-[90dvh] overflow-y-auto" : ""}`}
        role="status"
        aria-live="polite"
      >
        {tone === "correct" && <UIBurst className="left-1/2 top-16" />}
        {showMascot ? <AnswerMascot reaction={reaction ?? "think"} /> : (
          <span className={s.medallion(tone)}>
            <Icon aria-hidden="true" strokeWidth={3} />
          </span>
        )}
        <p className={s.title}>{title}</p>
        {retryVisual}
        {message && (
          <p className={showMascot ? "koda-ask-frost mt-3 rounded-2xl border px-4 py-3 text-base leading-relaxed text-ink" : s.message}>
            {message}
          </p>
        )}
        {tone === "correct" && typeof xpEarned === "number" && xpEarned > 0 && (
          <span className={s.xp}>+{xpEarned} XP</span>
        )}
        <button ref={button} type="button" onClick={onAction} className={s.action(tone)}>
          {actionLabel}
        </button>
        {secondaryAction && (
          <button
            type="button"
            onClick={secondaryAction.onClick}
            className="mt-2 min-h-11 w-full rounded-xl px-3 text-sm font-semibold text-slate-700 hover:bg-slate-400/15 focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-slate-200"
          >
            {secondaryAction.label}
          </button>
        )}
        {exampleAction && (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={exampleAction.onClick}
            className="mt-2 min-h-11 w-full rounded-xl px-3 text-sm font-semibold text-violet-800 underline decoration-violet-400/60 underline-offset-4 hover:bg-violet-400/15 focus-visible:ring-2 focus-visible:ring-violet-500 dark:text-violet-200"
          >
            {exampleAction.label}
          </button>
        )}
      </div>
    </div>
  );
};
