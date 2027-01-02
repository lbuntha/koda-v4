import { availableLanguages, BASE_LANGUAGE, registerMessages, translate } from "../../lib/i18n";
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
 * What Koda says about the whole app (finding the way, what is new) comes first. Its words
 * live in the app's catalog and only their keys are here, so the screen and the
 * recording never differ. No recording of these ships, in English either.
 *
 * The praise and the number words join the catalog here as `voice.common.*`, so a
 * wrong one is corrected like any other sentence.
 */

/** Said on the way to a place, in the City and in the house. */
const WAY_KEYS = ["world.city.whereTo", "world.way.left", "world.way.right", "world.way.straight", "world.way.up", "world.way.down", "world.way.here"] as const;

/** Koda tells what was just published, in the room, the house and the City. */
const NEWS_KEYS = ["whatsNew.koda.skill", "whatsNew.koda.book", "whatsNew.koda.rebus"] as const;

const appLines = (lang: string, keys: readonly string[], title: string): (VoiceLine & { label: string })[] =>
  availableLanguages().some((l) => l.code === lang)
    ? keys.map((key) => ({ text: translate(key, undefined, lang), base: translate(key, undefined, BASE_LANGUAGE), label: translate(title) }))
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

const PREFIX = "voice.common";
const byIndex = (list: readonly string[] = []) => Object.fromEntries(list.map((text, i) => [String(i), text]));
const englishGroups = voiceJson.groups as Record<string, { phrases?: string[] }>;
registerMessages(BASE_LANGUAGE, {
  voice: { common: { ...Object.fromEntries(Object.entries(englishGroups).map(([name, g]) => [name, byIndex(g.phrases)])), numbers: byIndex(voiceJson.numberWords) } },
});
for (const lang of commonVoiceLanguages()) {
  const local = localeFor(lang)!;
  registerMessages(lang, {
    voice: { common: { ...Object.fromEntries(Object.entries(local.groups ?? {}).map(([name, list]) => [name, byIndex(list)])), numbers: byIndex(local.numberWords) } },
  });
}

export function commonVoiceLines(lang: string): VoiceLine[] {
  const local = localeFor(lang);
  const lines: VoiceLine[] = [...appLines(lang, WAY_KEYS, "world.way.title"), ...appLines(lang, NEWS_KEYS, "whatsNew.title")];
  if (!local) return lines;
  const say = (name: string, i: number) => translate(`${PREFIX}.${name}.${i}`, undefined, lang);
  for (const [group, phrases] of Object.entries(local.groups ?? {})) {
    phrases.forEach((_, i) => lines.push({ text: say(group, i), base: englishGroups[group]?.phrases?.[i] ?? "", group }));
  }
  (local.numberWords ?? []).forEach((text, n) => {
    if (text) lines.push({ text: say("numbers", n), base: voiceJson.numberWords?.[n] ?? String(n), label: translate("voiceStudio.kind.numbers") });
  });
  return lines;
}
