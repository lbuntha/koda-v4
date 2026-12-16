import type { TeachingUse } from "../../../lib/learning/events";
import type { Guidance } from "../../../lib/teachingLibrary";

export type TeachingStage = "hint" | "context" | "example" | "alternative" | "independent";
export interface TeachingCue {
  stage: TeachingStage;
  lines: string[];
  method?: TeachingUse["method"];
  /** Absent for a bundled activity hint, even when a library strategy is available. */
  strategyIndex?: number;
}

/** Track the source actually shown. A mistake description is never a diagnosis. */
export function teachingCue(
  methods: readonly Guidance[], misses: number, hints: readonly string[], followUp: boolean,
): TeachingCue | null {
  if (!methods.length) return null;
  if (!misses) {
    return followUp ? { stage: "independent", lines: [methods[0].encouragement.trim()] } : null;
  }
  const authored = (stage: TeachingStage, index: number, field: keyof Pick<Guidance,
    "explanation" | "correction" | "demonstration" | "alternative">): TeachingCue => ({
    stage, strategyIndex: index, method: field,
    lines: methods[index][field].split("\n").map(line => line.trim()).filter(Boolean),
  });
  if (misses === 1) {
    if (hints[0]?.trim()) return { stage: "hint", method: "hint", lines: [hints[0].trim()] };
    return authored("hint", 0, "explanation");
  }
  if (misses === 2) {
    if (hints[1]?.trim()) return { stage: "context", method: "context", lines: [hints[1].trim()] };
    return authored("context", 0, methods[0].correction.trim() ? "correction" : "explanation");
  }
  const index = Math.floor((misses - 3) / 2) % methods.length;
  if (misses % 2) {
    if (methods[index].demonstration.trim()) return authored("example", index, "demonstration");
    if (hints[2]?.trim()) return { stage: "example", method: "demonstration", lines: [hints[2].trim()] };
    return authored("example", index, "explanation");
  }
  if (methods[index].alternative.trim()) return authored("alternative", index, "alternative");
  return authored("alternative", (index + 1) % methods.length, "explanation");
}
