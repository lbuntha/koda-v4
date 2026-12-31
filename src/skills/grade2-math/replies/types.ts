import type { Made } from "../internal/answers";
import type { Reply } from "../internal/question";

export interface ReplyProps<T extends Reply["type"] = Reply["type"]> {
  reply: Extract<Reply, { type: T }>;
  made: Made;
  live: boolean;
  shaking: string | null;
  solved: boolean;
  /** Change what is there now; `null` cannot be done. */
  move(change: (now: Made) => Made | null): void;
  /** Tap one of the choices. */
  choose(index: number): void;
}
