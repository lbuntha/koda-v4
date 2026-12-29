import { currentLanguage } from "../../../lib/i18n";

/** How a sign is read out. A voice skips a box, or calls it a white square. */
const SIGNS: Record<string, Record<string, string>> = {
  en: { "+": "plus", "−": "minus", "=": "equals", "□": "what", "<": "is less than", ">": "is greater than" },
  km: { "+": "បូក", "−": "ដក", "=": "ស្មើ", "□": "ប៉ុន្មាន", "<": "តូចជាង", ">": "ធំជាង" },
};

/** A sentence as it is spoken, and as it is recorded: the same words, with the signs read out. */
export const aloud = (text: string, lang: string = currentLanguage()): string =>
  text.replace(/\s*([+−=□<>])\s*/g, (_, sign: string) => ` ${(SIGNS[lang] ?? SIGNS.en)[sign]} `).replace(/ +([.,?។៖])/g, "$1").replace(/ {2,}/g, " ").trim();
