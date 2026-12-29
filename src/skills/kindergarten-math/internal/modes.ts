import type { words } from "./say";

/** Questions answered by tapping. The first group has one sentence each; the others choose theirs per question. */
export type TapMode = keyof typeof words.ask
  | "hear" | "queue" | "join-story" | "take-story" | "sides" | "two-rules" | "read-graph" | "heavier" | "coins";
/** Questions answered by putting things in, or taking them out. */
export type BuildMode = "make-set" | "fill-five" | "fill-ten" | "build-teen" | "fill-twenty" | "add-more" | "take-out" | "measure-it" | "pay-coins";
/** Questions answered by putting each thing where it belongs. */
export type SortMode = "rolls" | "graph" | "order";
