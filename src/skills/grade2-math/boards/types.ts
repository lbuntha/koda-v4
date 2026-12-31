import type { AddQuestion, Tip, Work } from "../internal/add";

/** What the round hands to whichever board the question needs. */
export interface BoardProps {
  question: AddQuestion;
  work: Work;
  /** The child can act. */
  live: boolean;
  /** The `data-early` name of what was just wrong. */
  shaking: string | null;
  solved: boolean;
  /** Change the board as it is now, however fast the taps come; `null` is a move that cannot be done. */
  move(change: (now: Work) => Work | null, tip?: Tip): void;
}
