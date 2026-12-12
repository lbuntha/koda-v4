import { currentLanguage } from "../../../lib/i18n";

const ENGLISH = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const KHMER = ["", "មួយ", "ពីរ", "បី", "បួន", "ប្រាំ", "ប្រាំមួយ", "ប្រាំពីរ", "ប្រាំបី", "ប្រាំបួន", "ដប់"];

/**
 * A counting number as a child hears it, in the language on screen. English words
 * match recorded clips (voice.json `numberWords`); past ten, digits.
 */
export const numberWord = (n: number, language = currentLanguage()): string =>
  (language === "km" ? KHMER : ENGLISH)[n] ?? String(n);
