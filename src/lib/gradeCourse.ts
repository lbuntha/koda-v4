import { isPracticeLesson, lessonFitsGrade, type CourseUnit, type LearningGrade, type ResolvedLesson } from "../curriculum";
import { buildSkillCatalog, type SkillCatalogEntry } from "./skillCatalog";
import { GAME_KINDS, type GameKind } from "../skills/types";
import { DEFAULT_SUBJECTS, THINKING, type SubjectCatalog } from "./subjects";

/**
 * One grade, sorted the way Discovery shows it: its subjects, the games, and
 * whatever nobody filed. A subject opens on the grade's own course, cut into
 * categories, and then "more practice": the skills that span grades.
 */

/** The place in Discovery that holds every game. Never a subject's id: those start with a letter. */
export const GAMES = "__games";

export interface Tally { lessons: number; questions: number; done: number }

export function tally(lessons: readonly ResolvedLesson[], completed: Readonly<Record<number, number>>): Tally {
  let questions = 0;
  let done = 0;
  for (const lesson of lessons) {
    questions += Number((lesson.params?.question as { questionsPerRound?: number } | undefined)?.questionsPerRound ?? 0);
    if ((completed[lesson.levelNumber] ?? 0) > 0) done += 1;
  }
  return { lessons: lessons.length, questions, done };
}

export const lessonsOf = (skills: readonly SkillCatalogEntry[]): ResolvedLesson[] => skills.flatMap((skill) => skill.lessons);

export interface SubjectPlace {
  id: string;
  /** The grade's main courses in this subject. */
  course: SkillCatalogEntry[];
  /** Skills for several grades, holding only this grade's lessons. */
  more: SkillCatalogEntry[];
}

export interface GradePlaces { subjects: SubjectPlace[]; games: SkillCatalogEntry[]; rest: SkillCatalogEntry[] }

/** A subject the owner chose, else the one the skill ships with: a new skill is filed before anybody files it. */
export const subjectOf = (skillId: string, catalog: SubjectCatalog): string | undefined =>
  catalog.assignments[skillId] ?? DEFAULT_SUBJECTS.assignments[skillId];

/** `grade` null is every grade: nothing is a main course then, so everything is under `more`. */
export function gradePlaces(
  skills: readonly SkillCatalogEntry[],
  catalog: SubjectCatalog,
  grade: LearningGrade | null,
  completed: Record<number, number>,
): GradePlaces {
  const here = grade === null ? [...skills] : buildSkillCatalog(
    skills.flatMap((skill) => {
      if (skill.grade !== undefined) return skill.grade === grade ? [skill] : [];
      return [{ ...skill, lessons: skill.lessons.filter((lesson) => lessonFitsGrade(lesson, grade)) }];
    }),
    completed,
  );
  const places = new Map<string, SubjectPlace>();
  const games: SkillCatalogEntry[] = [];
  const rest: SkillCatalogEntry[] = [];
  for (const skill of here) {
    const id = subjectOf(skill.id, catalog) ?? (skill.game && THINKING);
    if (id === THINKING) {
      games.push(skill);
      continue;
    }
    if (!id) {
      rest.push(skill);
      continue;
    }
    const place = places.get(id) ?? { id, course: [], more: [] };
    (grade !== null && skill.grade === grade ? place.course : place.more).push(skill);
    places.set(id, place);
  }
  let subjects = [...places.values()];
  /* A grade with its own courses is those subjects. Two odd lessons of another are practice, not a subject. */
  if (subjects.some((place) => place.course.length)) {
    rest.unshift(...subjects.filter((place) => !place.course.length).flatMap((place) => place.more));
    subjects = subjects.filter((place) => place.course.length);
  }
  return { subjects, games, rest };
}

/** The games on their shelves, empty ones left out. One saved before there were shelves is a puzzle. */
export const gameShelves = (games: readonly SkillCatalogEntry[]): { kind: GameKind; games: SkillCatalogEntry[] }[] => {
  const shelf = (game: SkillCatalogEntry): GameKind => (game.game && GAME_KINDS.includes(game.game) ? game.game : "logic");
  return GAME_KINDS.map((kind) => ({ kind, games: games.filter((game) => shelf(game) === kind) })).filter((found) => found.games.length);
};

/** One part of a course: the lessons that teach it, then the practice that follows them. */
export interface Category {
  id: string;
  name: string;
  skillId: string;
  /** Its place in the skill's own course, for its picture. */
  index: number;
  lessons: ResolvedLesson[];
}

/** "Unit 272: Kindergarten — Number Detectives" is "Number Detectives" to a child. */
export const categoryName = (title: string): string => title.replace(/^[^—]*—\s*/, "") || title;

/** A course's units as categories. A unit that is all practice belongs to the category before it. */
export function courseCategories(units: readonly CourseUnit[], skillId: string): Category[] {
  const found: Category[] = [];
  for (const unit of units) {
    const lessons = unit.lessons.filter((lesson) => lesson.skillId === skillId);
    if (!lessons.length) continue;
    const last = found[found.length - 1];
    if (last && lessons.every(isPracticeLesson)) last.lessons.push(...lessons);
    else found.push({ id: unit.id, name: categoryName(unit.title), skillId, index: found.length, lessons: [...lessons] });
  }
  return found;
}

/** The category to go on with: the first one started and not finished, else the first not finished. */
export function currentCategory(categories: readonly Category[], completed: Readonly<Record<number, number>>): string | undefined {
  const open = categories.filter((category) => tally(category.lessons, completed).done < category.lessons.length);
  return (open.find((category) => tally(category.lessons, completed).done > 0) ?? open[0])?.id;
}
