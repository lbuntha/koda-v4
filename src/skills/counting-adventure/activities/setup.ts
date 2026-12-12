import type { ActivityProps } from "../../types";

/** What a lesson may set for a counting place. */
export interface CountSetup {
  countRange?: [number, number];
  questionsPerRound?: number;
  practice?: boolean;
  mode?: "row" | "scatter";
  settleMs?: number;
  /** Orchard: what each question asks for, in order; the last one repeats. */
  steps?: OrchardStep[];
}

export interface OrchardStep {
  /** How many mangoes, smallest and largest. */
  count: [number, number];
  trees: 1 | 2 | 3;
  /** Mangoes that peek out from behind leaves. */
  hidden?: number;
  /** Show the running number on the basket. */
  numbers?: boolean;
  /** Koda listens: the child counts alone. */
  silent?: boolean;
}

export interface CountParams {
  place?: string;
  question?: CountSetup;
  [key: string]: unknown;
}

export type CountActivityProps = ActivityProps<CountParams>;
