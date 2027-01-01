import type { Made } from "../answers";
import type { Reply } from "../question";

export interface ReplyProps<T extends Reply["type"] = Reply["type"]> {
  reply: Extract<Reply, { type: T }>;
  made: Made;
  live: boolean;
  /** Available only for a learner session, never for a preview. */
  draftOwner?: string;
  demo?: boolean;
  shaking: string | null;
  solved: boolean;
  /** Change what is there now; `null` cannot be done. */
  move(change: (now: Made) => Made | null): void;
  /** Tap one of the choices. */
  choose(index: number): void;
}
