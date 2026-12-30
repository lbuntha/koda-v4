import React, { useCallback, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Printer, Repeat } from "lucide-react";
import { gradeName } from "../lib/grades";
import {
  type ResolvedLesson,
  getCourseUnits,
  getSkillLessons,
  isPracticeLesson,
  blockedFrom,
  gradeSpan,
  lessonGrade,
  lessonGrades,
  LEARNING_GRADES,
  lessonFitsGrade,
  type LearningGrade,
  skillGrade,
  isUnlocked,
  unlockedBy,
  practiceTitle,
  resumeLesson,
} from "../curriculum";
import { SkillRegistryAPI } from "../lib/skillRegistryApi";
import { PREMIUM_FEATURE, isPremiumLesson } from "../lib/premiumLessons";
import { canPrint } from "../lib/worksheet";
import { nextCourseLesson } from "../curriculum/ladder";
import { courseTitle } from "../lib/courseTitle";
import { WorksheetDialog } from "./WorksheetDialog";
import { PlacementCheck } from "./learn/PlacementCheck";
import { usePlacement } from "../lib/learning/placement";
import { useBilling } from "../lib/useBilling";
import { useSkillRegistrations } from "../lib/skillRegistrationApi";
import { skillTitle, useInstalledSkills } from "../lib/skillStore";
import { findYourStartOn } from "../skills/kit/standard/switches";
import { getSkill, useLoadedSkills } from "../skills/registry";
import { useAudienceViewer } from "../skills/viewer";
import { playSound } from "../utils/audio";
import { themeSystem } from "../lib/themeSystem";
import { offlineMessage, useOfflineDownload } from "../lib/offlineSkill";
import {
  UIBadge,
  UIButton,
  UIGradeBadge,
  UIGradeIcon,
  UISkillCard,
  UISkillPath,
  UITabs,
  UIUnitPicture,
  UIUnitSection,
  type UISkillPathItem,
  UIArtIcon,
} from "./ui";
import { useT } from "../lib/i18n";
import { skillAbout } from "../lib/unitText";
import { useIsWide } from "../lib/useBreakpoint";

export interface LearnPageProps {
  skillId: string;
  initialGrade?: LearningGrade | null;
  preferredGrade?: LearningGrade | null;
  learnerAge?: number | null;
  /** Star counts for the whole course, keyed by level — not just this skill. */
  completedLevels: Record<number, number>;
  onBack(): void;
  onStartLesson(levelNumber: number): void;
  /** Race friends on one of this skill's lessons. Absent where the skill cannot be raced. */
  onPlayTogether?(): void;
}

/**
 * The course names its units "Unit 1: Subitizing & Dot Matrix". The eyebrow
 * above the title already says which unit this is, so the prefix would be the
 * same words twice on two consecutive lines. The grade is in the badge at the
 * top, so "Kindergarten — Listen Closely" is "Listen Closely" too.
 */
const unitTitle = (title: string): string => title.replace(/^Unit\s*\d+\s*[:.\-\u2013]\s*/i, "").replace(/^(Pre-K|Kindergarten|Grade \d+) — /, "");

/** What every unit of a skill begins with ("Sudoku — Pairs"): on the skill's own page the name is enough once. */
const sharedPrefix = (titles: string[]): string => {
  const prefix = titles[0]?.match(/^.+?( — |: )/)?.[0] ?? "";
  return titles.length > 1 && titles.every((title) => title.startsWith(prefix)) ? prefix : "";
};

/** A unit as this page lays it out: what it teaches, then its own practice. */
interface PathUnit {
  id: string;
  title: string;
  description?: string;
  icons: (string | undefined)[];
  lessons: ResolvedLesson[];
  practice: ResolvedLesson[];
}

/** The group that holds practice belonging to no single unit. */
const PRACTICE = "practice";
const LESSONS_PANEL = "unit-lessons";

export const LearnPage: React.FC<LearnPageProps> = ({
  skillId,
  initialGrade,
  preferredGrade,
  learnerAge = null,
  completedLevels,
  onBack,
  onStartLesson,
  onPlayTogether,
}) => {
  const viewer = useAudienceViewer();
  const { t, tNodes, language } = useT();
  const installed = useInstalledSkills();
  /* Subscribed, not read once: the padlocks below are drawn from the plan, and
     a family that upgrades in another tab has to see them open without
     reloading. Keep the returned snapshot too, so every node in this render
     answers from the same entitlement row. */
  const plan = useBilling();
  const { registeredIds, register } = useSkillRegistrations();
  const [registering, setRegistering] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  /* The unit a learner opened themselves, or null for all closed. Until they
     touch one the page follows them, so finishing a lesson moves the open unit
     along instead of leaving the old one pinned open. */
  const [pickedUnit, setPickedUnit] = useState<string | null | undefined>(undefined);
  const wide = useIsWide();
  const { progress: offline, prepare } = useOfflineDownload();
  const skill = getSkill(skillId);
  const allLessons = useMemo(() => getSkillLessons(skillId, viewer), [skillId, viewer]);
  const grades = useMemo(
    () => initialGrade == null
      ? lessonGrades(allLessons)
      : LEARNING_GRADES.filter((value) => allLessons.some((lesson) => lessonFitsGrade(lesson, value))),
    [allLessons, initialGrade],
  );
  const inGrade = useCallback(
    (lesson: (typeof allLessons)[number], value: number) => (initialGrade == null ? lessonGrade(lesson) === value : lessonFitsGrade(lesson, value)),
    [initialGrade],
  );
  const [browsedGrade, setBrowsedGrade] = useState<number | null>(initialGrade ?? null);
  const grade = browsedGrade ?? skillGrade(allLessons, learnerAge, preferredGrade);
  const lessons = useMemo(
    () => allLessons.filter((lesson) => grade === undefined || inGrade(lesson, grade)),
    [allLessons, grade, inGrade],
  );
  const pickGrade = (value: number) => {
    setBrowsedGrade(value);
    setPickedUnit(undefined);
  };
  // The games behind these lessons — which may belong to another skill — so Print can build a sheet.
  useLoadedSkills(lessons.map((lesson) => (lesson.activity ?? "").split("/")[0]).filter(Boolean));
  /*
   * Units come from the course, not the skill: `course.json` owns sequencing and
   * a unit may mix lessons from several skills, so each one is narrowed to what
   * this skill teaches and any left empty is dropped.
   */
  const units = useMemo(
    () =>
      getCourseUnits(viewer)
        .map((unit) => ({
          ...unit,
          lessons: unit.lessons.filter(
            (lesson) =>
              lesson.skillId === skillId && (grade === undefined || inGrade(lesson, grade)),
          ),
        }))
        .filter((unit) => unit.lessons.length > 0),
    [skillId, viewer, grade, inGrade, language],
  );

  /*
   * Practice sits with the unit it practises, where the course files one after
   * each unit (Pre-K, Kindergarten and Grade 1 do). Where it covers several
   * units at once it stays one group at the end: numbering "Practice — Counting
   * and Frames" as a stage would claim an order that does not exist.
   */
  const { path, practice } = useMemo(() => {
    // Over the whole skill, so a grade with one unit in it loses the prefix too.
    const prefix = sharedPrefix(
      getCourseUnits(viewer).filter((unit) => unit.lessons.some((lesson) => lesson.skillId === skillId && !isPracticeLesson(lesson))).map((unit) => unitTitle(unit.title)),
    );
    const path: PathUnit[] = [];
    const sets: { after: number; lessons: ResolvedLesson[] }[] = [];
    for (const unit of units) {
      const taught = unit.lessons.filter((lesson) => !isPracticeLesson(lesson));
      const rounds = unit.lessons.filter(isPracticeLesson);
      if (taught.length) {
        path.push({
          id: unit.id, title: unitTitle(unit.title).slice(prefix.length),
          // Some are only the lessons' names in a row, which are listed right under it.
          description: unit.description?.includes(" · ") ? undefined : unit.description,
          icons: [unit.icon, ...taught.map((lesson) => lesson.icon)], lessons: taught, practice: [],
        });
      }
      if (rounds.length) sets.push({ after: path.length - 1, lessons: rounds });
    }
    if (sets.length === path.length && sets.every((set, i) => set.after === i)) {
      sets.forEach((set, i) => { path[i].practice = set.lessons; });
    }
    return { path, practice: sets.flatMap((set) => set.lessons) };
  }, [units, viewer, skillId, language]);

  /* "Where do I start?": offered to a child new to this skill, once. Read as a
     hook so Continue moves the moment a start is chosen. */
  const placement = usePlacement(skillId);
  const [placing, setPlacing] = useState(false);

  if (!skill || !lessons.length) {
    return (
      <div className="min-h-[55vh] flex items-center justify-center text-center">
        <div>
          <BookOpen className="w-10 h-10 mx-auto text-indigo-500" />
          <h1 className="mt-3 font-mono font-black text-xl text-ink">Skill unavailable</h1>
          <p className="mt-1 text-sm text-muted">
            This skill is no longer available for the current learner.
          </p>
          <UIButton className="mt-4" variant="secondary" icon={<ArrowLeft />} onClick={onBack}>
            All skills
          </UIButton>
        </div>
      </div>
    );
  }

  const listing = installed.find((entry) => entry.id === skillId);
  const server = SkillRegistryAPI.get(skillId);
  const starsFor = (lesson: { levelNumber: number }) => completedLevels[lesson.levelNumber] ?? 0;
  const done = lessons.filter((lesson) => starsFor(lesson) > 0).length;
  const finished = done === lessons.length;
  const practiceDone = practice.filter((lesson) => starsFor(lesson) > 0).length;
  const premiumIncluded = plan.has(PREMIUM_FEATURE);

  /*
   * Where "Continue" goes — and, on the path below, which stone wears the
   * bubble. Both used to read the app's `activeLevelNumber`, which is the level
   * the Learn tab last opened and starts life at 1. On a page for a skill the
   * learner is eight lessons into, and on every page for a skill that is not
   * the one they last played, that pointed the bubble at lesson 1: "Continue"
   * on something already finished. A learner with several skills on the go got
   * that on all but one of them.
   *
   * Answered from this skill's own progress instead — `resumeLesson` states the
   * rule, and shares it with anything else that has to ask.
   */
  const next = resumeLesson(lessons, completedLevels, viewer);
  /* The grade is finished: the same subject, a grade up. */
  const nextCourse = next ? undefined : nextCourseLesson(skillId, completedLevels, viewer);
  /* The button always has somewhere to go, even when the path has nothing left
     to unlock: a finished skill reopens its last lesson as revision. Its last
     *teaching* lesson — the fallback used to be the last lesson in the list,
     which is practice, so a learner who finished the path was handed practice
     by the one control on the page that is not asking them to choose. */
  const taught = path.flatMap((unit) => unit.lessons);
  /*
   * What the hero card counts: the teaching path, not the whole course entry.
   *
   * `done` and `finished` above stay whole-skill, because they decide the one
   * button — and a learner with practice still open is not finished with the
   * skill. The card is answering a different question ("how long is this, and
   * how far am I?"), and the answer to that is the path the sections below
   * actually lay out. Practice keeps its own counter on its own heading.
   */
  const span = gradeSpan(taught);
  const taughtDone = taught.filter((lesson) => starsFor(lesson) > 0).length;
  /*
   * A finished path offers practice before it offers a replay.
   *
   * Once every lesson is played `next` is undefined, and the one button on this
   * page reopened the lesson the child had just come out of — which is how the
   * end of a skill came to feel like being stuck on its last lesson. Practice
   * they have not touched is a real next thing to do; only when that is gone
   * too does the button become revision, and say so.
   */
  const openPractice = practice.find(
    (lesson) => starsFor(lesson) === 0 && isUnlocked(lesson, completedLevels, viewer),
  );
  const registered = viewer.showAllSkills || registeredIds.has(skillId);
  // Not for a Pre-K skill: at 3 to 5 a child begins at the beginning, not with a quiz.
  const offerPlacement = registered && taughtDone === 0 && placement === null && taught.length >= 4
    && !taught.every((lesson) => lessonFitsGrade(lesson, 0) && !lessonFitsGrade(lesson, 1))
    // "Find your start" is a standard switch, per skill.
    && findYourStartOn(skillId);

  /*
   * Nothing open, and nothing finished either — and what to do about it.
   *
   * This page used to read "no next lesson" as "the path is finished", so a
   * learner looking at forty padlocks and "Ready to begin · 0%" was told every
   * lesson was complete, and the one button on the page opened lesson thirty.
   * `blockedFrom` holds the rule that tells the two states apart, and answers
   * with a lesson that can be played today — for a cross-skill prerequisite,
   * usually one in another skill entirely.
   */
  const blockedBy = registered ? blockedFrom(lessons, completedLevels, viewer) : undefined;

  /* Ahead of the last-lesson fallback, which exists for a *finished* skill
     offering revision. Handing it to a learner who has not started is how
     "Start learning" came to open the hardest lesson in the course. */
  const resume =
    next ?? blockedBy ?? nextCourse ?? openPractice ?? taught[taught.length - 1] ?? lessons[lessons.length - 1];
  const category = skill.manifest.audience.category;
  const start = (levelNumber: number) => {
    if (!registered) return;
    playSound("pop");
    onStartLesson(levelNumber);
  };

  const lockedNow = (lesson: ResolvedLesson) => !registered || !isUnlocked(lesson, completedLevels, viewer);

  /** One unit's lessons, then its practice. */
  const pathFor = (group: ResolvedLesson[], rounds: ResolvedLesson[]) => {
    const all = [...group, ...rounds];
    /* What opens the first closed lesson, when it is not simply the one above
       it: a lesson in another unit or another skill, which the order on screen
       does not say. Under every other closed lesson the order says it already. */
    const firstLocked = registered ? all.findIndex(lockedNow) : -1;
    const opens = firstLocked < 0 ? undefined : unlockedBy(all[firstLocked], completedLevels, viewer);
    const items: UISkillPathItem[] = all.map((lesson, i) => {
      const stars = starsFor(lesson);
      const round = i >= group.length;
      /* Asked after the prerequisite lock, and drawn instead of it. A lesson a
         child has not earned yet is not something to sell them — "keep going"
         is the honest answer, and it is the one a closed lesson gives. */
      const premium = isPremiumLesson(lesson);
      const reason = i === firstLocked && opens && opens.ref !== all[i - 1]?.ref ? t("learn.unlocksAfter", { lesson: opens.title }) : undefined;
      return {
        id: lesson.ref,
        /* Under a unit's lessons "Practice" has to be said; in the group called Practice it has been. */
        title: round && !group.length ? practiceTitle(lesson.title) : lesson.title,
        mark: round ? <Repeat className="size-5" strokeWidth={2.5} aria-hidden="true" /> : undefined,
        stars,
        tier: premium ? "premium" : "free",
        note: reason ?? (round && group.length ? t("learn.practiceNote") : undefined),
        state: lockedNow(lesson)
          ? "locked"
          : premium && !premiumIncluded
            ? "premium"
            : lesson.ref === next?.ref
              ? "current"
              : stars > 0
                ? "completed"
                : "available",
      };
    });
    return (
      <UISkillPath
        items={items}
        onSelect={(ref) => {
          const lesson = all.find((l) => l.ref === ref);
          if (lesson) start(lesson.levelNumber);
        }}
      />
    );
  };

  /* Practice of its own closes the list, as one more thing to open. */
  const loose = path.some((unit) => unit.practice.length) ? [] : practice;
  const entries: PathUnit[] = [
    ...path,
    ...(loose.length ? [{ id: PRACTICE, title: t("learn.practice"), description: t("learn.practiceBlurb"), icons: ["kit-repeat"], lessons: [], practice: loose }] : []),
  ];
  /*
   * Which unit opens by itself: the one holding the lesson Continue goes to,
   * else the first with anything left in it. A finished skill opens none on a
   * phone: the whole path is a record by then.
   */
  const holds = (unit: PathUnit, test: (lesson: ResolvedLesson) => boolean) => unit.lessons.some(test) || unit.practice.some(test);
  const ownUnit =
    entries.find((unit) => holds(unit, (lesson) => lesson.ref === next?.ref)) ??
    entries.find((unit) => holds(unit, (lesson) => starsFor(lesson) === 0));
  const openUnit = entries.find((unit) => unit.id === (pickedUnit === undefined ? ownUnit?.id : pickedUnit));
  /* Beside the list there is always a unit to show. */
  const shown = openUnit ?? ownUnit ?? entries[0];

  const unitRow = (unit: PathUnit) => {
    const counted = unit.lessons.length ? unit.lessons : unit.practice;
    const open = unit.id === (wide ? shown.id : openUnit?.id);
    return (
      <UIUnitSection
        key={unit.id}
        id={unit.id}
        picture={<UIUnitPicture unitId={unit.id} icons={unit.icons} />}
        title={unit.title}
        done={counted.filter((lesson) => starsFor(lesson) > 0).length}
        total={counted.length}
        open={open}
        controls={wide ? LESSONS_PANEL : undefined}
        onToggle={() => setPickedUnit(open && !wide ? null : unit.id)}
      >
        {wide ? undefined : pathFor(unit.lessons, unit.practice)}
      </UIUnitSection>
    );
  };

  /* Enrol, then put the skill's voice on the device. See the note in
     `SkillCatalogPage`: the lesson is already offline, the voice is not, and a
     failed download must not cost the child the skill. */
  const add = async () => {
    setRegistering(true);
    setRegistrationError(null);
    try {
      await register(skillId);
    } catch (error) {
      setRegistrationError(error instanceof Error ? error.message : t("learn.registerFailed"));
      return;
    } finally {
      setRegistering(false);
    }
    await prepare(skillId);
  };

  const printButton = lessons.some(canPrint) && (
    <UIButton variant="secondary" size="sm" icon={<Printer />} onClick={() => setPrinting(true)}>
      {t("learn.printWorksheet")}
    </UIButton>
  );

  return (
    <div className={themeSystem.spacing.section}>
      {/* The shared button, not a hand-rolled text link. It used to be an
          `inline-flex` with no padding at all: about 20px high, which is fine
          under a mouse and not a target a thumb can hit. `ghost` keeps the
          light look it had; the size token brings the padding, the focus ring
          and the touch floor with it. */}
      <div className="flex items-center justify-between gap-3">
        <UIButton variant="ghost" size="sm" icon={<ArrowLeft />} onClick={onBack}>
          {t("learn.allSkills")}
        </UIButton>

        {/* Only where there is something to print. An engine whose question is
            a picture has nothing to put on paper, and a button that opens a
            dialog to say so is worse than no button. */}
        {printButton}
      </div>

      {grade !== undefined && grades.length > 1 && (
        <UITabs
          label={t("learn.chooseGrade")}
          items={grades.map((g) => ({ id: String(g), label: gradeName(t, g), icon: <UIGradeIcon grade={g} className="-my-1 size-7" /> }))}
          value={String(grade)}
          onChange={(id) => pickGrade(Number(id))}
        />
      )}

      {printing && (
        <WorksheetDialog lessons={lessons} initial={next} onClose={() => setPrinting(false)} />
      )}

      {/*
        * The shared skill card at `lg`, not a fifth hand-built header.
        *
        * What is genuinely this page's own — the age band, the author and
        * version line, and which lesson Continue opens — arrives through the
        * card's slots. Everything the four surfaces had in common, and had each
        * rebuilt slightly differently, now comes from one place: the artwork
        * frame, the title scale, the progress bar and the action button.
        */}
      <UISkillCard
        size="lg"
        title={skillTitle(skill.manifest.name, listing)}
        tagline={skillAbout(skillId, "tagline", listing?.tagline ?? skill.manifest.tagline ?? skill.manifest.description)}
        thumbnail={listing?.thumbnail ?? skill.manifest.thumbnail}
        fallbackIconName={skill.manifest.iconName}
        category={category}
        lessonCount={taught.length}
        completedLessons={taughtDone}
        registered={registered}
        registering={registering}
        badges={
          <>
            {span && <><UIGradeBadge grades={span} /><span aria-hidden="true" className="hidden sm:inline">·</span></>}
            <span>{t("skillCard.agesBadge", { from: skill.manifest.audience.ages[0], to: skill.manifest.audience.ages[1] })}</span>
            {server?.status === "draft" && <UIBadge variant="warning">{t("learn.draftPreview")}</UIBadge>}
          </>
        }
        footnote={
          registered ? (
            /* With a next lesson the button names it, and nothing more needs saying. */
            next ? undefined : blockedBy ? (
              /* The wall, and the way through it. Named rather than described:
                 "finish the prerequisites" is not something a seven-year-old
                 can act on, and the lesson that opens this one is. */
              tNodes(blockedBy.skillId !== skillId ? "learn.lockedUntilOther" : "learn.lockedUntil", {
                lesson: <span className="font-bold text-ink">{blockedBy.title}</span>,
              })
            ) : practice.length > practiceDone ? (
              /* The teaching is done and practice is not. Said as an invitation
                 rather than as the next step, because that is what practice is:
                 nothing above points a learner into it, so this is where they
                 find out it is there. */
              t("learn.completePracticeOpen")
            ) : (
              t("learn.completePlayAgain")
            )
          ) : undefined
        }
        actionLabel={
          !registered
            ? t("learn.register")
            : nextCourse
              ? t("round.nextCourse", { course: courseTitle(t, nextCourse.skillId) })
            : finished
              ? t("learn.reviewLesson")
              : /* The button goes where the page says it goes. "Start learning"
                   over a locked path was a promise it could not keep.
                   "First:" rather than "Start", because half these titles are
                   themselves imperative — "Start Count the Row" reads like a
                   typo, and the word that carries the meaning here is the one
                   saying this comes *before* the skill on screen. */
                blockedBy
                ? t("learn.first", { lesson: blockedBy.title })
                : /* Named for what it opens, not for the fiction that the path
                     carries on: "Continue" on a finished course pointed at a
                     lesson the child had already finished. */
                  !next && openPractice
                  ? t("learn.startPractice")
                  : t(done ? "learn.continueLesson" : "learn.startLesson", { lesson: resume.title })
        }
        onOpen={() => start(resume.levelNumber)}
        onRegister={() => void add()}
        actions={
          <>
            {/* Racing friends is a way to play these lessons, not a lesson: beside the main button, never instead of it. */}
            {onPlayTogether && registered && (
              <UIButton variant="secondary" size="lg" className="min-h-14 w-full sm:w-auto" icon={<UIArtIcon id="kit-trophy" className="size-6" />} onClick={onPlayTogether}>
                {t("race.playTogether")}
              </UIButton>
            )}
            {offerPlacement && !blockedBy && (
              <button
                type="button"
                onClick={() => setPlacing(true)}
                className="min-h-11 w-full rounded-lg text-base font-bold text-indigo-700 underline underline-offset-4 focus:outline-none focus-visible:ring-4 focus-visible:ring-indigo-400 dark:text-indigo-300 sm:w-auto"
              >
                {t("placement.notSure")}
              </button>
            )}
          </>
        }
      />

      {registrationError && <p className={themeSystem.flash("error")}>{registrationError}</p>}

      {placing && (
        <PlacementCheck
          skillId={skillId}
          lessons={taught}
          onClose={() => setPlacing(false)}
          onStart={(level) => {
            setPlacing(false);
            start(level);
          }}
        />
      )}

      {offlineMessage(offline) && (
        <p
          aria-live="polite"
          className={themeSystem.flash(offline.state === "incomplete" ? "warning" : "info")}
        >
          {offlineMessage(offline)}
        </p>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="text-2xl font-extrabold text-ink lg:text-3xl">{t("learn.path")}</h2>
          {!premiumIncluded && lessons.some(isPremiumLesson)
            ? <p className="text-base font-semibold text-body">{t("learn.premiumUpgrade")}</p>
            : lessons.some(lockedNow) && <p className="text-base font-semibold text-body">{t("learn.pathBlurb")}</p>}
        </div>
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:gap-5">
          <div className="flex flex-col gap-2.5">{entries.map(unitRow)}</div>
          {wide && (
            <div id={LESSONS_PANEL} className="sticky top-4 space-y-4 rounded-4xl border-2 border-line bg-surface p-5">
              <div className="flex items-center gap-4 px-2">
                <UIUnitPicture unitId={shown.id} icons={shown.icons} className="size-20" />
                <div className="min-w-0">
                  <h3 className="text-2xl font-extrabold leading-tight text-ink">{shown.title}</h3>
                  {shown.description && <p className="mt-1 text-base font-semibold text-body">{shown.description}</p>}
                </div>
              </div>
              {pathFor(shown.lessons, shown.practice)}
            </div>
          )}
        </div>
      </section>

      <section className="border-t-2 border-line pt-5">
        <h2 className="text-lg font-extrabold text-ink">{t("learn.forParents")}</h2>
        <p className="mt-1 max-w-[68ch] text-base leading-relaxed text-body">{skillAbout(skillId, "description", skill.manifest.description)}</p>
      </section>
    </div>
  );
};
