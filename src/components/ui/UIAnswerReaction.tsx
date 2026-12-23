import { useCallback, useEffect, useState, type ReactNode, type RefObject } from "react";
import { playSound } from "../../utils/audio";
import { AnswerMascot } from "./AnswerMascot";
import { ANSWER_LOOKS, type AnswerMood } from "./answerReactions";
import { UIBurst } from "./UIBurst";

/** The last answer; `n` grows with each one, so two misses in a row both play. */
export interface AnswerResult {
  mood: AnswerMood;
  n: number;
}

/**
 * The reaction to an answer, for any card with questions. `react("right")`
 * plays the sound and starts the reaction; `clear()` hides it for the next
 * question. Show it with UIAnswerReaction, and give `result` to the card
 * (GlassPanel's `reaction`) so the card moves too. All looks, sounds and
 * times are in answerReactions.ts.
 */
export function useAnswerReaction() {
  const [result, setResult] = useState<AnswerResult | null>(null);
  const react = useCallback((mood: AnswerMood) => {
    setResult((last) => ({ mood, n: (last?.n ?? 0) + 1 }));
    playSound(ANSWER_LOOKS[mood].sound);
  }, []);
  const clear = useCallback(() => setResult(null), []);
  return { result, react, clear };
}

/** Moves a card with the answer (a hop, a soft shake); still for reduced motion. Returns the colour class for the card's edge. */
export function useReactionMove(card: RefObject<HTMLElement | null>, result?: AnswerResult | null): string {
  const mood = result?.mood, turn = result?.n;
  useEffect(() => {
    if (!mood || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const { move, moveMs } = ANSWER_LOOKS[mood];
    const playing = card.current?.animate?.(move, { duration: moveMs, easing: "ease-out" });
    return () => playing?.cancel();
  }, [card, mood, turn]);
  return mood ? ANSWER_LOOKS[mood].edge : "outline-transparent";
}

/**
 * The child's own Koda beside the words ("Yes!", "Try another answer."). Put it
 * above the question: a card that grows upward keeps the choices under the
 * finger. The words carry the meaning and are read aloud; the picture is decoration.
 */
export function UIAnswerReaction({ result, children }: { result: AnswerResult | null; children: ReactNode }) {
  if (!result) return null;
  const { koda, words, big, confetti } = ANSWER_LOOKS[result.mood];
  return (
    <div className={`relative flex items-center justify-center ${big ? "flex-col gap-1.5" : "gap-3"}`}>
      <AnswerMascot key={result.n} small={!big} reaction={koda} />
      <p role="status" className={`text-base font-black ${words}`}>{children}</p>
      {confetti && <UIBurst key={`burst-${result.n}`} />}
    </div>
  );
}
