import { getSkill, visibleTo } from "../skills/registry";
import { isLearningGrade, KINDERGARTEN, learningGradeForAge, PRE_K, type LearningGrade } from "../lib/grades";
import { ageFromBirthYear, getViewer } from "../skills/viewer";
import { lessonInRegion } from "../skills/region";
import type { Viewer } from "../skills/viewer";
import type { Lesson } from "../skills/types";
import { isPracticeLesson, withoutPracticeLabel } from "../skills/kit/practice";
import courseJson from "./course.json";
import { withLessonEdits } from "../lib/lessonContent";
import { ChildSettingsAPI, type StartingPoint } from "../lib/childSettings";
import { currentLanguage } from "../lib/i18n";
import { localizeUnit } from "../lib/unitText";
import { placementFor } from "../lib/learning/placement";

export { isPracticeLesson };
export { isLearningGrade, LEARNING_GRADES, learningGradeForAge, type LearningGrade } from "../lib/grades";

/** Optional enrichment stays selectable and keeps its own progress, without
 * blocking the core sequence. Older lessons have no path flag. */
export const isExtraLesson = (lesson: Lesson): boolean =>
  (lesson.params?.question as { path?: string } | undefined)?.path === "extra";

/**
 * The course — what is taught, in what order.
 *
 * Sequencing lives here and nowhere else, so two skills can never fight over a
 * lesson's position and reordering a unit never touches a skill folder. A unit
 * may freely mix lessons from different skills: `lessons` holds
 * "skillId/lessonId" references, not imports.
 */
export interface CourseUnitConfig {
  id: string;
  unitNumber: number;
  title: string;
  description: string;
  icon: string;
  lessons: string[];
  /** How many lessons that stood here were taken out: nobody gets their numbers again. */
  retired?: number;
  /** These lessons are numbered from here, outside the count of the course. */
  from?: number;
}

/** A unit with its references resolved to real lessons. */
export interface CourseUnit extends Omit<CourseUnitConfig, "lessons"> {
  lessons: ResolvedLesson[];
}

export interface ResolvedLesson extends Lesson {
  /** "skillId/lessonId" — how the course names it. */
  ref: string;
  skillId: string;
  /** Its number in the whole course, for good (see `lessonNumbers`). What the learner calls "level N". */
  levelNumber: number;
  /** Where it stands in the course, for starting points. The same as its number, except for a skill numbered on its own. */
  place: number;
}

const config = courseJson.units as CourseUnitConfig[];

/**
 * Resolve one reference. Returns undefined when the owning skill is missing or
 * not visible, so disabling a skill removes its lessons from the course rather
 * than leaving a broken entry behind.
 */
function resolve(ref: string, { number: levelNumber, place }: LessonSpot, viewer: Viewer): ResolvedLesson | undefined {
  const [skillId, lessonId] = ref.split("/");
  const owner = getSkill(skillId);
  if (!owner || !visibleTo(owner, viewer)) return undefined;

  const lesson = owner.lessons.find((l) => l.id === lessonId);
  if (!lesson) return undefined;

  // A lesson only some countries teach (inches, Roman-numeral clocks) is held
  // back from everyone else. Admins still see the whole course.
  if (!viewer.showAllSkills && !lessonInRegion(lesson.regions, viewer.region ?? "INTL")) return undefined;

  if (!viewer.showAllSkills && !stillOffered(owner.manifest.offeredIn, lesson)) return undefined;

  // A teacher's wording edit applies here, once, rather than at each display.
  return { ...withLessonEdits(skillId, lesson), ref, skillId, levelNumber, place };
}

/** An older skill keeps only the lessons of the grades that have no course of their own yet (`offeredIn`). */
const stillOffered = (grades: readonly number[] | undefined, lesson: Lesson): boolean => {
  if (!grades) return true;
  const own = browsingLessonGrade(lesson);
  return own !== undefined && grades.includes(own);
};

/**
 * Every course position, ignoring who is looking.
 *
 * Level numbers stay stable because each course reference gets a position
 * before publication and regional filters are applied.
 */
export const wholeCourse = (): ResolvedLesson[] =>
  getCourseLessons({ age: 99, isDeveloper: false, showAllSkills: true });

/**
 * Where a child of this age should start, from the age bands the curriculum
 * already carries. `null` means the beginning.
 *
 * The rule: skip the run of lessons at the front of the course whose age band is
 * *entirely* below the child, and stop at the first lesson whose band still
 * reaches them. So the answer is the level before the first lesson that could
 * still be aimed at this child, and a nine-year-old is never placed past
 * nine-year-old work.
 *
 * Deliberately the conservative reading of the bands, not the generous one. The
 * generous rule — "the last lesson anywhere in the course that is below them" —
 * looks better on a spreadsheet and is wrong twice over: the bands are not
 * monotonic (a wide practice band sits at level 81), so it skips real teaching
 * to get past a practice set, and because the curriculum's highest band ends at
 * 14 it places a thirteen-year-old past the entire course, with nothing left to
 * open. Under-skipping costs a child some easy lessons and a parent one
 * dropdown; over-skipping marks concepts satisfied that nobody did.
 *
 * Age alone is a guess, which is why this is a *starting* point and not a claim:
 * nothing is recorded as completed, the earlier units stay open, and the parent
 * can move it. See `startingPoint` in `childSettings.ts`.
 */
export function startingPointForAge(age: number): number | null {
  if (!Number.isFinite(age) || age <= 0) return null;
  const firstForThem = wholeCourse().find(
    (lesson) => !lesson.ageBand || lesson.ageBand[1] >= age,
  );
  // No band reaches them — the child is older than anything Koda teaches. The
  // last level would leave them nothing at all, so the last *lesson* is where
  // they start rather than past it.
  if (!firstForThem) {
    const all = wholeCourse();
    return all.length > 1 ? all[all.length - 1].place - 1 : null;
  }
  const before = firstForThem.place - 1;
  return before > 0 ? before : null;
}

/**
 * A stored starting point as a level the gating rules can compare against.
 *
 * Idempotent: a number resolves to itself, so the internal plumbing can keep
 * passing plain levels and this may be applied more than once on one path
 * without drifting.
 */
export const resolveStartingPoint = (
  value: StartingPoint,
  age: number,
): number | null => {
  if (value === "age") return startingPointForAge(age);
  if (value === null || value < OWN_NUMBERS) return value;
  return wholeCourse().find((lesson) => lesson.levelNumber === value)?.place ?? value;
};

/**
 * This child's starting point, resolved. The default for every gate below.
 *
 * Reads the viewer the caller already has rather than `getViewer()` where it can,
 * so a screen rendering for a particular learner does not silently place them by
 * whoever the local preview identity happens to be.
 */
const currentStartingPoint = (viewer?: Viewer): number | null =>
  resolveStartingPoint(ChildSettingsAPI.current().startingPoint, (viewer ?? getViewer()).age);

/**
 * The course as the dashboard should render it: units in order, each holding
 * only lessons whose skill is present and visible. Empty units are dropped.
 */
export function getCourseUnits(viewer: Viewer = getViewer()): CourseUnit[] {
  const key = `${currentLanguage()}|${JSON.stringify(viewer)}`;
  let units = built.get(key);
  if (!units) {
    units = buildCourseUnits(viewer);
    if (built.size === 0) queueMicrotask(() => built.clear());
    built.set(key, units);
  }
  return units.slice();
}

/**
 * Courses already built during the current task, by language and viewer.
 *
 * Building one resolves and translates every lesson — about 25 ms on a laptop,
 * several times that on a phone — and the gates ask for it per lesson:
 * `isUnlocked` rebuilt it once for `satisfiedConcepts` and again for an
 * age-based starting point, so the Learn page's pass over ~500 lessons took
 * seconds and froze the app on every start. One render is one synchronous task,
 * so the course is built once for it and dropped as soon as the task ends: a
 * lesson edit, a skill switched off or a new language is picked up on the very
 * next render, exactly as before.
 */
const built = new Map<string, CourseUnit[]>();

/** From here on, numbers belong to a skill numbered on its own. */
const OWN_NUMBERS = 100_000;

interface LessonSpot { number: number; place: number }

/**
 * The number of every lesson. A child's stars are kept by this number, so a
 * lesson keeps it for good: append new lessons at the end of the course, and
 * when a skill is replaced, retire its numbers and give the new one its own.
 */
export function lessonNumbers(units: readonly Pick<CourseUnitConfig, "lessons" | "retired" | "from">[]): Map<string, LessonSpot> {
  const spots = new Map<string, LessonSpot>();
  let level = 0;
  for (const { lessons, retired = 0, from } of units) {
    level += retired;
    lessons.forEach((ref, i) => spots.set(ref, from ? { number: from + i, place: level } : { number: ++level, place: level }));
  }
  return spots;
}

function buildCourseUnits(viewer: Viewer): CourseUnit[] {
  const spots = lessonNumbers(config);
  return config
    .map((unit) => ({
      ...unit,
      lessons: unit.lessons
        .map((ref) => resolve(ref, spots.get(ref)!, viewer))
        .filter((l): l is ResolvedLesson => l !== undefined),
    }))
    .filter((unit) => unit.lessons.length > 0)
    .map((unit) => localizeUnit(unit));
}

/** Every lesson in course order, flattened. */
export function getCourseLessons(viewer?: Viewer): ResolvedLesson[] {
  return getCourseUnits(viewer).flatMap((u) => u.lessons);
}

/** The lesson a given level number refers to. */
export function getLessonByLevel(
  levelNumber: number,
  viewer?: Viewer,
): ResolvedLesson | undefined {
  return getCourseLessons(viewer).find((l) => l.levelNumber === levelNumber);
}

/**
 * A practice lesson's name, for a surface that has already said "practice".
 *
 * The lessons are titled "Practice: Number Bonds" because in the flat course
 * list that word is the only thing telling them apart from the lesson that
 * teaches number bonds. Under a heading that says Practice, or on a card whose
 * whole design says it, the word is there twice — and it is the half that
 * carries no information, so it is the half that goes.
 *
 * The rule itself lives in `skills/kit/practice.ts`, because the round chrome
 * strips the same word from the same titles and a second copy of the regex is
 * how the path and the round come to disagree about what a lesson is called.
 */
export const practiceTitle = withoutPracticeLabel;

/** Every lesson one skill contributes, in course order. */
export function getSkillLessons(skillId: string, viewer?: Viewer): ResolvedLesson[] {
  return getCourseLessons(viewer).filter((l) => l.skillId === skillId);
}

/** Learner-facing position inside a skill, rather than inside the whole course. */
export function skillLessonNumber(lesson: ResolvedLesson, viewer?: Viewer): number {
  const at = getSkillLessons(lesson.skillId, viewer).findIndex(
    (candidate) => candidate.ref === lesson.ref,
  );
  return at < 0 ? lesson.levelNumber : at + 1;
}

/**
 * The lesson immediately after this one in the same skill and the same path.
 * Teaching never spills into optional practice; practice advances through
 * practice only.
 */
export function nextSkillLesson(
  lesson: ResolvedLesson,
  viewer?: Viewer,
): ResolvedLesson | undefined {
  const path = skillPathLessons(lesson, viewer);
  const at = path.findIndex((candidate) => candidate.ref === lesson.ref);
  return at < 0 ? undefined : path.slice(at + 1).find((next) => !isExtraLesson(next));
}

/**
 * Every concept the learner has already been through at least once.
 *
 * The bar here is *completion*, not mastery, and the difference matters. A
 * concept counts as mastered only after eight first attempts spread over two
 * separate days at 85% (`lib/learning/mastery.ts`) — a bar built for deciding
 * whether to advance or reteach. Gating the padlocks on it would leave a child
 * who has just played a lesson perfectly still shut out of the next one until
 * the day after tomorrow, which reads as the app being broken rather than as
 * careful pedagogy. `lib/learning/recommend.ts` already draws this line: those
 * are deliberately different bars, and this is the low one.
 */
export function satisfiedConcepts(
  completed: Record<number, number>,
  viewer?: Viewer,
  startingPoint: number | null = currentStartingPoint(viewer),
): Set<string> {
  const keys = new Set<string>();
  // Read once a skill: it comes from storage, and the course has over a thousand lessons.
  const starts = new Map<string, number | null>();
  const startOf = (skillId: string): number | null => {
    if (!starts.has(skillId)) starts.set(skillId, placementFor(skillId));
    return starts.get(skillId)!;
  };
  for (const lesson of getCourseLessons(viewer)) {
    if (!lesson.conceptKey) continue;
    // Either the learner finished it, or a grown-up placed them past it. The
    // second is not evidence and is never recorded as any — it only stops a
    // prerequisite the child was started beyond from locking everything after
    // it, which would leave a placed learner with nothing open at all.
    const done = (completed[lesson.levelNumber] ?? 0) > 0;
    // The skill's own placement check ("Where do I start?") counts the same way.
    const skillStart = startOf(lesson.skillId);
    const placedPast = (startingPoint !== null && lesson.place <= startingPoint)
      || (skillStart !== null && lesson.levelNumber < skillStart);
    if (done || placedPast) keys.add(lesson.conceptKey);
  }
  return keys;
}

/**
 * Whether a lesson is open to this learner yet.
 *
 * Answered from the lesson's own `requires`, which is where the curriculum
 * actually states its prerequisites. This used to ask a much cruder question —
 * "is the lesson before this one in the same skill finished?" — which quietly
 * turned a branching graph into a single-file queue. In the counting skill
 * alone that cost the learner a whole second entry point: `quick-dice-patterns`
 * declares no prerequisites at all and is open from day one, but sat behind
 * three unrelated lessons because it happened to be fourth in the list.
 *
 * A lesson with no `requires` is open. A lesson already completed stays open,
 * so a curriculum edit can never strand a child outside something they have
 * done.
 *
 * Lives here rather than in the page that draws the padlock, so the learning
 * path and anything else asking "can they do this yet?" cannot disagree.
 */
export function isUnlocked(
  lesson: ResolvedLesson,
  completed: Record<number, number>,
  viewer?: Viewer,
  startingPoint: number | null = currentStartingPoint(viewer),
  /** Already worked out by a caller that asks about many lessons at once. */
  concepts?: Set<string>,
): boolean {
  if ((completed[lesson.levelNumber] ?? 0) > 0) return true;
  // Placed past it: open, but still unplayed. It shows as available rather than
  // as finished, so a child who was started at Unit 3 can go back to Unit 1 —
  // and the report still says, truthfully, that they have not done it.
  if (startingPoint !== null && lesson.place <= startingPoint) return true;
  // Placed in this skill by its "Where do I start?" check: open up to there.
  const skillStart = placementFor(lesson.skillId);
  if (skillStart !== null && lesson.levelNumber <= skillStart) return true;
  const gates = gatingKeys(lesson, viewer);
  if (!gates.length) return true;

  const satisfied = concepts ?? satisfiedConcepts(completed, viewer, startingPoint);
  return gates.every((key) => satisfied.has(key));
}

/**
 * The prerequisites that actually lock a lesson: the ones its own skill teaches.
 *
 * One rule for every skill, so each one can be opened and started from its
 * first lesson. `requires` still names concepts from other skills — Cross Math
 * builds on `counter`, Multiplication on `count-on` — and those stay in the
 * data as the curriculum's statement of what helps, for recommendations and
 * reports. They no longer lock anything. Gating on them sent a learner who
 * opened Cross Math, Addition, Multiplication or Colour Sweeper straight to
 * Counting instead, and made every new skill inherit a wall from whichever
 * skill its first lesson happened to cite.
 *
 * Inside a skill nothing changes: lessons still open in the order their own
 * `requires` describe.
 */
export function gatingKeys(lesson: ResolvedLesson, viewer?: Viewer): string[] {
  if (!lesson.requires?.length) return [];
  /* In a graded skill, its own grade: Grade 2 opens without Grade 1 played.
     The cross-grade `requires` stay in the data for recommendations. */
  const grade = browsingLessonGrade(lesson);
  const own = new Set(
    getSkillLessons(lesson.skillId, viewer)
      .filter((l) => browsingLessonGrade(l) === grade)
      .map((l) => l.conceptKey)
      .filter((key): key is string => Boolean(key)),
  );
  return lesson.requires.filter((key) => own.has(key));
}

/* -------------------------------------------------------------------------- */
/* Grades                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * The school grade a lesson is written for, from its Cambodian curriculum tag
 * (`curricula.KH: "G2"` → 2). Undefined for a lesson with no grade.
 *
 * A skill whose lessons carry two or more grades is a *graded* skill (Wonder
 * Lab): each grade is its own path. A learner picks any grade, lessons wait
 * only on lessons of their own grade, and "Lesson 3" and "next lesson" count
 * inside the grade. A skill with no grades, or one, is unchanged.
 */
export function lessonGrade(lesson: Pick<Lesson, "curricula">): number | undefined {
  const tag = lesson.curricula?.KH?.match(/^G(\d+)$/);
  return tag ? Number(tag[1]) : undefined;
}

export function suggestedLearningGrade(birthYear: number | null | undefined, year = new Date().getFullYear()): LearningGrade | null {
  return birthYear == null ? null : learningGradeForAge(ageFromBirthYear(birthYear, year));
}

/**
 * The one grade a lesson belongs to. Published lessons without a curriculum tag
 * use their existing age band: one that ends by 5 is a Pre-K lesson, one that
 * starts before Grade 1 and ends by 6 is a Kindergarten lesson, and any other
 * belongs to the grade it starts in, never below Grade 1.
 */
export function browsingLessonGrade(lesson: Pick<Lesson, "curricula" | "ageBand">): LearningGrade | undefined {
  const tagged = lessonGrade(lesson);
  if (tagged !== undefined) return isLearningGrade(tagged) ? tagged : undefined;
  if (!lesson.ageBand) return undefined;
  const [from, to] = lesson.ageBand;
  if (from <= 5 && to <= 6) return to <= 5 ? PRE_K : KINDERGARTEN;
  return learningGradeForAge(Math.max(6, from));
}

/**
 * Whether a lesson is offered in a grade. The same as belonging to it, except
 * the years before Grade 1 also take the lessons a child of that age can begin,
 * and Grade 1 keeps the Kindergarten ones as a warm-up: the first counting
 * lessons are for ages 4 to 6, so they are in all three.
 */
export function lessonFitsGrade(lesson: Pick<Lesson, "curricula" | "ageBand">, grade: number): boolean {
  const own = browsingLessonGrade(lesson);
  if (own === grade) return true;
  if (own === undefined || own === PRE_K || lessonGrade(lesson) !== undefined || !lesson.ageBand) return false;
  if (grade === 1) return own === KINDERGARTEN;
  return grade <= KINDERGARTEN && lesson.ageBand[0] <= grade + 5;
}

/** First and last grade a skill's lessons belong to; undefined when none says. */
export function gradeSpan(lessons: readonly Pick<Lesson, "curricula" | "ageBand">[]): [number, number] | undefined {
  const grades = lessons.map(browsingLessonGrade).filter((g): g is LearningGrade => g !== undefined);
  return grades.length ? [Math.min(...grades), Math.max(...grades)] : undefined;
}

/** The grades a list of lessons covers, lowest first — empty unless two or more. */
export function lessonGrades(lessons: Pick<Lesson, "curricula">[]): number[] {
  const grades = [
    ...new Set(lessons.map(lessonGrade).filter((g): g is number => g !== undefined)),
  ].sort((a, b) => a - b);
  return grades.length > 1 ? grades : [];
}

/**
 * The grade that fits a child of this age: the highest grade whose youngest
 * lessons are written for this age or younger (in Cambodia Grade 1 starts at
 * 6, so 6 → G1, 7 → G2). Younger than every grade → the first grade.
 */
export function gradeForAge(
  lessons: Pick<Lesson, "curricula" | "ageBand">[],
  age: number,
): number | undefined {
  const grades = lessonGrades(lessons);
  if (!grades.length) return undefined;
  const youngest = (grade: number) =>
    Math.min(
      ...lessons
        .filter((lesson) => lessonGrade(lesson) === grade && lesson.ageBand)
        .map((lesson) => lesson.ageBand![0]),
    );
  return [...grades].reverse().find((grade) => youngest(grade) <= age) ?? grades[0];
}

/** The preferred grade when this skill offers it, then the age-based suggestion or first available grade. */
export function skillGrade(
  lessons: ResolvedLesson[],
  age: number | null,
  preferredGrade: LearningGrade | null = null,
): number | undefined {
  const grades = lessonGrades(lessons);
  if (preferredGrade !== null && grades.includes(preferredGrade)) return preferredGrade;
  return age === null ? grades[0] : gradeForAge(lessons, age);
}

export function lessonsInGrade(
  lessons: ResolvedLesson[],
  age: number | null,
  preferredGrade?: LearningGrade | null,
): ResolvedLesson[] {
  const grade = skillGrade(lessons, age, preferredGrade);
  return grade === undefined ? lessons : lessons.filter((lesson) => lessonGrade(lesson) === grade);
}

/**
 * The lesson to play *first*, when this one is locked.
 *
 * A padlock that names no reason and no route is a dead end with a picture on
 * it. Colour Sweeper is the case that made this necessary: its very first
 * lesson requires `counter`, which is taught in counting, so a learner who had
 * not been through counting found all forty stones grey and nothing on the page
 * saying why — or that two lessons in another skill would open all of them.
 *
 * Walks the prerequisite graph rather than reading one hop, because one hop is
 * usually another padlock. `counter` is taught by a lesson that itself needs
 * `corresponder`, and answering "play Counting Scattered Objects" would have
 * moved the wall rather than explained it. What comes back is a lesson the
 * learner can actually open today.
 *
 * Teaching before practice, and the whole route is searched for a teaching
 * answer before a practice one is entertained — not merely preferred at each
 * step. `counter` is taught by a locked teaching lesson *and* by an open
 * counting practice round, so a per-step preference handed a child the practice
 * round: the one thing `resumeLesson` is explicit is never the next step. Two
 * passes instead, so "Counting in a Row, two lessons back" wins over "a
 * practice round you could play right now". A concept taught *only* by practice
 * still answers with it on the second pass — a route the child can walk beats a
 * silence.
 *
 * `undefined` means either the lesson is already open, or nothing in the course
 * teaches what it asks for. The second is a curriculum bug rather than a state
 * a learner can be in, and the caller says less rather than guessing.
 */
export function unlockedBy(
  lesson: ResolvedLesson,
  completed: Record<number, number>,
  viewer?: Viewer,
  startingPoint: number | null = currentStartingPoint(viewer),
): ResolvedLesson | undefined {
  const satisfied = satisfiedConcepts(completed, viewer, startingPoint);
  if (isUnlocked(lesson, completed, viewer, startingPoint, satisfied)) return undefined;

  const course = getCourseLessons(viewer);

  const search = (allowPractice: boolean): ResolvedLesson | undefined => {
    // Keys rather than lessons: a concept taught in three places is one question
    // asked once, and this is also what stops a cycle in a hand-edited course
    // from turning into a stack overflow on a child's tablet. Fresh per pass,
    // so the second is not short-circuited by what the first ruled out.
    const asked = new Set<string>();

    const walk = (target: ResolvedLesson): ResolvedLesson | undefined => {
      for (const key of gatingKeys(target, viewer)) {
        if (satisfied.has(key) || asked.has(key)) continue;
        asked.add(key);

        const teachers = course.filter(
          (l) => l.conceptKey === key && (allowPractice || !isPracticeLesson(l)),
        );

        const open = teachers.find((l) => isUnlocked(l, completed, viewer, startingPoint, satisfied));
        if (open) return open;

        for (const teacher of teachers) {
          const deeper = walk(teacher);
          if (deeper) return deeper;
        }
      }
      return undefined;
    };

    return walk(lesson);
  };

  return search(false) ?? search(true);
}

/**
 * What is standing in the way of a whole skill, if anything is.
 *
 * `resumeLesson` hands back `undefined` for two states that look identical and
 * could not be less alike — the path is finished, or none of it has opened yet
 * — and leaves the caller to tell them apart. Every caller has to, so the rule
 * lives here rather than being rediscovered in each page's JSX, which is where
 * it was got wrong: the skill page read "no next lesson" as "finished" and told
 * a learner staring at forty padlocks that every lesson was complete.
 *
 * The two are separated by the only thing that separates them: whether any of
 * the *teaching* has been played. Practice is excluded for the reason it is
 * excluded everywhere else — a single practice round played early does not mean
 * a path has been started, and it is never the next step.
 *
 * `undefined` means there is nothing in the way: either something is open, or
 * the path is genuinely done.
 */
export function blockedFrom(
  lessons: ResolvedLesson[],
  completed: Record<number, number>,
  viewer?: Viewer,
  startingPoint: number | null = currentStartingPoint(viewer),
): ResolvedLesson | undefined {
  if (resumeLesson(lessons, completed, viewer, startingPoint)) return undefined;

  const taught = lessons.filter((lesson) => !isPracticeLesson(lesson) && !isExtraLesson(lesson));
  const wall = taught.find(
    (lesson) =>
      (completed[lesson.levelNumber] ?? 0) === 0 &&
      !isUnlocked(lesson, completed, viewer, startingPoint),
  );
  return wall ? unlockedBy(wall, completed, viewer, startingPoint) : undefined;
}

/**
 * The lesson "Continue" should open, out of a set the learner is looking at.
 *
 * `lessons` is whatever list is on screen — usually one skill's, in course
 * order — while `completed` stays the whole course's record, because a
 * prerequisite may live in a skill this page is not showing.
 *
 * The rule is "the first unplayed lesson after the furthest one finished". Two
 * cases make it that rather than simply "the first unplayed one":
 *
 *  - A grown-up who placed a child mid-course leaves every lesson before the
 *    starting point open but unplayed. Resuming at the earliest of those would
 *    send a child eight lessons in back to lesson one.
 *  - Lessons do not have to be finished in order: `requires` describes a graph,
 *    so a learner can legitimately be past a lesson they skipped.
 *
 * When nothing is left after the furthest finished lesson it falls back to the
 * earliest playable one — that skipped lesson is then genuinely what is next.
 * Returns undefined when there is nothing open and unplayed at all, which is
 * both "finished" and "everything remaining is locked"; the caller decides what
 * to offer instead, and must not fall back to the first lesson in the list.
 *
 * **Practice is not an answer to this question, and not evidence about it
 * either.** The course files practice in units of its own at the end of the
 * flat list, so reading straight through it made "Continue" point at
 * "Practice: Frames" the moment the teaching ran out — offering, as the next
 * step, the one thing that is explicitly the learner's own choice to take up.
 * Worse in the other direction: a single practice run played early moved the
 * "furthest played" mark into the practice block, and every unplayed teaching
 * lesson behind it was then skipped. So practice is excluded from both halves —
 * the candidates and the mark. `lib/learning/recommend.ts` holds the same line
 * for the same reasons, and the Practice section stays open to anyone who taps
 * it.
 */
export function resumeLesson(
  lessons: ResolvedLesson[],
  completed: Record<number, number>,
  viewer?: Viewer,
  startingPoint?: number | null,
): ResolvedLesson | undefined {
  const taught = lessons.filter((lesson) => !isPracticeLesson(lesson) && !isExtraLesson(lesson));
  const played = (lesson: ResolvedLesson) => (completed[lesson.levelNumber] ?? 0) > 0;
  const open = (lesson: ResolvedLesson) =>
    !played(lesson) &&
    (startingPoint === undefined
      ? isUnlocked(lesson, completed, viewer)
      : isUnlocked(lesson, completed, viewer, startingPoint));

  const lastPlayed = taught.reduce((at, lesson, i) => (played(lesson) ? i : at), -1);
  /*
   * A child the placement check started further in, who has not played this
   * skill yet, begins at the lesson it found — not at lesson 1.
   */
  const skillStart = lastPlayed < 0 && taught[0] ? placementFor(taught[0].skillId) : null;
  if (skillStart !== null) {
    const placed = taught.find((lesson) => lesson.levelNumber >= skillStart && open(lesson));
    if (placed) return placed;
  }
  return taught.slice(lastPlayed + 1).find(open) ?? taught.find(open);
}

/**
 * The lessons that share a path with this one — teaching, or practice.
 *
 * The same split `nextSkillLesson` walks, named once so that "which lesson is
 * this, out of how many" and "what comes after it" cannot answer from two
 * different lists. A skill of fifteen lessons and five practice rounds is not a
 * course of twenty: the child working through the teaching is fifteen from the
 * end, and telling them otherwise is what made the last lesson read as "15 of
 * 20" — an ending that looks like a stall.
 */
export function skillPathLessons(lesson: ResolvedLesson, viewer?: Viewer): ResolvedLesson[] {
  const practice = isPracticeLesson(lesson);
  const grade = lessonGrade(lesson);
  return getSkillLessons(lesson.skillId, viewer).filter(
    (candidate) => isPracticeLesson(candidate) === practice && lessonGrade(candidate) === grade,
  );
}

/** Where this lesson sits in its own path: "Lesson 15 of 15". */
export function pathPosition(
  lesson: ResolvedLesson,
  viewer?: Viewer,
): { number: number; total: number } {
  const path = skillPathLessons(lesson, viewer);
  const at = path.findIndex((candidate) => candidate.ref === lesson.ref);
  return { number: at < 0 ? 1 : at + 1, total: path.length || 1 };
}

/**
 * A stable pseudo-random index.
 *
 * Stable is the operative word. `Math.random()` in a render picks a different
 * round every time React redraws, so the card under the child's finger changes
 * between them seeing it and tapping it. Hashing a seed that only moves when
 * something actually happens gives variety across sittings and none within one.
 */
const seededIndex = (count: number, seed: string): number => {
  let h = 5381;
  for (let i = 0; i < seed.length; i += 1) h = ((h << 5) + h + seed.charCodeAt(i)) | 0;
  return count > 0 ? Math.abs(h) % count : 0;
};

/**
 * The practice round to offer a learner who has just finished the teaching.
 *
 * One they have not played, picked at random from those; once they have played
 * them all, at random from the set. **Random on purpose, and it is the one
 * place in the course that is.** Teaching is a path: each lesson assumes the
 * one before it, so `resumeLesson` and `lib/learning/recommend.ts` both walk it
 * in order and refuse to skip. Practice is not a path — every round is the same
 * techniques again with the hints, the voice and the explanation removed, and
 * no round assumes any other. Handing back "the first one you have not played"
 * made a set of five feel like five more lessons to get through, in a fixed
 * order, when what it is is a bag to draw from.
 *
 * This is an *invitation*, never the next step: `resumeLesson` and the path
 * still refuse to walk teaching into practice. What it fixes is the dead end at
 * the other end of that rule — a child who finishes the last lesson was shown a
 * screen with nowhere to go, while five practice rounds sat unopened below.
 */
export function practiceInvitation(
  skillId: string,
  completed: Record<number, number>,
  viewer?: Viewer,
): ResolvedLesson | undefined {
  // Locked rounds are not offered. A learner reaching this point has finished
  // the teaching, so in practice nothing is — but an offer that opens a padlock
  // is worse than no offer, and the check costs a line.
  const practice = getSkillLessons(skillId, viewer)
    .filter(isPracticeLesson)
    .filter((lesson) => isUnlocked(lesson, completed, viewer));

  const unplayed = practice.filter((lesson) => (completed[lesson.levelNumber] ?? 0) === 0);
  const pool = unplayed.length ? unplayed : practice;
  if (!pool.length) return undefined;

  /* The seed moves when the learner does. Two rounds finished is a different
     draw from three, so the offer changes between sittings; nothing changes
     while the screen is up, because nothing here changes without a round
     ending. */
  const rounds = Object.values(completed).filter((stars) => stars > 0).length;
  return pool[seededIndex(pool.length, `${skillId}:${rounds}:${pool.length}`)];
}
