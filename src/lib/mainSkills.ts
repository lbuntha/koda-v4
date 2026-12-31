import { browsingLessonGrade, getCourseLessons, isExtraLesson, isPracticeLesson, type ResolvedLesson } from "../curriculum";
import type { Viewer } from "../skills/viewer";
import { subjectOf } from "./gradeCourse";
import { leadMath } from "./learning/levelCheck";
import { placementFor } from "./learning/placement";
import type { Catalog } from "./learning/recommend";
import { isMainFor, type SkillCatalogEntry } from "./skillCatalog";
import { knownSubjects, type SubjectCatalog } from "./subjects";

/**
 * The main subjects of a grade: what a parent is shown when they add a child,
 * what the child's first lesson comes from, and what today's plan picks from.
 *
 * A skill says so itself in its manifest (`grade`, or `mainGrades` when it
 * spans several), so a new one joins the moment it is published.
 */

type Grade = number | null | undefined;

/** The lessons of a skill that belong to one grade. A course made for the grade is all of it. */
export const lessonsFor = (skill: SkillCatalogEntry, grade: number): ResolvedLesson[] =>
  skill.grade === grade ? skill.lessons : skill.lessons.filter((lesson) => browsingLessonGrade(lesson) === grade);

/** Where a child of this grade begins in a skill. An extra lesson is a choice, never the start. */
export const firstLesson = (skill: SkillCatalogEntry, grade: number): ResolvedLesson =>
  lessonsFor(skill, grade).find((lesson) => !isPracticeLesson(lesson) && !isExtraLesson(lesson)) ?? skill.nextLesson;

/** A grade's main subjects, best first: the math it leads with, then the owner's order of subjects, then the longest. */
export function mainSkills(skills: readonly SkillCatalogEntry[], grade: Grade, catalog: SubjectCatalog): SkillCatalogEntry[] {
  if (grade == null) return [];
  const lead = leadMath(grade);
  const subjects = knownSubjects(catalog);
  const place = (at: number) => (at < 0 ? Infinity : at);
  const rank = (skill: SkillCatalogEntry) => [
    place(lead.indexOf(skill.id)),
    place(subjects.findIndex((subject) => subject.id === subjectOf(skill.id, catalog))),
    -lessonsFor(skill, grade).length,
  ];
  return skills
    .filter((skill) => isMainFor(skill, grade) && skill.status !== "draft" && lessonsFor(skill, grade).length > 0)
    .map((skill) => ({ skill, rank: rank(skill) }))
    .sort((a, b) => {
      const at = a.rank.findIndex((value, i) => value !== b.rank[i]);
      return at < 0 ? a.skill.id.localeCompare(b.skill.id) : a.rank[at] < b.rank[at] ? -1 : 1;
    })
    .map(({ skill }) => skill);
}

/** The skills a parent put first: a subject's id stands for every skill in it, a skill's id for itself. */
export const prioritySkills = (
  priorities: readonly string[] | undefined,
  skills: readonly Pick<SkillCatalogEntry, "id">[],
  catalog: SubjectCatalog,
): Set<string> =>
  new Set(
    priorities?.length
      ? skills.map((skill) => skill.id).filter((id) => priorities.includes(id) || priorities.includes(subjectOf(id, catalog) ?? ""))
      : [],
  );

/**
 * The recommender's catalog, from where this child begins.
 *
 * A level check, or the child's grade in a main subject that spans several,
 * says which lesson is their first. Lessons before it stay open to play but are
 * not suggested. A child who already played one of them is on their own way
 * through, and nothing is skipped for them.
 *
 * Main subjects also open on their own grade's prerequisites only, the rule the
 * padlocks use (`gatingKeys`): Grade 4 does not wait for Grade 2.
 */
export function fromTheirStart(
  catalog: Catalog,
  { viewer, completedLevels, grade, gradeSkills }: {
    viewer: Viewer;
    completedLevels: Record<number, number>;
    grade: Grade;
    gradeSkills?: ReadonlySet<string>;
  },
): Catalog {
  const course = new Map<string, ResolvedLesson[]>();
  for (const lesson of getCourseLessons(viewer)) {
    const list = course.get(lesson.skillId);
    if (list) list.push(lesson);
    else course.set(lesson.skillId, [lesson]);
  }
  const starts = new Map<string, number>();
  const taught = new Map<string, Set<string>>();
  for (const [skillId, lessons] of course) {
    const main = grade != null && Boolean(gradeSkills?.has(skillId));
    const own = main ? lessons.find((lesson) => !isPracticeLesson(lesson) && browsingLessonGrade(lesson) === grade)?.levelNumber ?? 0 : 0;
    const playedBefore = lessons.some((lesson) => lesson.levelNumber < own && (completedLevels[lesson.levelNumber] ?? 0) > 0);
    starts.set(skillId, placementFor(skillId) ?? (playedBefore ? 0 : own));
    if (!main) continue;
    for (const lesson of lessons) {
      const key = `${skillId}|${browsingLessonGrade(lesson)}`;
      const keys = taught.get(key) ?? new Set<string>();
      if (lesson.conceptKey) keys.add(lesson.conceptKey);
      taught.set(key, keys);
    }
  }
  const gradeOf = new Map([...course.values()].flat().map((lesson) => [lesson.levelNumber, browsingLessonGrade(lesson)]));
  return {
    ...catalog,
    lessons: catalog.lessons
      .filter((lesson) => {
        const level = lesson.levelNumber ?? 0;
        return level >= (starts.get(lesson.skillId) ?? 0) || (completedLevels[level] ?? 0) > 0;
      })
      .map((lesson) => {
        const keys = taught.get(`${lesson.skillId}|${gradeOf.get(lesson.levelNumber ?? 0)}`);
        return keys ? { ...lesson, requires: lesson.requires.filter((key) => keys.has(key)) } : lesson;
      }),
  };
}
