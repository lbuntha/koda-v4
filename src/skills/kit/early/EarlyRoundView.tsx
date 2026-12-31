import React from "react";
import type { ActivityLesson, KodaSDK } from "../../types";
import type { RoundQuestion } from "../round/useSkillRound";
import { SkillRound } from "../chrome/SkillRound";
import { EarlyStage, type HandMove } from "./EarlyStage";
import type { EarlyRound, Speech } from "./useEarlyRound";

export interface EarlyRoundViewProps<Q extends RoundQuestion> {
  koda: KodaSDK;
  lesson?: ActivityLesson;
  fallbackTitle: string;
  early: EarlyRound<Q>;
  totalQuestions: number;
  /** The sentence on screen, the same one Koda says. */
  prompt: string;
  /** What the speaker button says, when that is more than the sentence on screen: a story first. */
  spoken?: Speech;
  /** Replaying an instruction or dictation stimulus gives no teaching hint. */
  neutralReplay?: boolean;
  watching: string;
  compactPrompt?: boolean;
  /** The right move on this question, for the hand. */
  move: HandMove;
  children: React.ReactNode;
}

/** The standard round bar, praise and finish card around a big, quiet play area. */
export function EarlyRoundView<Q extends RoundQuestion>({
  koda, lesson, fallbackTitle, early, totalQuestions, prompt, spoken = prompt, neutralReplay, watching, move, children, compactPrompt,
}: EarlyRoundViewProps<Q>) {
  const { round, demo } = early;
  return (
    <SkillRound
      koda={koda}
      // Big early-years type, and no written help panels: Koda shows instead.
      lesson={lesson && { ...lesson, teachingBand: "early", loadGuidance: undefined }}
      fallbackTitle={fallbackTitle}
      round={round}
      totalQuestions={Math.min(totalQuestions, round.total)}
      prompt={demo ? watching : prompt}
      contextTag={null}
      compactPrompt={compactPrompt}
      iconName="shapes"
      onExit={() => koda.ui.exit()}
      // Always there, so the board does not jump when Koda's turn ends.
      onReadAloud={koda.config.isEnabled("audio_speech", true)
        ? () => {
          if (demo) return early.skipDemo();
          early.touch();
          if (!neutralReplay) round.useSupport("audio_replay");
          void early.say(spoken);
        }
        : undefined}
      feedbackView={(view) => (view.tone === "tryAgain" ? <span aria-live="polite" className="sr-only">{prompt}</span> : null)}
    >
      <EarlyStage hand={early.showHand ? move : null} once={Boolean(demo)} scene={early.question.id}
        // A tap anywhere while Koda is showing starts the child's turn.
        overlay={demo && <button type="button" aria-label={watching} onClick={early.skipDemo} className="absolute inset-0 z-50 cursor-pointer rounded-3xl focus:outline-none focus-visible:ring-4 focus-visible:ring-violet-600" />}>
        {children}
      </EarlyStage>
    </SkillRound>
  );
}
