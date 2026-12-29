import React, { useCallback, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, CheckCircle2, ChevronRight, Circle, CircleDot, Compass, Printer, Repeat } from "lucide-react";
import { gradeName } from "../lib/grades";
import { outcomeSummary } from "../lib/learnOutcomes";
import {
  type CourseUnit,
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
  UIUnitSection,
  skillArtFor,
  type UISkillPathItem,
  UIArtIcon,
} from "./ui";
import { useT } from "../lib/i18n";
import type { SvgAssetId } from "../assets/svg";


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

/**
 * A lesson's icon on the path. An id from the Art library ("kit-timer",
 * "sudoku-scan-box") is drawn as that art; anything else — the emoji older
 * lessons carry — is shown as it is.
 */
const ART_ID = /^[a-z0-9]+(-[a-z0-9]+)+$/;
const lessonIcon = (icon?: string): React.ReactNode =>
  icon && ART_ID.test(icon) ? <UIArtIcon id={icon as SvgAssetId} className="h-6 w-6" /> : icon;

/** The icon-and-two-lines heading that opens each section of the path. */
const SectionIntro: React.FC<{
  icon: React.ReactNode;
  /** Background and text utilities for the icon tile. */
  tint: string;
  title: string;
  blurb: string;
}> = ({ icon, tint, title, blurb }) => (
  <div className="flex items-start gap-3">
    <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${tint}`}>
      {icon}
    </div>
    <div>
      <h2 className="text-xl font-black text-ink">{title}</h2>
      <p className="mt-0.5 text-sm text-muted">{blurb}</p>
    </div>
  </div>
);

/** One labelled group in the "What you'll learn" panel. */
const OutcomeGroup: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <div>
    <h3 className="font-mono text-[10px] font-black uppercase tracking-widest text-muted">
      {label}
    </h3>
    <div className="mt-2">{children}</div>
  </div>
);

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
  const { t, tNodes } = useT();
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
  /* Only the units a learner has opened or closed themselves. Everything else
     follows the page's default, so finishing a lesson moves the open unit along
     with the learner instead of leaving the old one pinned open. */
  const [unitToggles, setUnitToggles] = useState<Record<string, boolean>>({});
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
    setUnitToggles({});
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
    [skillId, viewer, grade, inGrade],
  );

  /*
   * Teaching and practice are two different offers, so they are two sections.
   *
   * A practice lesson is not the next step after the one above it — it is the
   * whole engine again with the hints, the voice and the explanations removed,
   * for a child who already has the technique. Left in the one column it read
   * as four more units at the end of the path, which invites a learner to grind
   * through them in order, and buries the thing a returning child is actually
   * looking for at the bottom of eighteen units of scrolling.
   *
   * Split per lesson rather than per unit: today every practice unit is wholly
   * practice, and a unit that later mixes the two still lands on the right side
   * instead of being classified by its majority.
   *
   * The practice half is flattened. The course files it under four units purely
   * because the course is one flat list and units are the only container it
   * has — but "Unit 18: Practice — Counting and Frames" is not a stage anybody
   * works through, and numbering them implies an order that does not exist.
   * They are one set covering every technique, so they are shown as one.
   */
  const { teaching, practice } = useMemo(() => {
    const teaching: CourseUnit[] = [];
    const practice: ResolvedLesson[] = [];
    for (const unit of units) {
      const taught = unit.lessons.filter((lesson) => !isPracticeLesson(lesson));
      if (taught.length) teaching.push({ ...unit, lessons: taught });
      practice.push(...unit.lessons.filter(isPracticeLesson));
    }
    return { teaching, practice };
  }, [units]);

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
  const premiumLessons = lessons.filter(isPremiumLesson);
  const freeLessons = lessons.length - premiumLessons.length;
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
  /* The button always has somewhere to go, even when the path has nothing left
     to unlock: a finished skill reopens its last lesson as revision. Its last
     *teaching* lesson — the fallback used to be the last lesson in the list,
     which is practice, so a learner who finished the path was handed practice
     by the one control on the page that is not asking them to choose. */
  const taught = teaching.flatMap((unit) => unit.lessons);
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
    next ?? blockedBy ?? openPractice ?? taught[taught.length - 1] ?? lessons[lessons.length - 1];
  const category = skill.manifest.audience.category;
  const art = skillArtFor(category);
  /* A learner who has not added the skill has no "now" of their own, so the
     panel previews the path from its first lesson. */
  const outcomes = outcomeSummary(
    taught,
    (lesson) => starsFor(lesson) > 0,
    registered ? next : taught[0],
  );

  const start = (levelNumber: number) => {
    if (!registered) return;
    playSound("pop");
    onStartLesson(levelNumber);
  };

  /*
   * One unit as a headed path. Shared by both sections so the stones, the
   * locking and the star badges cannot drift apart between them — the only
   * difference is the wording above them.
   */
  const pathFor = (group: ResolvedLesson[], opts: { practice?: boolean } = {}) => {
    /*
     * The one stone that owes an explanation: the first locked lesson of this
     * path. Every stone behind it is locked by the one in front, which the
     * order already says — repeating "unlocks after…" under all thirty is a
     * wall of text over a wall.
     */
    const firstLocked = registered
      ? group.find((lesson) => !isUnlocked(lesson, completedLevels, viewer))
      : undefined;

    const items: UISkillPathItem[] = group.map((lesson) => {
      const stars = starsFor(lesson);
      const locked = !registered || !isUnlocked(lesson, completedLevels, viewer);
      /* Asked after the prerequisite lock, and drawn instead of it. A lesson a
         child has not earned yet is not something to sell them — "keep going"
         is the honest answer, and it is the one the grey padlock gives. */
      const premium = isPremiumLesson(lesson);
      const subscriptionLocked = !locked && premium && !premiumIncluded;
      /* Walked to something the learner can open today — for this path's first
         stone that is often a lesson in another skill, which is exactly the
         fact a padlock here was hiding. */
      const opens =
        lesson.ref === firstLocked?.ref
          ? unlockedBy(lesson, completedLevels, viewer)
          : undefined;

      return {
        id: lesson.ref,
        title: opts.practice ? practiceTitle(lesson.title) : lesson.title,
        icon: lessonIcon(lesson.icon),
        stars,
        tier: premium ? "premium" : "free",
        note: opens ? t("learn.unlocksAfter", { lesson: opens.title }) : undefined,
        state: locked
          ? "locked"
          : subscriptionLocked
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
        startLabel={done ? t("skillCard.continue") : t("learn.start")}
        onSelect={(ref) => {
          const lesson = group.find((l) => l.ref === ref);
          if (lesson) start(lesson.levelNumber);
        }}
      />
    );
  };

  /*
   * Which unit opens by itself: the one holding the lesson Continue goes to,
   * else the first with anything left in it. A finished skill opens none — the
   * whole path is a record by then, and the button above still has somewhere
   * to go.
   */
  const defaultOpenUnit =
    teaching.find((unit) => unit.lessons.some((lesson) => lesson.ref === next?.ref))?.id ??
    teaching.find((unit) => unit.lessons.some((lesson) => starsFor(lesson) === 0))?.id;
  const isOpen = (id: string, byDefault: boolean) => unitToggles[id] ?? byDefault;
  const toggleUnit = (id: string, open: boolean) =>
    setUnitToggles((toggles) => ({ ...toggles, [id]: !open }));
  const practiceOpen = isOpen("practice", !next && Boolean(openPractice));

  const unitPath = (unit: CourseUnit, index: number) => {
    const unitDone = unit.lessons.filter((lesson) => starsFor(lesson) > 0).length;
    const open = isOpen(unit.id, unit.id === defaultOpenUnit);
    /*
     * Numbered within this skill, not the course.
     *
     * `unitNumber` is the unit's place in the whole course, which files every
     * skill one after another — so Addition opened on "Unit 5" and Fractions
     * on "Unit 91", numbers that only mean something to whoever wrote
     * `course.json`. A learner on this page is counting this skill's units.
     */
    const number = index + 1;

    return (
      <UIUnitSection
        key={unit.id}
        id={unit.id}
        marker={number}
        eyebrow={t("learn.unit", { number })}
        title={unitTitle(unit.title)}
        /* Counted over this skill's lessons only — a unit may also hold lessons
           from skills the learner has not registered, and those are not this
           page's to report on. */
        done={unitDone}
        total={unit.lessons.length}
        locked={unit.lessons.every(
          (lesson) => !registered || !isUnlocked(lesson, completedLevels, viewer),
        )}
        open={open}
        onToggle={() => toggleUnit(unit.id, open)}
      >
        {pathFor(unit.lessons)}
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
        tagline={listing?.tagline ?? skill.manifest.tagline ?? skill.manifest.description}
        thumbnail={listing?.thumbnail ?? skill.manifest.thumbnail}
        fallbackIconName={skill.manifest.iconName}
        category={category}
        lessonCount={taught.length}
        completedLessons={taughtDone}
        registered={registered}
        registering={registering}
        badges={
          <>
            <UIBadge variant="primary">{art.label}</UIBadge>
            {span && <UIBadge variant="neutral"><UIGradeBadge grades={span} /></UIBadge>}
            <UIBadge variant="neutral">
              {t("skillCard.agesBadge", { from: skill.manifest.audience.ages[0], to: skill.manifest.audience.ages[1] })}
            </UIBadge>
            {server?.status === "draft" && <UIBadge variant="warning">{t("learn.draftPreview")}</UIBadge>}
          </>
        }
        meta={t("learn.meta", { author: skill.manifest.author, version: skill.manifest.version, count: taught.length })}
        footnote={
          registered ? (
            next ? (
              tNodes("learn.upNext", { lesson: <span className="font-bold text-ink">{next.title}</span> })
            ) : blockedBy ? (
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
                  : done
                    ? t("skillCard.continue")
                    : t("learn.startLearning")
        }
        onOpen={() => start(resume.levelNumber)}
        onRegister={() => void add()}
      />

      {registrationError && <p className={themeSystem.flash("error")}>{registrationError}</p>}

      {offerPlacement && !blockedBy && (
        <button
          type="button"
          onClick={() => setPlacing(true)}
          className={themeSystem.card("interactive", "flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left")}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 dark:bg-violet-950/50">
            <Compass aria-hidden="true" className="h-6 w-6 text-violet-700 dark:text-violet-300" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-base font-black text-ink">{t("placement.cardTitle")}</span>
            <span className="text-sm text-muted">{t("placement.cardText")}</span>
          </span>
          <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-muted" />
        </button>
      )}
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

      {/* Racing friends is a way to play these lessons, not a lesson: one
          row under the card, never in the way of Continue. */}
      {onPlayTogether && registered && (
        <button
          type="button"
          onClick={onPlayTogether}
          className={themeSystem.card("interactive", "flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left")}
        >
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 dark:bg-indigo-950/50">
            <UIArtIcon id="kit-trophy" className="h-6 w-6" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-base font-black text-ink">{t("race.playTogether")}</span>
            <span className="text-sm text-muted">{t("race.playTogetherText")}</span>
          </span>
          <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-muted" />
        </button>
      )}

      {offlineMessage(offline) && (
        <p
          aria-live="polite"
          className={themeSystem.flash(offline.state === "incomplete" ? "warning" : "info")}
        >
          {offlineMessage(offline)}
        </p>
      )}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_280px] gap-5 items-start">
        <section className={`${themeSystem.card("default")} p-5 sm:p-6`}>
          <SectionIntro
            icon={<UIArtIcon id="kit-flag" className="h-6 w-6" />}
            tint="bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600"
            title={t("learn.path")}
            blurb={t("learn.pathBlurb")}
          />

          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-slate-50/80 p-3 dark:bg-slate-950/40">
            <UIBadge variant="success">{t("learn.free", { count: freeLessons })}</UIBadge>
            {premiumLessons.length > 0 && (
              <UIBadge variant="primary">{t("learn.premium", { count: premiumLessons.length })}</UIBadge>
            )}
            <span className="text-xs text-muted sm:ml-auto">
              <span className="font-bold text-ink">{t("learn.plan", { plan: plan.planName })}</span>
              {" · "}
              {premiumLessons.length > 0
                ? premiumIncluded
                  ? t("learn.premiumIncluded")
                  : t("learn.premiumUpgrade")
                : t("learn.allAvailable")}
            </span>
          </div>

          <div className="mt-4 space-y-3">{teaching.map(unitPath)}</div>

          {practice.length > 0 && (
            /* Its own heading behind a rule, inside the same card: practice is a
               second way into this skill, not a second skill. The rule is what
               stops the path reading as if it simply carries on. */
            <div className="mt-8 pt-6 border-t border-line">
              <SectionIntro
                icon={<UIArtIcon id="kit-repeat" className="h-6 w-6" />}
                tint="bg-violet-50 dark:bg-violet-950/50 text-violet-600"
                title={t("learn.practice")}
                blurb={t("learn.practiceBlurb")}
              />

              <UIUnitSection
                className="mt-4"
                id="practice"
                marker={<Repeat />}
                eyebrow={t("learn.practice")}
                title={t("learn.allTechniques")}
                done={practiceDone}
                total={practice.length}
                open={practiceOpen}
                onToggle={() => toggleUnit("practice", practiceOpen)}
              >
                {pathFor(practice, { practice: true })}
              </UIUnitSection>
            </div>
          )}
        </section>

        <aside className={`${themeSystem.card("default")} p-5`}>
          <h2 className="font-mono font-black text-sm text-ink">{t("learn.whatYoullLearn")}</h2>
          <p className="mt-2 text-sm text-muted leading-relaxed">{skill.manifest.description}</p>

          {outcomes.allLearned ? (
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {t("learn.allLearned", { count: outcomes.total })}
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              {outcomes.now && (
                <OutcomeGroup label={outcomes.starting ? t("learn.startWith") : t("learn.learningNow")}>
                  <p className="flex items-start gap-2 rounded-xl bg-indigo-50 px-3 py-2.5 text-sm font-bold leading-snug text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-200">
                    <CircleDot className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400" />
                    {outcomes.now.concept}
                  </p>
                </OutcomeGroup>
              )}

              {outcomes.learned.length > 0 && (
                <OutcomeGroup label={t("learn.learnedOf", { done: outcomes.learnedCount, total: outcomes.total })}>
                  <ul className="space-y-2">
                    {outcomes.learned.map((lesson) => (
                      <li key={lesson.ref} className="flex items-start gap-2 text-xs text-muted">
                        <CheckCircle2 className="mt-px h-4 w-4 shrink-0 text-emerald-500" />
                        <span>{lesson.concept}</span>
                      </li>
                    ))}
                  </ul>
                </OutcomeGroup>
              )}

              {outcomes.comingUp.length > 0 && (
                <OutcomeGroup label={t("learn.comingUp")}>
                  <ul className="space-y-2">
                    {outcomes.comingUp.map((lesson) => (
                      <li key={lesson.ref} className="flex items-start gap-2 text-xs text-muted">
                        <Circle className="mt-px h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600" />
                        <span>{lesson.concept}</span>
                      </li>
                    ))}
                  </ul>
                </OutcomeGroup>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
