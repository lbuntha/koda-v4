import type { Line, Reply } from "../internal/question";
import type { Made } from "../internal/answers";

export interface ReplyProps<R extends Reply["type"] = Reply["type"]> {
  reply: Extract<Reply, { type: R }>;
  made: Made;
  live: boolean;
  shaking: string | null;
  solved: boolean;
  /** Change what is there now; `null` cannot be done. */
  move(change: (now: Made) => Made | null, tip?: Line): void;
  check(): void;
  /** Tap one of the choices. */
  choose(index: number): void;
}
