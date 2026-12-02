/**
 * The course a path screen is playing, for the rounds inside it: its language
 * (reading aloud, `lang`, direction), the help language this learner reads,
 * and whether practice is logged. Without a provider the rounds play Khmer,
 * as they always have.
 */

import React, { createContext, useContext } from "react";
import { useT } from "../lib/i18n";
import { SoundNames, sayUnit } from "../soundNames/store";
import { sayAny } from "../library/voice";
import { helpLangFor, KHMER_COURSE, textDir } from "./course";

export interface PathCourse {
  id: string;
  language: string;
  /** The help language this learner reads on the meet screen, or none. */
  help: string | null;
  /** The help a reading round shows: the learner's, else the course's first (as the Read step always showed English). */
  readHelp: string | null;
  dir: "ltr" | "rtl";
  /** False in a Studio preview: nothing goes in the learning log. */
  logs: boolean;
}

const Ctx = createContext<PathCourse | null>(null);

export const PathCourseProvider: React.FC<{ value: PathCourse; children: React.ReactNode }> = ({ value, children }) => (
  <Ctx.Provider value={value}>{children}</Ctx.Provider>
);

export function usePathCourse(): PathCourse {
  const given = useContext(Ctx);
  const { language } = useT();
  return given ?? pathCourseOf(KHMER_COURSE, language);
}

export const pathCourseOf = (course: { id: string; language: string; help: string[] }, uiLang: string, logs = true): PathCourse => ({
  id: course.id,
  language: course.language,
  help: helpLangFor(course, uiLang),
  readHelp: helpLangFor(course, uiLang) ?? course.help[0] ?? null,
  dir: textDir(course.language),
  logs,
});

/**
 * Say a letter by its sound name (Language Studio → Sound names): Khmer's from
 * its recorded classroom names (as always); another course's from its recording,
 * else this device's voice reading the name written for it.
 */
export const sayLetter = (course: Pick<PathCourse, "id" | "language">, symbol: string, clip?: string | null): Promise<boolean> =>
  course.language === "km"
    ? sayUnit(symbol)
    : sayAny(SoundNames.spoken(course.id, symbol), course.language, clip ?? SoundNames.clipFor(course.id, symbol));

/** Say a word or sentence of the course. */
export const sayText = (course: Pick<PathCourse, "language">, text: string, clip?: string | null): Promise<boolean> =>
  sayIn(course.language, text, clip);

/** Say text in a language: its recording first, then a voice for that language only. */
export const sayIn = (lang: string, text: string, clip?: string | null): Promise<boolean> => sayAny(text, lang, clip ?? undefined);
