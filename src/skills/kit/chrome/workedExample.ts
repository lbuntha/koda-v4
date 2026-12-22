export interface WorkedExample {
  question: string;
  returnLabel?: string;
  readSteps?: boolean;
  questionVisual?: string;
  steps?: readonly { text: string; visual?: string }[];
  /** The short answer after the steps. */
  solution: string;
  solutionVisual?: string;
}

/** Playback and Voice Studio use the same text as the recording key. */
export function workedExampleNarration(example: WorkedExample): string {
  return [...(example.steps ?? []).map((step) => step.text), example.solution].join(" ");
}
