import { translate } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import en from "../locales/en.json";
import { voiceLines as addLines } from "./lines";
import { boardVoiceLines, type Line } from "../../kit/board";
import { TALES } from "./units/facts";

const all = (group: "ask" | "teach" | "how" | "praise" | "solid"): Line[] => Object.keys(en[group]).map((key) => ({ key: `${group}.${key}` }));
const tales: Line[] = Object.entries(TALES).flatMap(([mode, sizes]) => sizes.flatMap((tellings) => tellings.map(([a, b, c], telling) => ({ key: `tale.${mode}.${telling}`, vars: { a, b, c } }))));

/** Every sentence Koda says in Grade 2 Math, for the owner to record in either language. */
export function voiceLines(lang: string): VoiceLine[] {
  const say = ({ key, vars }: Line): VoiceLine => ({ text: translate(`skills.grade2-math.${key}`, vars, lang), base: translate(`skills.grade2-math.${key}`, vars, "en") });
  const lines = [...addLines(lang), ...boardVoiceLines(lang), ...[...all("ask"), ...all("teach"), ...all("how"), ...all("praise"), ...all("solid"), ...tales].map(say)];
  // The same sentence is recorded once.
  return [...new Map(lines.map((line) => [line.text, line])).values()];
}
