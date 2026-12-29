import { translate } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import { tx } from "./i18n";
import { MAKE_NUMBERS, MODES, type Mode, type TensQuestion, type Tip } from "./tens";

const TIPS: Tip[] = ["gaps", "over", "few", "many", "trade", "swapped", "still", "notTen", "same", "digit", "read", "worth", "split"];

/** The question in one short sentence; for Koda's own example, what it shows. */
export function askFor({ mode, n, demo }: TensQuestion): string {
  if (demo) return tx(`teach.${mode}`);
  return mode === "pack" || mode === "tens" || mode === "ways" ? tx("ask.make", { n }) : tx(`ask.${mode}`);
}
/** How to do it, without the answer: the first thing Help says. */
export const howTo = (mode: Mode): string => tx(`how.${mode}`);
export const tipFor = (tip: Tip): string => tx(`tip.${tip}`);

/** Every sentence Koda says here, for the owner to record in either language. */
export function voiceLines(lang: string, lessonOf: (mode: string, lang: string) => string | undefined): VoiceLine[] {
  const pair = (key: string, vars?: Record<string, number>): VoiceLine => ({
    text: translate(`skills.grade1-math.${key}`, vars, lang),
    base: translate(`skills.grade1-math.${key}`, vars, "en"),
  });
  const lines = [
    ...["watch", "yourTurn", "ask.fill", "ask.digit", "ask.trade", "ask.read", "ask.split", "ask.again"].map((key) => pair(key)),
    ...MODES.flatMap((mode) => [pair(`teach.${mode}`), pair(`praise.${mode}`), pair(`how.${mode}`)].map((line) => ({ ...line, label: lessonOf(mode, lang) }))),
    ...TIPS.map((tip) => pair(`tip.${tip}`)),
    ...MAKE_NUMBERS.map((n) => pair("ask.make", { n })),
  ];
  // Some tips are the same sentence: one recording is enough.
  return [...new Map(lines.map((line) => [line.text, line])).values()];
}
