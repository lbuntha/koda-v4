import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import type { RoundFeedbackView } from "../chrome/SkillRound";
import type { Verdict3D } from "./effects/verdict";

interface VerdictControlsProps {
  view: RoundFeedbackView;
  /** The stage the 3D scene draws in: the buttons sit on it (and stay there in full screen). */
  stage: HTMLElement | null;
  /** Hands the verdict to the scene's World3D (`verdict` prop); null when it goes. */
  onVerdict(verdict: Verdict3D | null): void;
}

/**
 * The 3D answer moment's controls, for a SkillRound `feedbackView`: the scene
 * shows the verdict board, star and confetti; this puts the Next / Try again
 * button (and "see an example") on the stage, big and easy to tap, and tells
 * a screen reader what happened.
 */
export const VerdictControls: React.FC<VerdictControlsProps> = ({ view, stage, onVerdict }) => {
  useEffect(() => {
    onVerdict({ key: view.key, tone: view.tone, title: view.title, message: view.message });
    return () => onVerdict(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.key, view.message]);
  if (!stage) return null;
  const correct = view.tone === "correct";
  return createPortal(
    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-40 flex flex-col items-center gap-2 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <p className="sr-only" role={correct ? "status" : "alert"}>
        {view.title}
        {view.message ? `. ${view.message}` : ""}
      </p>
      <button
        type="button"
        onClick={view.onAction}
        autoFocus
        className={`pointer-events-auto h-14 w-full max-w-xs rounded-2xl text-xl font-extrabold text-white shadow-[0_6px_0_rgba(0,0,0,0.18)] transition active:translate-y-1 active:shadow-none ${
          correct ? "bg-emerald-600" : "bg-violet-600"
        }`}
      >
        {view.actionLabel}
      </button>
      {view.example && (
        <button
          type="button"
          onClick={view.example.onClick}
          className="pointer-events-auto min-h-11 rounded-full bg-white/90 px-4 text-sm font-bold text-violet-700 shadow"
        >
          {view.example.label}
        </button>
      )}
    </div>,
    stage,
  );
};
