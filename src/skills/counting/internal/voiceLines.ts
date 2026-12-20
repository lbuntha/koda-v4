import { translate, type TranslateVars } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import { workedExampleNarration } from "../../kit/chrome/workedExample";
import { countingExample, countingExampleKinds, countingExampleStepSizes } from "./countingExamples";
import { PREDEFINED_ASSETS } from "./data/countingAssets";
import { numberWord } from "./guide/countGuide";

/**
 * What Counting says that Voice Studio cannot find by itself.
 *
 * Lesson intros Studio lists on its own; these are the lines built at play
 * time — each number as a child taps, the Touch-and-Count prompt for every
 * object it can show, and its praise. Both languages are produced from the same
 * keys, so a line here is exactly the sentence the activity will say.
 */
export function countingVoiceLines(lang: string): VoiceLine[] {
  const say = (key: string, vars: TranslateVars | undefined, code: string) =>
    translate(`skills.counting.${key}`, vars, code);
  const pair = (key: string, vars?: (code: string) => TranslateVars, group?: string): VoiceLine => ({
    text: say(key, vars?.(lang), lang),
    base: say(key, vars?.("en"), "en"),
    ...(group ? { group } : {}),
  });

  const lines: VoiceLine[] = [];
  for (let n = 1; n <= 10; n += 1) lines.push({ text: numberWord(n, lang), base: numberWord(n, "en") });
  for (const asset of PREDEFINED_ASSETS) {
    const thing = (code: string) => ({ thing: say(`things.${asset.key}.one`, undefined, code) });
    lines.push(pair("orbit.promptRow", thing), pair("orbit.promptScatter", thing));
  }
  lines.push(pair("orbit.promptCompareSame"), pair("orbit.promptCompareMore"), pair("orbit.compareWrong"), pair("greatCounting", undefined, "correct"));
  /*
   * "Count together" in every counting activity: each line is a fixed sentence
   * for the owner to record in Voice Studio. The numbers counted along the way
   * are the shared number voices (src/voice/common), not listed here.
   */
  const upTo = (lo: number, hi: number) => Array.from({ length: hi - lo + 1 }, (_, i) => lo + i);
  lines.push(pair("subitize.together.start"));
  for (const total of upTo(1, 10)) lines.push(pair("subitize.together.done", () => ({ total })));
  lines.push(pair("orbit.together.start"), pair("orbit.together.choose"));
  for (const n of upTo(1, 10)) lines.push(pair("orbit.together.left", () => ({ a: n })), pair("orbit.together.right", () => ({ b: n })));
  lines.push(pair("tenframe.together.fillStart"), pair("tenframe.together.complementStart"), pair("tenframe.together.teenStart"));
  for (const target of upTo(1, 10)) lines.push(pair("tenframe.together.fillDone", () => ({ target })));
  for (const count of upTo(1, 9)) lines.push(pair("tenframe.together.complementDone", () => ({ count })));
  for (const ones of upTo(1, 9)) lines.push(pair("tenframe.together.teenDone", () => ({ ones, target: 10 + ones })));
  lines.push(pair("numberline.together.start"));
  // The step sizes the number-line lessons use.
  for (const step of [2, 5, 10]) {
    lines.push(pair("numberline.together.doneUp", () => ({ step })), pair("numberline.together.doneDown", () => ({ step })));
  }
  lines.push(pair("base10.together.start"), pair("base10.together.doneOnes"), pair("base10.together.doneCheck"));
  for (const count of upTo(1, 9)) {
    lines.push(pair("base10.together.hundreds", () => ({ count })), pair("base10.together.tens", () => ({ count })));
  }
  for (const kind of countingExampleKinds) {
    for (const step of kind === "hop" ? countingExampleStepSizes : [2]) {
      const example = countingExample(kind, step, lang);
      const base = countingExample(kind, step, "en");
      lines.push(
        { text: example.question, base: base.question },
        { text: workedExampleNarration(example), base: workedExampleNarration(base) },
      );
    }
  }
  return lines;
}
