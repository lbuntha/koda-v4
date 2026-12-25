import type { VoiceLine } from "../../types";
import { translate } from "../../../lib/i18n";
import { workedExampleNarration } from "../../kit/chrome/workedExample";
import en from "../locales/en.json";
import { lessonKey, multiplicationExample, teachingLessons } from "./examples";

/** Buttons are read on screen; what Koda asks once a walk ends is spoken. */
const ON_BUTTONS = ["next", "group", "deal", "hopOn", "hopBack"];
const TASKS = Object.keys(en.walk).filter((key) => !ON_BUTTONS.includes(key));

/** Every fixed sentence the examples and "together" speak, for the owner to record. */
export function multiplicationVoiceLines(lang: string): VoiceLine[] {
  const lines = (code: string) => [
    ...TASKS.map((key) => translate(`skills.multiplication.walk.${key}`, undefined, code)),
    ...teachingLessons.flatMap((lesson) => ([undefined, "alternate"] as const).flatMap((live) => {
      const example = multiplicationExample(lessonKey(lesson), code, live);
      return [example.question, workedExampleNarration(example), ...example.steps!.map((step) => step.text)];
    })),
  ];
  const base = lines("en");
  return lines(lang).map((text, i) => ({ text, base: base[i] }));
}
