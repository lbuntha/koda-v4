import { useMemo, useSyncExternalStore } from "react";
import { System } from "./sync/system";

/**
 * SC12a · The languages Koda's own content is written in (City cards, holiday
 * names and facts), and how a child gets one text from many.
 *
 * Content keeps one text per language code, never fixed English and Khmer
 * fields, so a new language needs no code change: the admin adds it to the
 * list and writes the texts. A child sees **one language only**, the one they
 * chose. Where a text is not written in it yet they see the first needed
 * language that has one. App labels (buttons, menus) are separate: they are
 * the i18n catalogs in src/lib/i18n.
 *
 * `server/app/models/content_languages.py` holds the same rules and is what refuses.
 */

/** One text per language code: `{ en: "…", km: "…" }`. */
export type Texts = Record<string, string>;

export interface ContentLanguage {
  /** Two or three lower-case letters (en, km, th). */
  code: string;
  /** How the admin sees it: "Thai". */
  name: string;
  /** Needed before content can be published. */
  required: boolean;
}

/** The system setting the City Studio's language list edits. */
export const CONTENT_LANGUAGES_SETTING = "content.languages";

export const DEFAULT_CONTENT_LANGUAGES: readonly ContentLanguage[] = [
  { code: "en", name: "English", required: true },
  { code: "km", name: "Khmer", required: true },
];

const CODE = /^[a-z]{2,3}$/;

/** The stored list, or null when it is empty or not a usable list. */
export function parseContentLanguages(raw: unknown): ContentLanguage[] | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  try {
    const list = JSON.parse(raw)?.languages;
    if (!Array.isArray(list)) return null;
    const out: ContentLanguage[] = [];
    for (const l of list) {
      if (!l || typeof l.code !== "string" || !CODE.test(l.code) || out.some((o) => o.code === l.code)) return null;
      out.push({ code: l.code, name: typeof l.name === "string" && l.name.trim() ? l.name : l.code, required: l.required === true });
    }
    return out.some((l) => l.required) ? out : null;
  } catch {
    return null;
  }
}

export const serialiseContentLanguages = (languages: readonly ContentLanguage[]): string => JSON.stringify({ languages });

export const neededCodes = (languages: readonly ContentLanguage[]): string[] => languages.filter((l) => l.required).map((l) => l.code);

const has = (texts: Texts | null | undefined, code: string) => Boolean(texts?.[code]?.trim());

/**
 * The one text a child sees: their language, else the first needed language
 * that is written, else whatever is written. "" when there is none.
 */
export function textFor(texts: Texts | null | undefined, language: string, languages: readonly ContentLanguage[] = DEFAULT_CONTENT_LANGUAGES): string {
  if (!texts) return "";
  if (has(texts, language)) return texts[language].trim();
  for (const code of neededCodes(languages)) if (has(texts, code)) return texts[code].trim();
  const any = Object.values(texts).find((v) => v?.trim());
  return any ? any.trim() : "";
}

/** The language `textFor` would show, for the `lang` attribute (Khmer needs its font). */
export function languageFor(texts: Texts | null | undefined, language: string, languages: readonly ContentLanguage[] = DEFAULT_CONTENT_LANGUAGES): string {
  if (has(texts, language)) return language;
  for (const code of neededCodes(languages)) if (has(texts, code)) return code;
  return Object.keys(texts ?? {}).find((code) => has(texts, code)) ?? language;
}

/** The needed languages these texts are not written in yet. */
export const missingIn = (texts: Texts | null | undefined, codes: readonly string[]): string[] => codes.filter((code) => !has(texts, code));

/** Trimmed, empty ones dropped. */
export const cleanTexts = (texts: Texts | null | undefined): Texts =>
  Object.fromEntries(Object.entries(texts ?? {}).map(([code, value]) => [code, (value ?? "").trim()]).filter(([, value]) => value));

export const isBlank = (texts: Texts | null | undefined): boolean => !Object.values(texts ?? {}).some((v) => v?.trim());

/** The admin's list once a device has it (cached offline with the other settings), else English and Khmer. */
export function useContentLanguages(): readonly ContentLanguage[] {
  const settings = useSyncExternalStore(System.subscribe, System.snapshot);
  return useMemo(() => parseContentLanguages(settings[CONTENT_LANGUAGES_SETTING]) ?? DEFAULT_CONTENT_LANGUAGES, [settings]);
}
