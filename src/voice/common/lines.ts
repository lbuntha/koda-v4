import voiceJson from "./voice.json";
import type { VoiceLine } from "../../skills/types";

/**
 * The shared voice — praise, "not quite", number words — in another language,
 * for Voice Studio's "Common (all skills)" entry.
 *
 * One file per language in `./locales/` (Khmer today), each list paired line for
 * line with the English in `voice.json`. A new language is a new file; nothing
 * else here changes.
 */

interface CommonLocale {
  groups?: Record<string, string[]>;
  numberWords?: string[];
}

const locales = import.meta.glob("./locales/*.json", { eager: true, import: "default" }) as Record<string, CommonLocale>;
const localeFor = (lang: string): CommonLocale | undefined => locales[`./locales/${lang}.json`];

/** Languages the shared voice has words for. */
export const commonVoiceLanguages = (): string[] =>
  Object.keys(locales).map((path) => path.replace(/^.*\/(.*)\.json$/, "$1"));

export function commonVoiceLines(lang: string): VoiceLine[] {
  const local = localeFor(lang);
  if (!local) return [];
  const lines: VoiceLine[] = [];
  const english = voiceJson.groups as Record<string, { phrases?: string[] }>;
  for (const [group, phrases] of Object.entries(local.groups ?? {})) {
    phrases.forEach((text, i) => lines.push({ text, base: english[group]?.phrases?.[i] ?? "", group }));
  }
  (local.numberWords ?? []).forEach((text, n) => {
    if (text) lines.push({ text, base: voiceJson.numberWords?.[n] ?? String(n) });
  });
  return lines;
}
