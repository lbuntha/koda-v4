import { currentLanguage } from "../../../lib/i18n";

/** Numbers up to 10,000 in words, a word or a joined piece at a time, and in Khmer digits. */
const EN = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const EN_TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];
const KM = ["សូន្យ", "មួយ", "ពីរ", "បី", "បួន", "ប្រាំ", "ប្រាំមួយ", "ប្រាំពីរ", "ប្រាំបី", "ប្រាំបួន"];
const KM_TENS = ["", "ដប់", "ម្ភៃ", "សាមសិប", "សែសិប", "ហាសិប", "ហុកសិប", "ចិតសិប", "ប៉ែតសិប", "កៅសិប"];

/** The pieces a number is said in: "four hundred", "six"; បួនរយ, ប្រាំមួយ. */
export function piecesOf(n: number, lang = currentLanguage()): string[] {
  if (n >= 1000) {
    const k = Math.floor(n / 1000), first = lang === "km" ? (k === 10 ? "មួយម៉ឺន" : `${KM[k]}ពាន់`) : `${EN[k]} thousand`;
    return [first, ...(n % 1000 ? piecesOf(n % 1000, lang) : [])];
  }
  const h = Math.floor(n / 100), rest = n % 100;
  if (lang === "km") {
    return [...(h ? [`${KM[h]}រយ`] : []), ...(rest >= 10 ? [KM_TENS[Math.floor(rest / 10)]] : []), ...(rest % 10 || !n ? [KM[rest % 10]] : [])];
  }
  const tail = rest < 20 ? (rest || !n ? [EN[rest]] : []) : [EN_TENS[Math.floor(rest / 10)], ...(rest % 10 ? [EN[rest % 10]] : [])];
  return [...(h ? [`${EN[h]} hundred`] : []), ...tail];
}
export const inWords = (n: number, lang = currentLanguage()): string => piecesOf(n, lang).join(lang === "km" ? "" : " ");

const DIGITS = "០១២៣៤៥៦៧៨៩";
export const toKhmer = (text: string | number): string => String(text).replace(/\d/g, (d) => DIGITS[Number(d)]);
/** Either kind of digit, as a plain number's digits. */
export const toLatin = (text: string): string => text.replace(/[០-៩]/g, (d) => String(DIGITS.indexOf(d)));
