import type { VoiceLine } from "../../types";
import { workedExampleNarration } from "../../kit/chrome/workedExample";
import { translate } from "../../../lib/i18n";
import { subtractionExample, teachingLessons } from "./examples";

/** What Koda asks once the last step of a walk-through is done. */
const TOGETHER = ["countLeft", "countUnmatched", "landing", "jumps", "cards", "choose"];

/** Every fixed sentence the examples and "together" speak, for the owner to record. */
export function subtractionVoiceLines(lang: string): VoiceLine[] {
  const lines = (code: string) => [...TOGETHER.map((key) => translate(`skills.subtraction.walk.${key}`, undefined, code)), ...teachingLessons.flatMap((lesson) =>
    ([undefined, "alternate"] as const).flatMap((live) => {
      const example = subtractionExample(lesson.params.question.mode!, code, live);
      return [example.question, workedExampleNarration(example), ...example.steps!.map((step) => step.text)];
    }))];
  const base = lines("en");
  return lines(lang).map((text, i) => ({ text, base: base[i] }));
}
