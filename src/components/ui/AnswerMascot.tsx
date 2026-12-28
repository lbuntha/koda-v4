import { Check, Lightbulb, RotateCcw, Sparkles } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useKodaAvatar } from "../../lib/useKodaAvatar";
import { DressedKoda } from "../MyKodaBody";

const reactions = {
  think: { icon: RotateCcw, rotate: [0, -9, -5], y: [0, 2, 0] },
  guide: { icon: Lightbulb, rotate: [0, 7, 0], y: [0, -3, 0] },
  nod: { icon: Check, rotate: [0, 0, 0], y: [0, 5, 0] },
  cheer: { icon: Sparkles, rotate: [0, -8, 6, 0], y: [0, -12, -3, 0] },
};
export type AnswerReaction = keyof typeof reactions;

/** Use the learner's character for short verdicts without mounting a 3D scene per answer. */
export function AnswerMascot({ reaction, small = false }: { reaction: AnswerReaction; /** For a card with little room. */ small?: boolean }) {
  const avatar = useKodaAvatar();
  const reduced = useReducedMotion();
  const { icon: Icon, rotate, y } = reactions[reaction];
  const success = reaction === "nod" || reaction === "cheer";
  return (
    <span aria-hidden="true" data-reaction={reaction}
      className={`relative grid shrink-0 ${small ? "size-14" : "mx-auto size-24"} place-items-center rounded-full border border-white/55 bg-violet-200/55 dark:border-white/15 dark:bg-violet-400/20`}>
      <motion.span initial={{ rotate: 0, y: 0 }} animate={reduced ? { rotate: 0, y: 0 } : { rotate, y }}
        transition={{ duration: reduced ? 0 : 0.55, ease: "easeOut" }}>
        <DressedKoda avatar={avatar} size={small ? 52 : 88} />
      </motion.span>
      <span className={`absolute bottom-0 right-0 grid ${small ? "size-6" : "size-8"} place-items-center rounded-full border-2 border-white text-white ${success ? "bg-emerald-600" : "bg-violet-600"}`}>
        <Icon className={small ? "size-3.5" : "size-5"} strokeWidth={2.5} />
      </span>
    </span>
  );
}
