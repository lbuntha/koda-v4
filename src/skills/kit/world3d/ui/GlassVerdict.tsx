import type { ReactNode } from "react";
import { AnswerMascot } from "../../../../components/ui/AnswerMascot";

/** How the last answer went; `n` grows with each answer, so two misses in a row both play. */
export interface Verdict {
  mood: "right" | "wrong" | "done";
  n: number;
}

/**
 * The child's own Koda reacting to an answer on a glass card: a nod for right,
 * a tilt of the head for "try again", a cheer at the end. Put it above
 * the question: the card grows upward, so the choices stay under the finger. The words carry the
 * meaning (and are read aloud); the picture is decoration. Give the same
 * verdict to GlassPanel and the whole card moves with it.
 */
export function GlassVerdict({ verdict, children }: { verdict: Verdict; children: ReactNode }) {
  const { mood, n } = verdict;
  const done = mood === "done";
  return (
    <div className={`flex items-center justify-center ${done ? "flex-col gap-1.5" : "gap-3"}`}>
      <AnswerMascot key={n} small={!done} reaction={mood === "right" ? "nod" : done ? "cheer" : "think"} />
      <p role="status" className={`text-base font-black ${mood === "wrong" ? "text-violet-800" : "text-emerald-800"}`}>{children}</p>
    </div>
  );
}
