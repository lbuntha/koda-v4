import type { AnswerReaction } from "./AnswerMascot";
import type { playSound } from "../../utils/audio";

/** How an answer went: right, not yet, or the whole round finished. */
export type AnswerMood = "right" | "wrong" | "done";

export interface AnswerLook {
  /** What the child's Koda does (the moves live in AnswerMascot). */
  koda: AnswerReaction;
  sound: Parameters<typeof playSound>[0];
  /** How the whole card moves; never played for reduced motion. */
  move: Keyframe[];
  moveMs: number;
  /** Colour of the card's edge, and of the words. No yellow: it is hard to read. */
  edge: string;
  words: string;
  /** Koda large, over the words, instead of small beside them. */
  big?: boolean;
  confetti?: boolean;
}

/**
 * THE place to change how every answer feels: edit a line here and each card
 * that uses UIAnswerReaction / useAnswerReaction follows.
 */
export const ANSWER_LOOKS: Record<AnswerMood, AnswerLook> = {
  /* A happy hop. */
  right: {
    koda: "nod", sound: "success", moveMs: 520,
    move: [{ transform: "none" }, { transform: "translateY(-10px) scale(1.02)" }, { transform: "translateY(2px) scale(0.995)" }, { transform: "none" }],
    edge: "outline-emerald-400/80", words: "text-emerald-800",
  },
  /* A small, soft shake: "try again", never a buzz. */
  wrong: {
    koda: "think", sound: "hint", moveMs: 460,
    move: [0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
    edge: "outline-violet-400/80", words: "text-violet-800",
  },
  /* A bigger hop, with confetti. */
  done: {
    koda: "cheer", sound: "levelup", moveMs: 700, big: true, confetti: true,
    move: [{ transform: "none" }, { transform: "translateY(-16px) scale(1.04)" }, { transform: "translateY(3px) scale(0.99)" }, { transform: "translateY(-5px)" }, { transform: "none" }],
    edge: "outline-emerald-400/80", words: "text-emerald-800",
  },
};

/** How long a right answer is enjoyed before the next question (milliseconds). */
export const NEXT_QUESTION_MS = 1000;
