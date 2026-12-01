/**
 * The languages a course can teach, or write its meanings in. A course stores
 * only the code; names come from here so the Studio can show them in a list.
 */
export interface CourseLanguage {
  code: string;
  /** In English, for the Studio. */
  name: string;
  /** In the language itself. */
  native: string;
}

export const LANGUAGES: readonly CourseLanguage[] = [
  { code: "km", name: "Khmer", native: "ខ្មែរ" },
  { code: "en", name: "English", native: "English" },
  { code: "fr", name: "French", native: "Français" },
  { code: "zh", name: "Chinese", native: "中文" },
  { code: "ja", name: "Japanese", native: "日本語" },
  { code: "ko", name: "Korean", native: "한국어" },
  { code: "th", name: "Thai", native: "ไทย" },
  { code: "vi", name: "Vietnamese", native: "Tiếng Việt" },
  { code: "lo", name: "Lao", native: "ລາວ" },
  { code: "my", name: "Burmese", native: "မြန်မာ" },
  { code: "id", name: "Indonesian", native: "Bahasa Indonesia" },
  { code: "ms", name: "Malay", native: "Bahasa Melayu" },
  { code: "tl", name: "Filipino", native: "Filipino" },
  { code: "hi", name: "Hindi", native: "हिन्दी" },
  { code: "ar", name: "Arabic", native: "العربية" },
  { code: "es", name: "Spanish", native: "Español" },
  { code: "pt", name: "Portuguese", native: "Português" },
  { code: "de", name: "German", native: "Deutsch" },
  { code: "it", name: "Italian", native: "Italiano" },
  { code: "ru", name: "Russian", native: "Русский" },
];

export const languageName = (code: string): string => {
  const l = LANGUAGES.find((x) => x.code === code);
  return l ? (l.native === l.name ? l.name : `${l.name} · ${l.native}`) : code;
};
