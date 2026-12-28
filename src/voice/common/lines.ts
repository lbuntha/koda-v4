import { availableLanguages, BASE_LANGUAGE, translate } from "../../lib/i18n";
import voiceJson from "./voice.json";
import type { VoiceLine } from "../../skills/types";

/**
 * The shared voice — praise, "not quite", number words — in another language,
 * for Voice Studio's "Common (all skills)" entry.
 *
 * One file per language in `./locales/` (Khmer today), each list paired line for
 * line with the English in `voice.json`. A new language is a new file; nothing
 * else here changes.
 *
 * What Koda says about the whole app (finding the way) comes first. Its words
 * live in the app's catalog and only their keys are here, so the screen and the
 * recording never differ. No recording of these ships, in English either.
 */

/** Said on the way to a place, in the City and in the house. */
const WAY_KEYS = ["world.city.whereTo", "world.way.left", "world.way.right", "world.way.straight", "world.way.up", "world.way.down", "world.way.here"] as const;

const wayLines = (lang: string): (VoiceLine & { label: string })[] =>
  availableLanguages().some((l) => l.code === lang)
    ? WAY_KEYS.map((key) => ({ text: translate(key, undefined, lang), base: translate(key, undefined, BASE_LANGUAGE), label: translate("world.way.title") }))
    : [];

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
  const lines: VoiceLine[] = wayLines(lang);
  if (!local) return lines;
  const english = voiceJson.groups as Record<string, { phrases?: string[] }>;
  for (const [group, phrases] of Object.entries(local.groups ?? {})) {
    phrases.forEach((text, i) => lines.push({ text, base: english[group]?.phrases?.[i] ?? "", group }));
  }
  (local.numberWords ?? []).forEach((text, n) => {
    if (text) lines.push({ text, base: voiceJson.numberWords?.[n] ?? String(n) });
  });
  return lines;
}
