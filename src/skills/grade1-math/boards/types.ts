import type { TensQuestion, Tip, Work } from "../internal/tens";

/** What the round hands to whichever board the question needs. */
export interface BoardProps {
  question: TensQuestion;
  work: Work;
  /** The child can act. */
  live: boolean;
  /** Koda is explaining: draw what the words are about. Never the answer. */
  explaining: boolean;
  /** The `data-early` name of what was just wrong. */
  shaking: string | null;
  solved: boolean;
  /** Change the board as it is now, however fast the taps come; `null` is a move that cannot be done. */
  move(change: (now: Work) => Work | null, tip?: Tip): void;
  undo?(): void;
  check(): void;
  choose(index: number): void;
}
