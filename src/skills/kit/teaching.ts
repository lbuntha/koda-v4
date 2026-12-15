/** Presentation only. Age never changes a lesson's content, score or unlocks. */
export type TeachingBand = "early" | "guided" | "independent";

export function teachingBandFor(age: number | undefined): TeachingBand | undefined {
  if (age == null || !Number.isInteger(age) || age < 5 || age > 12) return;
  if (age <= 6) return "early";
  return age <= 9 ? "guided" : "independent";
}

const tutorGuidance: Record<TeachingBand, string> = {
  early: "Use a short sentence and one concrete action at a time. Refer to what the learner can see.",
  guided: "Give one clue about the current step, then ask the learner what comes next.",
  independent: "Ask the learner to explain or check their strategy before suggesting another method.",
};

/** Share the teaching approach with voice and text help without sending a birth year. */
export function teachingContext(context: string, band?: TeachingBand): string {
  return band ? `${context} ${tutorGuidance[band]}` : context;
}

/** Preserve activity-specific corrections. Keep worked examples learner-initiated. */
export function retryMessage(
  band: TeachingBand | undefined,
  attempt: number,
  message: string | undefined,
  hints: readonly string[],
  fallback: string | undefined,
): string | undefined {
  if (message?.trim()) return message.trim();
  // The controller has already incremented the attempt on a miss.
  if (band === "independent" && attempt === 2) return fallback;
  return hints.find(hint => hint.trim()) ?? fallback;
}
