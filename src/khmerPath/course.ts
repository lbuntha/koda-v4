/**
 * A language course as the child's path sees it: what it teaches, who gets
 * help in what language, and its kinds of letter. The path reads everything
 * language-specific from here, so a new course needs the Studio, not code.
 */

import { KHMER_LOOKALIKES, type Lookalikes } from "./find";
import type { PathUnit, PublishedStop } from "./readContent";

export interface CourseClass {
  id: string;
  name: Record<string, string>;
}

export interface CourseInfo {
  id: string;
  /** The language taught (km, en, fr …). */
  language: string;
  /** The languages learners may read help in, in the course's order. May be empty. */
  help: string[];
  classes: CourseClass[];
  tiles: string;
  title: Record<string, string>;
  /** Letters that look alike, one group each (b d p q). Missing on a course saved before they existed. */
  lookalikes?: string[][];
  /** Letter teams kept as one tile when a word is split (sh, igh). */
  teams?: string[];
}

/** A course ready to play: its settings, its units, and its stops' content. */
export interface CourseView extends CourseInfo {
  units: readonly PathUnit[] | null;
  /** Every stop's content this view has, by stop id. */
  content: Readonly<Record<string, PublishedStop>>;
  /** Units whose letters are only wrong answers in practice, never shown (a Studio preview of one stop). */
  poolUnits?: readonly PathUnit[];
}

/** What the path knows of the Khmer course before its index has downloaded. */
export const KHMER_COURSE: CourseInfo = {
  id: "km",
  language: "km",
  help: ["en"],
  tiles: "khmer",
  classes: [
    { id: "1", name: { en: "Series 1", km: "សំឡេងអ" } },
    { id: "2", name: { en: "Series 2", km: "សំឡេងអូ" } },
  ],
  title: { en: "Learn Khmer", km: "រៀនភាសាខ្មែរ" },
  lookalikes: KHMER_LOOKALIKES.map((g) => [...g]),
};

/** A course's look-alike groups: its own, else Khmer's for a Khmer course saved before courses had them. */
export const lookalikeGroups = (course: Pick<CourseInfo, "language" | "lookalikes">): Lookalikes =>
  course.lookalikes?.length ? course.lookalikes : course.language === "km" ? KHMER_LOOKALIKES : [];

/** A course this device has not heard of yet: its id is its language until the index says otherwise. */
export const courseFallback = (id: string): CourseInfo =>
  id === "km" ? KHMER_COURSE : { id, language: id.split("-")[0], help: [], classes: [], tiles: "letters", title: {} };

/**
 * The help language a learner reads: the app's language when the course has it;
 * none for a learner who already reads the course's language (a Khmer child on
 * the Khmer course needs no English hints); else the course's first, or none.
 */
export function helpLangFor(course: Pick<CourseInfo, "language" | "help">, uiLang: string): string | null {
  if (course.help.includes(uiLang)) return uiLang;
  if (uiLang === course.language) return null;
  return course.help[0] ?? null;
}

const RTL = new Set(["ar", "he", "fa", "ur", "ps", "sd", "yi", "dv"]);

/** Which way a language's text runs: from the browser's own data when it has it, else a short list. */
export function textDir(lang: string): "ltr" | "rtl" {
  try {
    const locale = new Intl.Locale(lang) as Intl.Locale & { getTextInfo?: () => { direction?: string }; textInfo?: { direction?: string } };
    const dir = locale.getTextInfo?.().direction ?? locale.textInfo?.direction;
    if (dir === "rtl" || dir === "ltr") return dir;
  } catch {
    /* not a language tag the browser knows */
  }
  return RTL.has(lang.split("-")[0]) ? "rtl" : "ltr";
}
