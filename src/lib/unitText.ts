import type { CourseUnit } from "../curriculum";
import { BASE_LANGUAGE, catalogMessages, currentLanguage, hasMessage, translate } from "./i18n";

/**
 * A unit's name and description, in the language on screen.
 *
 * `course.json` is written in English and stays the source. Lessons already
 * carry their unit's name as `category`, translated with the rest of the lesson,
 * so a unit whose lessons use its own name needs nothing more. A skill's catalog
 * can also say it outright, and gives the description, under
 * `units.<unitId>.title` and `units.<unitId>.description`.
 *
 * Only the name changes: "Unit 224: Pre-K — " stays in front, because the pages
 * take that part off themselves.
 */
export function localizeUnit<T extends CourseUnit>(unit: T, language = currentLanguage()): T {
  const lesson = unit.lessons[0];
  if (language === BASE_LANGUAGE || !lesson) return unit;
  const read = (key: string, from = language): string | undefined => {
    const full = `skills.${lesson.skillId}.${key}`;
    return hasMessage(full, from) ? translate(full, undefined, from) : undefined;
  };
  const [, front, name] = /^([^—]*—\s*)(.+)$/.exec(unit.title) ?? ["", "", unit.title];
  const category = `lessons.${lesson.id}.category`;
  // A course with no words in this language answers in English: keep the course's own spelling then.
  const same = (text?: string) => text?.toLowerCase() === name.toLowerCase();
  const found = read(`units.${unit.id}.title`) ?? (same(read(category, BASE_LANGUAGE)) ? read(category) : undefined);
  const title = same(found) ? undefined : found;
  return { ...unit, title: title ? front + title : unit.title, description: read(`units.${unit.id}.description`) ?? unit.description };
}

/**
 * The line under a skill's name, or the words for parents, from the skill's
 * catalog (`about.tagline`, `about.description`). English comes from the
 * manifest, or from the owner's own wording, and is passed in.
 */
export function skillAbout(skillId: string, field: "tagline" | "description", english: string, language = currentLanguage()): string {
  const key = `skills.${skillId}.about.${field}`;
  if (language === BASE_LANGUAGE || !catalogMessages(language).has(key)) return english;
  return translate(key, undefined, language);
}
