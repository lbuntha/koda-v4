import { translate } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import { workedExampleNarration } from "../../kit/chrome/workedExample";
import { additionExample, teachingLessons } from "./examples";

export function additionVoiceLines(lang: string): VoiceLine[] {
  return teachingLessons.flatMap(({ params }) => {
    const lines = (code: string) => {
      const example = additionExample(params.question.mode!, code);
      const script = (e: typeof example) => [e.question, workedExampleNarration(e), ...e.steps!.map(s => s.text)];
      if (params.question.mode !== "doubles") {
        return [...script(example), ...script(additionExample(params.question.mode!, code, "alternate"))];
      }
      const line = (key: string) => translate(`skills.addition.doubleLesson.${key}`, undefined, code);
      return [
        ...script(example), ...script(additionExample("doubles", code, 3)),
        ...["first", "next", "finish", "tip", "retry", "check"].map(line),
        ...Array.from({ length: 10 }, (_, i) =>
          translate("skills.addition.lessons.doubles.prompts.default", { a: i + 1 }, code)),
      ];
    };
    const base = lines("en");
    return lines(lang).map((text, i) => ({ text, base: base[i] }));
  });
}
