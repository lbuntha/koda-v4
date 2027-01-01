import { translate } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import { boardVoiceLines } from "../../kit/board";
import en from "../locales/en.json";

const SPOKEN = ["ask", "teach", "how", "praise"] as const;
const keysOf = (at: object, before: string): string[] => Object.entries(at).flatMap(([key, value]) => (typeof value === "string" ? [`${before}.${key}`] : keysOf(value as object, `${before}.${key}`)));

/** Every sentence Koda says in Grade 3 World Explorers, for the owner to record in either language. None has a number in it. */
export function voiceLines(lang: string): VoiceLine[] {
  const lines = [...SPOKEN.flatMap((group) => keysOf(en[group], group))]
    .map((key) => ({ text: translate(`skills.grade3-community.${key}`, undefined, lang), base: translate(`skills.grade3-community.${key}`, undefined, "en") }));
  // The same sentence is recorded once.
  return [...new Map([...boardVoiceLines(lang), ...lines].map((line) => [line.text, line])).values()];
}
