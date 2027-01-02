import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Check, RotateCcw } from "lucide-react";
import type { RoundFeedbackView } from "../chrome/SkillRound";
import type { Verdict3D } from "./effects/verdict";

interface VerdictControlsProps {
  view: RoundFeedbackView;
  /** The stage the 3D scene draws in: the buttons sit on it (and stay there in full screen). */
  stage: HTMLElement | null;
  /** Hands the verdict to the scene's World3D (`verdict` prop); null when it goes. */
  onVerdict(verdict: Verdict3D | null): void;
  /** Show the words on a glass card, not on the 3D board. */
  glass?: boolean;
}

/**
 * The 3D answer moment's controls, for a SkillRound `feedbackView`: the scene
 * shows the verdict board, star and confetti; this puts the Next / Try again
 * button (and "see an example") on the stage, big and easy to tap, and tells
 * a screen reader what happened.
 */
export const VerdictControls: React.FC<VerdictControlsProps> = ({ view, stage, onVerdict, glass = false }) => {
  useEffect(() => {
    onVerdict({ key: view.key, tone: view.tone, title: view.title, message: view.message, ...(glass && { noBoard: true }) });
    return () => onVerdict(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.key, view.message]);
  if (!stage) return null;
  const correct = view.tone === "correct";
  return createPortal(
    <>
    {glass && (
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 z-40 flex justify-center px-3 pt-[calc(1rem+env(safe-area-inset-top))]">
        <div className="koda-glass-strong koda-thought flex w-full max-w-sm items-center gap-3.5 rounded-[2rem] p-4">
          <span className={`grid size-14 shrink-0 place-items-center rounded-full text-white ring-4 ring-white/60 ${correct ? "bg-gradient-to-b from-emerald-500 to-emerald-700" : "bg-gradient-to-b from-violet-500 to-violet-700"}`}>
            {correct ? <Check className="size-8" strokeWidth={3.5} /> : <RotateCcw className="size-7" strokeWidth={3} />}
          </span>
          <span className="min-w-0">
            <span className={`block text-xl font-black leading-tight ${correct ? "text-emerald-900" : "text-violet-900"}`}>{view.title}</span>
            {view.message && <span className="mt-1 block text-base font-semibold leading-snug text-slate-800">{view.message}</span>}
          </span>
        </div>
      </div>
    )}
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <p className="sr-only" role={correct ? "status" : "alert"}>
        {view.title}
        {view.message ? `. ${view.message}` : ""}
      </p>
      <button
        type="button"
        onClick={view.onAction}
        autoFocus
        className={
          glass
            ? `koda-glass-strong koda-press pointer-events-auto flex min-h-14 w-full max-w-64 items-center justify-center gap-2 rounded-full px-6 text-xl font-black focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-500 ${correct ? "text-emerald-900" : "text-violet-900"}`
            : `pointer-events-auto h-14 w-full max-w-xs rounded-2xl text-xl font-extrabold text-white shadow-[0_6px_0_rgba(0,0,0,0.18)] transition active:translate-y-1 active:shadow-none ${correct ? "bg-emerald-600" : "bg-violet-600"}`
        }
      >
        {view.actionLabel}
        {glass && correct && <ArrowRight aria-hidden className="size-6" strokeWidth={3} />}
      </button>
      {view.example && (
        <button
          type="button"
          onClick={view.example.onClick}
          className={glass ? "koda-glass koda-press pointer-events-auto min-h-11 rounded-full px-5 text-sm font-bold text-slate-900" : "pointer-events-auto min-h-11 rounded-full bg-white/90 px-4 text-sm font-bold text-violet-700 shadow"}
        >
          {view.example.label}
        </button>
      )}
    </div>
    </>,
    stage,
  );
};
