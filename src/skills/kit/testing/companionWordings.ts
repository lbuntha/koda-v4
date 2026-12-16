import en from "../../../lib/i18n/locales/en.json";
import km from "../../../lib/i18n/locales/km.json";
import { COMPANION_WORDINGS } from "../../../lib/companion";

/** Every wording Koda may say for one companion moment, blanks filled in. Koda
 * picks one per day, so a test checks for any of them. */
export function companionWordings(band: string, kind: string, values: Record<string, string> = {}, language: "en" | "km" = "en"): string[] {
  const lines = ((language === "km" ? km : en) as unknown as { companion: Record<string, Record<string, string>> }).companion[band];
  return Array.from({ length: COMPANION_WORDINGS }, (_, i) => lines[i === 0 ? kind : `${kind}${i + 1}`])
    .map(line => line.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? `{${k}}`));
}

/** A getByText matcher for any wording of a moment. */
export const saysCompanion = (...args: Parameters<typeof companionWordings>) => {
  const options = companionWordings(...args);
  return (content: string) => options.includes(content);
};
