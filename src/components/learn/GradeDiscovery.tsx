import type { ReactNode } from "react";
import { UNIT_PICTURES } from "../../curriculum/unitPictures";
import { Check, Download, Lock, Play } from "lucide-react";
import { isPracticeLesson, isUnlocked, LEARNING_GRADES, practiceTitle, satisfiedConcepts, type LearningGrade, type ResolvedLesson } from "../../curriculum";
import { currentCategory, lessonsOf, tally, type Category, type SubjectPlace, type Tally } from "../../lib/gradeCourse";
import { gradeName } from "../../lib/grades";
import { useT } from "../../lib/i18n";
import { premiumLocked } from "../../lib/premiumLessons";
import { themeSystem } from "../../lib/themeSystem";
import { Picture } from "../../skills/kit/early/Picture";
import type { Viewer } from "../../skills/viewer";
import { UIButton, UIProgressBar } from "../ui";
import { UIGradeIcon } from "../ui/UIGradeIcon";
import { tilePicture, type LearnTile } from "./LearnTiles";

/**
 * The pages of Discovery: a grade's subjects, one subject's categories, one
 * category's lessons, and choosing the grade. Each is a page of a few big
 * things, and each thing says how much is inside it.
 *
 * Widths are the page's own (`@container`), not the screen's: a tablet with
 * the menu open has a phone's room beside it.
 */

const TAP = "transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-400 motion-reduce:transition-none motion-reduce:hover:translate-y-0";

/** Three pictures and a colour for each school subject. Another subject keeps its own tile's. */
const SUBJECT_LOOK: Record<string, { bg: string; pictures: [string, string, string] }> = {
  math: { bg: "bg-[#ded5ff] dark:bg-[#3e2f86]", pictures: ["number-1", "number-2", "number-3"] },
  english: { bg: "bg-[#ffd6e5] dark:bg-[#6f2750]", pictures: ["letter-big-a", "letter-big-b", "letter-big-c"] },
  science: { bg: "bg-[#c8f0db] dark:bg-[#175440]", pictures: ["magnet", "seedling", "sun"] },
  "social-studies": { bg: "bg-[#cfe6ff] dark:bg-[#1f4777]", pictures: ["firefighter", "school", "angkor"] },
  art: { bg: "bg-[#ffdccb] dark:bg-[#74381f]", pictures: ["pencil-big", "flower-big", "heart"] },
};

/** A picture for each category of a course, in the course's order. */
const CATEGORY_PICTURES: Record<string, readonly string[]> = {
  "prek-math": ["ball", "cube-red", "box", "snake-big", "apple", "duck", "moon", "number-8", "shelf", "cone-blue", "tower-big", "duckling", "note-500"],
  "prek-words": ["chair", "jump", "drum", "letter-big-a", "letter-small-b", "book"],
  "prek-art": ["heart", "pencil-big", "home-float", "kite", "fox"],
  "kindergarten-math": ["number-5", "carrot-big", "mango", "number-11", "frog", "duck", "cake", "triangle-blue", "star", "clock"],
  "grade1-math": ["number-20", "seedling", "seesaw", "stack-3", "egg-cracked", "dice", "balloon", "box", "book", "stack-5", "pencil-big", "clock", "note-1000", "cube-green", "pizza", "web", "tray", "flag"],
  "grade2-math": ["ladder-big", "box", "magnet", "egg", "apple-bitten", "note-1000", "seesaw", "basket", "frog", "book", "balloon", "car", "kite", "home-stilts", "home-float", "plate", "pizza", "pencil-big", "bucket", "clock", "cube-green", "flag", "home-tent"],
  "grade3-math": ["box", "ladder-big", "basket", "egg", "note-1000", "seedling", "spider", "tray", "jar", "box-front", "van", "letter", "book", "pizza", "orange", "rope", "bottle", "clock", "triangle-blue", "garden", "dice", "kite"],
  "grade2-community": ["map", "mountain", "city", "hospital", "hand", "basket", "jar", "angkor", "drum", "clock", "book", "cambodia", "boat", "bin-blue", "school", "pencil-big"],
  "grade3-community": ["map", "river", "ship", "city", "hospital", "hand", "van", "note-1000", "angkor", "clock", "book", "phone"],
  "grade3-science": ["seesaw", "car", "magnet", "cup-glass", "lamp-on", "butterfly", "seedling", "pond", "rock", "river", "rain", "book"],
  "grade2-science": ["pencil-big", "sponge", "ice", "cup", "car", "frog", "seedling", "flower", "nest", "mountain", "rock", "cloud", "lamp-on", "heart", "water", "book"],
  "grade3-english": ["letter-big-a", "box", "pencil-big", "read", "kite", "fox", "drum", "book", "map", "key", "train", "clock", "pen", "gift", "seedling", "chair"],
  "grade2-english": ["ear", "kite", "moon", "drum", "sun", "read", "fox", "boat", "book", "owl", "key", "pencil-big", "clock", "pen", "letter", "kite", "lamp", "heart"],
  "kindergarten-english": ["letter-big-a", "drum", "letter-small-m", "cube-blue", "cat", "ship", "read", "dog", "pen", "book-front"],
  "kindergarten-science": ["sponge", "ice", "magnet", "lamp-on", "seedling", "nest", "mountain", "umbrella"],
  "kindergarten-community": ["doctor", "school", "map", "river", "stall", "lantern", "flag", "phone"],
};

const categoryPicture = (category: Category): string => {
  const pictures = CATEGORY_PICTURES[category.skillId];
  return pictures ? pictures[category.index % pictures.length] : (UNIT_PICTURES[category.id] ?? "star");
};

/** "73 lessons · 239 questions". */
export function Counts({ of, className = "" }: { of: Tally; className?: string }) {
  const { t } = useT();
  return (
    <span className={`block text-sm font-semibold ${className}`}>
      <span className="whitespace-nowrap">{t("learnHub.lessonCount", { count: of.lessons })}</span>
      {of.questions > 0 && <> · <span className="whitespace-nowrap">{t("learnHub.questionCount", { count: of.questions })}</span></>}
    </span>
  );
}

/** A page's name, what is in it, and what can be done from here. */
export function PlaceTitle({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 sm:items-center">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold leading-tight text-ink sm:text-3xl">{title}</h1>
        {children}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

export const SectionTitle = ({ children }: { children: ReactNode }) => <h2 className="text-xl font-bold leading-tight text-ink">{children}</h2>;

/** Which grade: every one as its picture, the child's own marked. */
export function GradeChooser({ value, own, onChange }: { value: LearningGrade | null; own: LearningGrade | null; onChange(grade: LearningGrade | null): void }) {
  const { t } = useT();
  return (
    <div className="@container">
      <div role="radiogroup" aria-label={t("learnHub.whichGrade")} className="grid grid-cols-2 gap-3 @lg:grid-cols-3 @lg:gap-4">
        {[...LEARNING_GRADES, null].map((grade) => {
          const on = grade === value;
          return (
            <button key={grade ?? "all"} type="button" role="radio" aria-checked={on} onClick={() => onChange(grade)}
              className={`relative flex min-h-28 flex-col items-center justify-center gap-1.5 rounded-3xl bg-surface p-3 text-center font-bold text-ink shadow-sm ${TAP} ${on ? "ring-4 ring-violet-500" : "ring-1 ring-line"}`}>
              <UIGradeIcon grade={grade} className="size-16 @lg:size-20" />
              {grade === null ? t("catalog.allGrades") : gradeName(t, grade)}
              {grade !== null && grade === own && <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">{t("learnHub.myGrade")}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* Four fill one row, three fill one row, and on a phone an odd last one takes the whole width. */
const subjectGrid = (count: number) =>
  count === 1 ? "grid-cols-1" : `grid-cols-2 [&>li:last-child:nth-child(odd)]:col-span-2 ${count === 2 ? "" : count === 4 ? "@3xl:grid-cols-4" : "@lg:grid-cols-3 @lg:[&>li:last-child:nth-child(odd)]:col-span-1"}`;

export function SubjectCards({ subjects, tileOf, completed, onOpen }: {
  subjects: readonly SubjectPlace[];
  tileOf(id: string): LearnTile;
  completed: Record<number, number>;
  onOpen(id: string): void;
}) {
  return (
    <div className="@container">
      <ul className={`grid gap-3 @lg:gap-4 ${subjectGrid(subjects.length)}`}>
        {subjects.map((subject) => {
          const tile = tileOf(subject.id);
          const look = tile.customPicture ? undefined : SUBJECT_LOOK[subject.id];
          const counts = tally(lessonsOf([...subject.course, ...subject.more]), completed);
          return (
            <li key={subject.id}>
              <button type="button" onClick={() => onOpen(subject.id)}
                className={`flex h-full w-full flex-col items-center justify-between gap-3 rounded-3xl px-3 py-5 text-center text-ink ${TAP} ${look?.bg ?? `border ${themeSystem.subject.tile(tile.tone)}`}`}>
                <span aria-hidden className="flex h-16 items-center justify-center @3xl:h-20">
                  {look
                    ? look.pictures.map((name, i) => <Picture key={name} name={name} className={`-mx-1 object-contain ${i === 1 ? "size-16 @3xl:size-20" : "size-12 @3xl:size-16"}`} />)
                    : tilePicture(tile, "size-16 @3xl:size-20")}
                </span>
                <span>
                  <span className="block text-xl font-bold leading-tight @3xl:text-2xl">{tile.label}</span>
                  <Counts of={counts} className="mt-1 opacity-80" />
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export interface Door { id: string; label: string; note?: ReactNode; picture: ReactNode; onOpen(): void }

/** Ways into other places: Reading, Write and draw, Games. */
export function Doors({ doors }: { doors: readonly Door[] }) {
  return (
    <div className="@container">
      <ul className="grid grid-cols-1 gap-3 @lg:grid-cols-3 @lg:gap-4">
        {doors.map((door) => (
          <li key={door.id}>
            <button type="button" onClick={door.onOpen} className={`flex h-full min-h-20 w-full items-center gap-3 rounded-3xl bg-surface p-3 text-left text-ink shadow-sm ring-1 ring-line ${TAP}`}>
              <span aria-hidden className="grid size-14 shrink-0 place-items-center">{door.picture}</span>
              <span className="min-w-0">
                <span className="block font-bold leading-tight">{door.label}</span>
                {door.note && <span className="mt-0.5 block text-sm text-muted">{door.note}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A course's categories, in order. One is marked as the place to go on from. */
export function CategoryCards({ categories, completed, onOpen }: { categories: readonly Category[]; completed: Record<number, number>; onOpen(id: string): void }) {
  const { t } = useT();
  const current = currentCategory(categories, completed);
  return (
    <div className="@container">
      <ol className="grid grid-cols-1 gap-3 @lg:grid-cols-2 @lg:gap-4 @3xl:grid-cols-3 @5xl:grid-cols-4">
        {categories.map((category) => {
          const counts = tally(category.lessons, completed);
          const finished = counts.done === counts.lessons;
          const here = category.id === current;
          return (
            <li key={category.id}>
              <button type="button" onClick={() => onOpen(category.id)}
                className={`flex h-full w-full items-center gap-4 rounded-3xl bg-surface p-3 text-left text-ink shadow-sm @lg:flex-col @lg:items-stretch @lg:gap-3 @lg:p-4 ${TAP} ${here ? "ring-4 ring-violet-500" : "ring-1 ring-line"}`}>
                <span aria-hidden className="grid size-20 shrink-0 place-items-center rounded-2xl bg-surface-muted @lg:h-28 @lg:w-full">
                  <Picture name={categoryPicture(category)} className="size-16 object-contain @lg:size-24" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-lg font-bold leading-tight">{category.name}</span>
                  <Counts of={counts} className="text-muted" />
                  {(finished || here) && (
                    <span className={`inline-flex items-center gap-1 self-start rounded-full px-2.5 py-0.5 text-xs font-bold ${finished ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200" : "bg-violet-600 text-white"}`}>
                      {finished && <Check aria-hidden className="size-3.5" strokeWidth={3} />}
                      {t(finished ? "learnHub.finished" : counts.done ? "learnHub.keepGoing" : "learnHub.startHere")}
                    </span>
                  )}
                  {counts.done > 0 && !finished && <span className="mt-1 block @lg:mt-auto @lg:pt-1"><UIProgressBar value={counts.done} max={counts.lessons} label={category.name} /></span>}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** One category: a big Play, then every lesson. */
export function CategoryLessons({ category, subject, completed, viewer, onPlay, onExtras }: {
  category: Category;
  subject: string;
  completed: Record<number, number>;
  viewer: Viewer;
  onPlay(lesson: ResolvedLesson): void;
  /** The course's own page: worksheets, download, play together. */
  onExtras(): void;
}) {
  const { t } = useT();
  const concepts = satisfiedConcepts(completed, viewer);
  const done = (lesson: ResolvedLesson) => (completed[lesson.levelNumber] ?? 0) > 0;
  const open = (lesson: ResolvedLesson) => isUnlocked(lesson, completed, viewer, undefined, concepts);
  const next = category.lessons.find((lesson) => !done(lesson) && open(lesson));
  const play = next ?? category.lessons.find(open);
  const counts = tally(category.lessons, completed);
  const parts = [
    { practice: false, lessons: category.lessons.filter((lesson) => !isPracticeLesson(lesson)) },
    { practice: true, lessons: category.lessons.filter(isPracticeLesson) },
  ].filter((part) => part.lessons.length);

  return (
    <div className="@container space-y-5">
      <div className={`flex flex-wrap items-center gap-4 rounded-3xl p-4 text-ink @lg:p-6 ${SUBJECT_LOOK[subject]?.bg ?? "bg-surface-muted"}`}>
        <Picture name={categoryPicture(category)} className="size-20 shrink-0 object-contain @lg:size-28" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold leading-tight @lg:text-3xl">{category.name}</h1>
          <Counts of={counts} className="mt-1 opacity-80" />
        </div>
        {play && (
          <UIButton size="lg" icon={<Play className="fill-current" />} className="w-full @lg:w-auto" onClick={() => onPlay(play)}>
            {t(!next || !counts.done ? "learnHub.play" : "learnHub.keepGoing")}
          </UIButton>
        )}
      </div>

      {parts.map((part) => (
        <section key={String(part.practice)} className="space-y-3">
          {part.practice && <SectionTitle>{t("learnHub.practice")}</SectionTitle>}
          <ol className="grid grid-cols-1 gap-2.5 @2xl:grid-cols-2 @2xl:gap-3">
            {part.lessons.map((lesson, i) => {
              const finished = done(lesson);
              const usable = open(lesson);
              const paid = premiumLocked(lesson);
              return (
                <li key={lesson.ref}>
                  <button type="button" disabled={!usable} onClick={() => onPlay(lesson)}
                    className={`flex h-full min-h-16 w-full items-center gap-3 rounded-2xl bg-surface p-3 text-left text-ink ${usable ? TAP : "opacity-60"} ${lesson === next ? "ring-4 ring-violet-500" : "ring-1 ring-line"}`}>
                    <span aria-hidden className={`grid size-10 shrink-0 place-items-center rounded-full font-bold ${finished ? "bg-emerald-500 text-white" : lesson === next ? "bg-violet-600 text-white" : "bg-surface-muted text-ink"}`}>
                      {finished ? <Check className="size-5" strokeWidth={3} /> : !usable || paid ? <Lock className="size-4" /> : i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold leading-tight">{part.practice ? practiceTitle(lesson.title) : lesson.title}</span>
                      <span className="block text-sm text-muted">{t("learnHub.questionCount", { count: tally([lesson], completed).questions })}</span>
                    </span>
                    {finished && <span className="sr-only">{t("learnHub.finished")}</span>}
                    {lesson === next && <Play aria-hidden className="size-5 shrink-0 fill-current text-violet-600 dark:text-violet-300" />}
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <div className="flex justify-center">
        <UIButton variant="ghost" size="sm" icon={<Download />} onClick={onExtras}>{t("learnHub.extras")}</UIButton>
      </div>
    </div>
  );
}
