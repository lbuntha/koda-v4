import { withGrade } from "../../lib/grades";
import { translate } from "../../lib/i18n";
import { withLessonEdits } from "../../lib/lessonContent";
import { LIBRARY_CONCEPT_NAMES } from "../../library/session";
import { SKILLS } from "../../skills/registry";
import { TRACE_CONCEPT_NAMES } from "../../trace/learning";

/** What a parent reads for something practised: the lesson, and the skill it belongs to. */
export interface ConceptName {
  lesson: string;
  skill: string;
}

/** A lesson's title and its skill's name. */
export const lessonNameOf = (skillId: string, lessonId: string): ConceptName | null => {
  const skill = SKILLS.find((s) => s.manifest.id === skillId);
  const lesson = skill?.lessons.find((l) => l.id === lessonId);
  return skill && lesson ? { lesson: withLessonEdits(skill.manifest.id, lesson).title, skill: withGrade(translate, skill.manifest.name, skill.manifest.grade) } : null;
};

/**
 * Concept key → the lesson that teaches it.
 *
 * Read from the registry rather than the course, and ungated on purpose: a
 * concept the child has practised must still get a name even when the reader's
 * own viewer would not be offered that lesson.
 */
export const conceptNames = (): Map<string, ConceptName> => {
  const names = new Map<string, ConceptName>();
  for (const skill of SKILLS) {
    for (const lesson of skill.lessons) {
      if (lesson.conceptKey && !names.has(lesson.conceptKey)) {
        names.set(lesson.conceptKey, { lesson: withLessonEdits(skill.manifest.id, lesson).title, skill: withGrade(translate, skill.manifest.name, skill.manifest.grade) });
      }
    }
  }
  // Books, writing and languages are modules, not skills, so their concepts are named here.
  for (const [key, name] of Object.entries({ ...LIBRARY_CONCEPT_NAMES, ...TRACE_CONCEPT_NAMES, "khmer-letters": { lesson: "Knowing the Khmer letters", skill: "Learn Khmer" } })) {
    if (!names.has(key)) names.set(key, name);
  }
  return names;
};
