import { earnPlanDone } from "../lib/coinEarner";
import { useLearningGrade } from "../lib/learningGrade";
import React from "react";
import { ArrowRight, BookOpen, Check, ChevronRight, Flame, Sparkles, X, Zap } from "lucide-react";
import {
  browsingLessonGrade,
  getCourseLessons,
  isLearningGrade,
  type LearningGrade,
  isPracticeLesson,
  isUnlocked,
  lessonsInGrade,
  pathPosition,
  practiceTitle,
  resumeLesson,
  satisfiedConcepts,
} from "../curriculum";
import type { SkillCatalogEntry } from "../lib/skillCatalog";
import { buildCatalog } from "../skills/catalog";
import { premiumLocked } from "../lib/premiumLessons";
import { useBilling } from "../lib/useBilling";
import { recommendNow, type TodayPick } from "../lib/learning/recommend";
import { PracticeProgressAPI } from "../lib/practiceProgress";
import { useSkillRegistrations } from "../lib/skillRegistrationApi";
import { usePermissions, useSession } from "../lib/sync";
import { useSkillCatalog } from "../lib/useSkillCatalog";
import { themeSystem } from "../lib/themeSystem";
import { useStreak } from "../lib/streak";
import { BADGE_METRICS, nextBadge, useBadges } from "../lib/badges";
import { currentLevelSize, levelFromXp, xpToNextLevel } from "../lib/level";
import { BadgeIcon } from "./account/BadgeVisuals";
import type { UserProgress } from "../types";
import { playSound } from "../utils/audio";
import { UIButton, UILessonCard, UIRewardProgress, UISkillCard, UISubjectLessonCard, UIArtIcon } from "./ui";
import { WelcomeBack, welcomeBackLine } from "./WelcomeBack";
import { useAbsence } from "../lib/absence";
import { useLocalJournal } from "../lib/learningJournal";
import { useTalentRows } from "./learn/useTalentRows";
import { WhatsNew } from "./WhatsNew";
import { DailyGoalBanner, streakLine } from "./DailyGoalBanner";
import { ChildrenOverview } from "./account/ChildrenOverview";
import { SvgAsset } from "../assets/svg";
import { useT } from "../lib/i18n";
import { readPickFrom, shelfBundles, useTodayContext, useTodayPicks, writePickFrom } from "./learn/useToday";
import { readLang } from "../library/lang";
import { StarterPicks } from "./learn/StarterPicks";
import { TodayPlanCard } from "./learn/TodayPlanCard";
import { ChildProgressCard, childStrengths, gradeLessons } from "./learn/ChildLearning";
import { ChildHomeHero } from "./learn/ChildHomeHero";
import { useSubjects } from "../lib/subjects";
import { LearningJournal } from "./journal/LearningJournal";
import { StudyFeedCard, feedPicture } from "./learn/StudyFeedCard";
import { TodaySkips } from "../lib/todaySkips";
import { TodayPlanStore, healPlan, markStepsDone, planEventsSince, planFor, stepDone, stepKey, type PlanStep } from "../lib/todayPlan";
import { BookStore } from "../library/bookStore";
import { TraceShelf } from "../trace/data/shelf";
import { readReview } from "../lib/learning/review";
import { LearningLog, activeLearnerId, localDayOf } from "../lib/learning/learningLog";
import { InterestPicker } from "./learn/InterestPicker";
import { useStudyGate } from "../lib/sessionTime";
import { ChildSettingsAPI } from "../lib/childSettings";
import { XpToday } from "../lib/xpToday";
import { SidebarIcon } from "./ui";
import type { PickWhy } from "../lib/today";

interface HomeProps {
  childLayout?: boolean;
  mascot?: React.ReactNode;
  userProgress: UserProgress;
  completedLevels: Record<number, number>;
  onOpenSkill(skillId: string): void;
  onStartLesson(levelNumber: number): void;
  onBrowseSkills(grade?: LearningGrade): void;
  /** A parent opening a child's report from "Your children". */
  onOpenChild?(learnerId: string): void;
  /** A parent with no children yet, going to the page that makes one. */
  onAddChild?(): void;
  /** Today's Read pick: open this book in Learn. */
  onOpenBook?(bookId: string): void;
  /** Today's Write pick: open this collection in Learn. */
  onOpenCollection?(collectionId: string): void;
  /** A "New on Koda" Rebus release: open the game. */
  onOpenRebus?(): void;
  /** Today's plan's last step: the daily Word Guess. */
  onOpenWordGuess?(): void;
  /** A strength chip: open Learn on that subject. */
  onOpenSubject?(subjectId: string): void;
}

/** A Read or Write pick's reason, in the Today band's colours and words. */
const TONE_FOR: Record<PickWhy, "review" | "practise" | "advance" | "resume"> = {
  checkUp: "review",
  continue: "resume",
  linked: "advance",
  new: "advance",
  again: "practise",
};

/** Beyond this many subjects the list folds, so Home stays about one screen. */
const SUBJECTS_SHOWN = 2;

/** One line of the progress card: an icon well, a label and its number. */
/**
 * The rail's icon slot: a drawn mark at 48px, standing on nothing.
 *
 * Shared by the stats and the next badge so the two cannot drift apart — they
 * sit one above the other in the same column, and a badge in a bordered tile
 * beside a bare streak flame read as two designs stacked rather than one rail.
 * The `[&>svg]` sizes are for the lucide fallbacks; the drawn artwork takes its
 * own `size`.
 */
const RAIL_ICON =
  "w-12 h-12 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 [&>svg]:w-9 [&>svg]:h-9";

const RailStat: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string;
}> = ({ icon, label, value }) => (
  <div className="flex items-center gap-3">
    <span className={RAIL_ICON}>
      {icon}
    </span>
    <span className="text-sm font-bold text-muted flex-1 min-w-0 truncate">{label}</span>
    <span className="font-mono font-black text-sm text-ink shrink-0">{value}</span>
  </div>
);

/**
 * The third column: everything that is *about* the learner rather than the
 * lesson they are on.
 *
 * It stacks under the path below `lg` rather than being hidden, so a phone
 * still shows the streak — it only stops being a column, not content.
 */
/**
 * The badge the learner is closest to, and how far off it is.
 *
 * The one borrowed idea from every app that keeps a child coming back: what
 * pulls somebody into another round is not the badges they have, it is seeing
 * that the next one is four stars away. Nothing here is new state — it is the
 * family's rules read against figures the rail is already printing.
 */
const NextBadge: React.FC<{
  userProgress: UserProgress;
  starsEarned: number;
  className?: string;
}> = ({ userProgress, starsEarned, className = "" }) => {
  const rules = useBadges();
  const { t } = useT();
  /* Closed per badge, per learner: the card comes back when the next badge
     replaces this one, since that is news. A convenience only — storage that
     throws just means the card shows again. */
  const dismissKey = `koda.nextBadgeDismissed.${useSession()?.learnerId ?? "me"}`;
  const [dismissedId, setDismissedId] = React.useState<string | null>(() => {
    try {
      return localStorage.getItem(dismissKey);
    } catch {
      return null;
    }
  });
  const next = nextBadge(rules, {
    xp: userProgress.xp,
    longestStreak: userProgress.longestStreak,
    starsEarned,
  });

  // Every badge won is a real state, not an empty one — so the rail says so
  // rather than printing a bar at 100% forever.
  if (!next || dismissedId === next.rule.id) return null;

  const dismiss = () => {
    setDismissedId(next.rule.id);
    try {
      localStorage.setItem(dismissKey, next.rule.id);
    } catch {
      /* Closed for this visit only. */
    }
  };

  const toGo = Math.max(0, next.rule.threshold - next.standing);
  const metric = BADGE_METRICS.find((m) => m.id === next.rule.metric);

  return (
    <section
      className={`relative ${themeSystem.card("default")} ${themeSystem.spacing.card} ${className}`}
    >
      <button
        type="button"
        aria-label={t("common.dismiss")}
        onClick={dismiss}
        className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <X className="h-4 w-4" />
      </button>
      <h2 className="pr-8 text-lg font-bold leading-tight text-ink">
        {t("home.nextBadge")}
      </h2>
      <div className="mt-3 flex items-center gap-3">
        {/* No tile, and the mark at the same 50px the streak and the points
            wear directly above it. It was a 20px glyph adrift in a bordered
            44px box: the badge is the reason to look at this card and it was
            the smallest thing on it, while the box itself was packaging no
            other row in the rail has. */}
        <span className={RAIL_ICON}>
          <BadgeIcon icon={next.rule.icon} size={50} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-bold text-sm text-ink truncate">{next.rule.label}</p>
          <p className="text-xs text-muted">
            {metric ? t(`home.toGo.${metric.id}`, { count: toGo }) : toGo}
          </p>
        </div>
      </div>
      <UIRewardProgress
        className="mt-3"
        value={next.standing}
        max={next.rule.threshold}
        label={next.rule.label}
      />
    </section>
  );
};

/**
 * Today's goal as one circle per lesson, ticked as they are done.
 *
 * A child counts circles faster than they read "1 / 4", and an empty circle is
 * an invitation where "0 / 4" is a score. A goal past ten would wrap into a
 * wall of dots, so that falls back to the bar.
 */
const GoalDots: React.FC<{ done: number; goal: number; label: string }> = ({ done, goal, label }) =>
  goal > 10 ? (
    <UIRewardProgress value={done} max={goal} label={label} reward={null} tone="emerald" />
  ) : (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.min(done, goal)}
      aria-valuemin={0}
      aria-valuemax={goal}
      className="flex flex-wrap gap-2"
    >
      {Array.from({ length: goal }, (_, i) => (
        <span
          key={i}
          className={`grid h-9 w-9 place-items-center rounded-full border-2 transition-colors duration-300 ${
            i < done
              ? "border-emerald-500 bg-emerald-500 text-white"
              : "border-dashed border-slate-300 text-slate-300 dark:border-slate-600 dark:text-slate-600"
          }`}
        >
          {i < done ? <Check className="h-5 w-5" strokeWidth={3} /> : <span className="text-xs font-black">{i + 1}</span>}
        </span>
      ))}
    </div>
  );

/** Today's goal: the dots, and how many of them are done. */
const TodayGoal: React.FC<{ userProgress: UserProgress }> = ({ userProgress }) => {
  const streak = useStreak(userProgress);
  const { t } = useT();
  const goal = Math.max(1, userProgress.dailyGoal);
  const done = Math.min(streak.solvedToday, goal);
  const goalMet = streak.solvedToday >= goal;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-bold text-ink">
          {goalMet ? t("home.goalMet") : t("home.todayGoal")}
        </h3>
        <span className="text-xs font-bold text-muted tabular-nums">
          {t("home.goalCount", { done, goal })}
        </span>
      </div>
      <div className="mt-2.5">
        <GoalDots done={done} goal={goal} label={t("home.dailyGoal")} />
      </div>
    </div>
  );
};

/**
 * A learner's phone Home: today's goal, the streak and the next badge as three small tiles,
 * one glance in one row, where a goal card, a talent chart and a badge card used to take a
 * screen. The rail (tablet, computer) keeps the full cards; Activities has the talents.
 */
const HomeStatsStrip: React.FC<{ userProgress: UserProgress; starsEarned: number; className?: string }> = ({ userProgress, starsEarned, className = "" }) => {
  const streak = useStreak(userProgress);
  const rules = useBadges();
  const { t } = useT();
  const goal = Math.max(1, userProgress.dailyGoal);
  const done = Math.min(streak.solvedToday, goal);
  const next = nextBadge(rules, { xp: userProgress.xp, longestStreak: userProgress.longestStreak, starsEarned });
  const tile = `${themeSystem.card("default")} grid min-w-0 place-items-center gap-1 p-3 text-center`;
  const big = "text-base font-black leading-tight text-ink tabular-nums";
  const small = "line-clamp-2 text-[11px] font-semibold leading-tight text-muted";
  return (
    <div className={`grid grid-cols-3 gap-3 ${className}`}>
      <div className={tile}>
        <UIArtIcon id="kit-target" className="h-8 w-8" />
        <span className={big}>{done}/{goal}</span>
        <span className={small}>{done >= goal ? t("home.goalMet") : t("home.todayGoal")}</span>
      </div>
      <div className={tile}>
        <UIArtIcon id="kit-flame" className="h-8 w-8" />
        <span className={big}>{t(streak.cadence === "weekly" ? "streak.weeks" : "streak.days", { count: streak.days })}</span>
        <span className={small}>{t("home.learningStreak")}</span>
      </div>
      <div className={tile}>
        {next ? (
          <>
            <span className="grid h-8 w-8 place-items-center"><BadgeIcon icon={next.rule.icon} size={32} /></span>
            <span className={big}>{Math.min(next.standing, next.rule.threshold)}/{next.rule.threshold}</span>
            <span className={small}>{next.rule.label}</span>
          </>
        ) : (
          <>
            <UIArtIcon id="kit-trophy" className="h-8 w-8" />
            <span className={big}>✓</span>
            <span className={small}>{t("home.nextBadge")}</span>
          </>
        )}
      </div>
    </div>
  );
};

const HomeRail: React.FC<{
  userProgress: UserProgress;
  totalMastered: number;
  totalLessons: number;
  starsEarned: number;
  summary?: React.ReactNode;
  /** Drawn first in the rail: the "learning with others" card on a wide screen. */
  top?: React.ReactNode;
}> = ({ userProgress, totalMastered, totalLessons, starsEarned, summary, top }) => {
  // Read through the streak rule, not off the record: `dailySolved` belongs to
  // the day it was counted for, so an app opened the next morning shows today's
  // empty goal and a streak that has lapsed, without anything having run
  // overnight to reset them.
  const streak = useStreak(userProgress);
  const { t } = useT();
  /*
   * A learner who has not finished anything yet.
   *
   * Their rail used to be six zeros — 0 days, 0 XP, 0 / 100, 0 / 284, 0 / 4,
   * 0 / 50 — which reads as a report card before the first lesson. One welcome
   * says what the first lesson will start instead, and the figures arrive the
   * moment there is something in them.
   */
  const fresh =
    userProgress.xp === 0 && streak.days === 0 && streak.solvedToday === 0 && totalMastered === 0;

  const goalBlock = <TodayGoal userProgress={userProgress} />;

  return (
    /*
     * The rail is the wide-screen shape only.
     *
     * It used to stack under the lesson path on a phone, which put three
     * full-height cards of statistics between a child and what they opened the
     * app for. Progress and the daily goal are a reference rather than something
     * to act on, and the Profile page already carries every figure in them —
     * streak, XP, level, stars, lessons mastered, and the daily goal with the
     * stepper that sets it — so a phone sends a child there instead of printing
     * it all twice. The badge is the exception and `Home` renders its own copy
     * above the lesson band.
     *
     * Hidden as a whole rather than card by card: an empty `aside` is still a
     * grid child, and it would leave the grid's gap behind on every phone.
     *
     * `pb-24` keeps the last card clear of the floating Ask Koda button, which
     * sits over the bottom-right corner of exactly this column.
     */
    <aside className={`hidden flex-col gap-5 lg:sticky lg:pb-24 ${summary ? "md:flex lg:top-20" : "lg:flex lg:top-6"}`}>
      {summary}
      {top}
      {/* A learner's goal is a line of the progress card (`summary`). */}
      {summary ? null : fresh ? (
        <section
          className={`${themeSystem.card("default")} ${themeSystem.spacing.card} bg-gradient-to-br from-violet-50 to-sky-50 dark:from-violet-950/40 dark:to-sky-950/30`}
        >
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm dark:bg-slate-900 dark:text-violet-300">
            <Sparkles className="h-6 w-6" />
          </span>
          <h2 className="mt-3 text-lg font-black leading-tight text-ink">{t("home.startTitle")}</h2>
          <p className="mt-1 text-sm text-muted">{t("home.startBody")}</p>
          <div className="mt-4 border-t border-line pt-4">{goalBlock}</div>
        </section>
      ) : (
        <section className={`${themeSystem.card("default")} ${themeSystem.spacing.card}`}>
          <h2 className="font-mono font-black text-xs uppercase tracking-widest text-muted">
            {t("home.yourProgress")}
          </h2>
          <div className="mt-3 space-y-3">
            {/* Hidden outright when a parent has switched streaks off — a flame
                frozen at zero is a broken feature, not a disabled one. */}
            {streak.config.enabled && (
              <RailStat
                icon={
                  <SvgAsset
                    id="streak"
                    size={50}
                    title={t("home.learningStreak")}
                    fallback={<Flame className="fill-current text-rose-500" />}
                  />
                }
                label={t("home.learningStreak")}
                /* The unit follows the cadence the view was produced with — a run
                   of three weeks printed as "3 days" is the whole reason the view
                   carries it. */
                value={t(streak.cadence === "weekly" ? "streak.weeks" : "streak.days", { count: streak.days })}
              />
            )}
            <RailStat
              icon={
                <SvgAsset
                  id="points"
                  size={50}
                  title={t("home.totalPoints")}
                  fallback={<Zap className="fill-current text-violet-500" />}
                />
              }
              label={t("home.totalPoints")}
              value={t("progress.xp", { xp: userProgress.xp })}
            />
            {/*
              * What the XP is for: every hundred is another level, so the bar
              * refills and the number climbs for as long as a learner keeps
              * playing. The rule itself rides on the title rather than as a
              * paragraph — a child learns it from the first level-up, and a
              * grown-up who wonders can hover.
              */}
            <div className="pl-[3.75rem] -mt-1" title={t("home.xpRule")}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-bold text-muted">
                  {t("home.xpLevel", { level: levelFromXp(userProgress.xp) })}
                </span>
                <span className="font-mono text-[0.6875rem] tabular-nums text-muted">
                  {t("home.xpToLevel", { xp: xpToNextLevel(userProgress.xp), level: levelFromXp(userProgress.xp) + 1 })}
                </span>
              </div>
              <UIRewardProgress
                className="mt-1.5"
                value={currentLevelSize(userProgress.xp) - xpToNextLevel(userProgress.xp)}
                max={currentLevelSize(userProgress.xp)}
                label={t("home.xpLevel", { level: levelFromXp(userProgress.xp) })}
              />
            </div>
            <RailStat
              icon={<UIArtIcon id="kit-star" className="h-6 w-6" />}
              label={t("home.lessonsMastered")}
              value={`${totalMastered} / ${totalLessons}`}
            />
          </div>
          {/* The daily goal joins this card rather than standing in its own:
              it is one more line of the same story, and one card fewer keeps
              the rail inside a laptop's height. */}
          <div className="mt-4 border-t border-line pt-4">{goalBlock}</div>
        </section>
      )}

      <NextBadge userProgress={userProgress} starsEarned={starsEarned} />
    </aside>
  );
};

export const Home: React.FC<HomeProps> = ({
  childLayout = false,
  mascot,
  userProgress,
  completedLevels,
  onOpenSkill,
  onStartLesson,
  onBrowseSkills,
  onOpenChild,
  onAddChild,
  onOpenBook,
  onOpenCollection,
  onOpenRebus,
  onOpenWordGuess,
  onOpenSubject,
}) => {
  const subjectCatalog = useSubjects();
  const { left } = useStudyGate();
  const settings = ChildSettingsAPI.current();
  const preferredSkills = new Set(
    Object.keys(subjectCatalog.assignments).filter((id) => settings.priorities?.includes(subjectCatalog.assignments[id])),
  );
  const session = useSession();
  const { can } = usePermissions();
  // Keep the entrance timing when opening the coach temporarily hides the mascot.
  const [kodaWalksIn] = React.useState(() => childLayout && Boolean(mascot));
  const bannerMascotRef = React.useRef<HTMLDivElement>(null);
  const planPositionRef = React.useRef<HTMLDivElement>(null);
  /* A learner's Home: the welcome-back alert, and Talent & Insights from this device's own rounds (no request). */
  const absence = useAbsence(userProgress);
  const talentJournal = useLocalJournal(childLayout ? session?.learnerId ?? null : null);
  const talent = useTalentRows(talentJournal.days);
  /*
   * Whether this screen is being read by somebody who manages learners rather
   * than being one. The same test `ChildrenOverview` makes, so the two halves of
   * this column cannot disagree about who is looking at it.
   */
  const isParent = Boolean(session && !session.learnerId && can("learner:create"));
  /** For the first-day greeting; a learner without a name is greeted without one. */
  const learnerName = session?.learnerName ?? session?.displayName ?? null;
  const { skills, viewer } = useSkillCatalog(completedLevels);
  const learnerAge = session?.learnerBirthYear == null ? null : viewer.age;
  const preferredGrade = useLearningGrade(session?.learnerId);
  const { registrations } = useSkillRegistrations();
  /* Subscribed so Today re-reads the plan: a family that upgrades should see
     the lessons it just bought appear here without reloading. The value is
     unused — `premiumLocked` asks `Billing` itself. */
  useBilling();
  /* Today's plan ticks itself off from the learning log, and drops its review
     steps when a parent flips the switch, so both are listened to. */
  const [, refreshPlan] = React.useReducer((n: number) => n + 1, 0);
  const planStreak = useStreak(userProgress);
  /* A book or set swapped out of the plan: the plan heals that step with the next pick. */
  React.useSyncExternalStore(TodaySkips.subscribe, TodaySkips.version, TodaySkips.version);
  React.useEffect(() => {
    const offLog = LearningLog.subscribe(refreshPlan);
    const offSettings = ChildSettingsAPI.subscribe(refreshPlan);
    const offXp = XpToday.subscribe(refreshPlan);
    /* The plan and its ticks from the learner's other devices, as they are pulled. */
    const offPlan = TodayPlanStore.subscribe(refreshPlan);
    return () => {
      offLog();
      offSettings();
      offXp();
      offPlan();
    };
  }, []);
  const [showAllSubjects, setShowAllSubjects] = React.useState(false);
  const [journalOpen, setJournalOpen] = React.useState(false);
  const { t } = useT();
  const todayPicks = useTodayPicks();
  const todayContext = useTodayContext();
  /** What a "goes with" pick shares, said plainly: the letter or number itself, or the topic's name. */
  const linkName = (link?: string): string =>
    !link ? "" : link.startsWith("letter:") || link.startsWith("number:") ? link.slice(link.lastIndexOf(":") + 1) : t(`topics.name.${link}`);

  const byId = new Map(skills.map((skill) => [skill.id, skill]));
  const registered = registrations
    .map((registration) => byId.get(registration.skillId))
    .filter((skill): skill is SkillCatalogEntry => Boolean(skill));

  const totalLessons = skills.reduce((total, skill) => total + skill.lessons.length, 0);
  const totalMastered = Object.values(completedLevels).filter((stars) => stars > 0).length;

  const lessons = getCourseLessons(viewer);
  const byRef = new Map(lessons.map((lesson) => [`${lesson.skillId}/${lesson.id}`, lesson]));
  const registeredIds = new Set(registered.map((skill) => skill.id));

  const completedRefs = new Set(
    lessons
      .filter((lesson) => (completedLevels[lesson.levelNumber] ?? 0) > 0)
      .map((lesson) => `${lesson.skillId}/${lesson.id}`),
  );

  /*
   * Today and the padlocks have to agree, so both are asked the same question.
   * `satisfiedConcepts` is the completion bar the learning path draws with, and
   * handing it to the recommender stops Today offering two lessons while the
   * map shows four open — or the reverse, which is worse.
   */
  const satisfied = satisfiedConcepts(completedLevels, viewer);
  const catalog = buildCatalog(viewer);
  const today: TodayPick[] = recommendNow(
    {
      ...catalog,
      lessons: catalog.lessons.filter(
        (l) =>
          registeredIds.has(l.skillId) &&
          /* A lesson the plan does not cover is not a suggestion. The path
             still draws it, with its own padlock and a way to ask about it —
             but "what should I do now?" has to be answerable by doing it. */
          !premiumLocked({ skillId: l.skillId, levelNumber: l.levelNumber ?? 0 }),
      ),
    },
    {
      /* The band holds three. An unfinished run takes one of those places
         rather than adding a fourth, so Today stays a short list of choices
         instead of growing every time a round is interrupted. */
      preferredSkills,
      limit: 3,
      completed: completedRefs,
      learnerAge,
      isSatisfied: (conceptKey) => satisfied.has(conceptKey),
    },
  );

  /*
   * A practice run the child walked away from part-way.
   *
   * Not routed through the recommender: the ladder decides what a child should
   * do next from what they have mastered, and this is not that question. It is
   * work the child started and the app is holding for them, which outranks any
   * suggestion — so it is offered first, and it is the only practice that
   * appears on this band at all.
   *
   * Read on every render rather than memoised: it changes while the child is
   * inside a lesson, and this page is what they come back to.
   */
  const byLevel = new Map(lessons.map((lesson) => [lesson.levelNumber, lesson]));
  const interrupted = PracticeProgressAPI.all()
    .map((saved) => ({ saved, lesson: byLevel.get(saved.levelNumber) }))
    .find(
      (entry): entry is { saved: (typeof entry)["saved"]; lesson: NonNullable<(typeof entry)["lesson"]> } =>
        /* The learner may have removed the skill or its lesson may be unavailable. */
        entry.lesson !== undefined && registeredIds.has(entry.lesson.skillId),
    );

  const readyCountFor = (skillId: string): number =>
    lessons.filter(
      (lesson) =>
        lesson.skillId === skillId &&
        (completedLevels[lesson.levelNumber] ?? 0) === 0 &&
        isUnlocked(lesson, completedLevels, viewer),
    ).length;

  /*
   * When this learner last finished a lesson in each subject, newest wins.
   * "Continue" means the subject they were just doing, not the one an author
   * edited last.
   */
  const lastPlayed = new Map<string, string>();
  const homeLearner = activeLearnerId();
  for (const e of LearningLog.all()) {
    if (e.learnerId !== homeLearner || e.type !== "lesson_completed" || !e.skillId) continue;
    const at = e.ts ?? e.localDay;
    if (at > (lastPlayed.get(e.skillId) ?? "")) lastPlayed.set(e.skillId, at);
  }

  /* Started first, most recently played first; then something to do. A subject
     with nothing open still appears — it is the learner's, not a suggestion. */
  const subjects = registered
    .map((skill) => ({
      skill,
      ready: readyCountFor(skill.id),
      /* The lesson a started subject is on, by the rule the subject page's own
         Continue button uses — so the two screens cannot name different
         lessons. A finished subject, or one whose remaining lessons are all
         locked, has none and stays a row. */
      current:
        skill.completedLessons > 0
          ? resumeLesson(
              lessonsInGrade(
                lessons.filter((lesson) => lesson.skillId === skill.id),
                learnerAge,
                preferredGrade,
              ),
              completedLevels,
              viewer,
            )
          : undefined,
    }))
    .sort(
      (a, b) =>
        Number(Boolean(b.current)) - Number(Boolean(a.current)) ||
        (lastPlayed.get(b.skill.id) ?? "").localeCompare(lastPlayed.get(a.skill.id) ?? "") ||
        b.ready - a.ready ||
        (b.skill.modified ?? 0) - (a.skill.modified ?? 0),
    );
  /*
   * Two subjects, not six. Today's plan already says what to do; this is only
   * "carry on where you were". Everything else is one tap away under Show all
   * and on the Learn page, so the phone screen holds one main action.
   */
  const visibleSubjects = showAllSubjects ? subjects : subjects.slice(0, SUBJECTS_SHOWN);
  const inProgress = visibleSubjects.filter((entry) => entry.current);
  const otherSubjects = visibleSubjects.filter((entry) => !entry.current);

  if (!skills.length) {
    return (
      <div className="w-full flex-1 min-h-[50vh] flex items-center justify-center text-center">
        <div className="max-w-sm">
          <BookOpen className="w-10 h-10 mx-auto text-indigo-500" />
          <p className="mt-3 font-mono font-black text-ink">{t("home.noSkills")}</p>
          <p className="mt-1 text-sm text-muted">{t("home.noSkillsNote")}</p>
        </div>
      </div>
    );
  }

  const start = (ref: string) => {
    const lesson = byRef.get(ref);
    if (!lesson) return;
    playSound("pop");
    onStartLesson(lesson.levelNumber);
  };

  const open = (skillId: string) => {
    playSound("pop");
    onOpenSkill(skillId);
  };

  /* A subject the learner is in the middle of, drawn as the lesson they are on. */
  const lessonCard = ({ skill, current }: (typeof subjects)[number]) =>
    current ? (
      <UISubjectLessonCard
        key={skill.id}
        subject={skill.name}
        thumbnail={skill.thumbnail}
        fallbackIconName={skill.iconName}
        category={skill.category}
        lessonTitle={current.title}
        lessonNumber={pathPosition(current, viewer).number}
        completedLessons={skill.completedLessons}
        lessonCount={skill.lessonCount}
        onOpenSubject={() => open(skill.id)}
        onPlay={() => {
          /* A lesson the plan does not cover opens its subject,
             where the padlock explains itself, rather than
             starting and being refused. */
          if (premiumLocked({ skillId: current.skillId, levelNumber: current.levelNumber })) {
            open(skill.id);
            return;
          }
          playSound("pop");
          onStartLesson(current.levelNumber);
        }}
      />
    ) : null;
  /* "Keep going" on a learner's Home: two subjects at most — the plan is the main action. */
  const keepGoing = subjects.filter((entry) => entry.current).slice(0, 4);

  /*
   * The same concept, offered twice.
   *
   * A half-finished practice round and the lesson that teaches the concept it
   * practises are two different lessons with, after the word "Practice" comes
   * off, the same name — so the band read "Number Bonds … Number Bonds" with
   * two different reasons attached. The unfinished round wins: it is work the
   * child started, and the suggestion was going to be about the same thing.
   */
  const suggestions = interrupted
    ? today.filter((pick) => pick.lesson.conceptKey !== interrupted.lesson.conceptKey)
    : today;

  /* Wide enough to fill the top row where three cards would otherwise leave an
     orphan, and back to one column where all three fit in a row. */
  const leadSpan = "sm:col-span-2 xl:row-span-2";

  /*
   * What leads the band.
   *
   * The child's own unfinished round if there is one — that is not a suggestion
   * and outranks every suggestion. Otherwise the recommender's own first pick:
   * `recommendNow` returns repair, then finish-what-is-started, then something
   * new, so first is already an answer to "what now?" rather than an arbitrary
   * card. Only the lead carries the progress bar, because it is the only one
   * with progress to report.
   */
  const leadPick = interrupted ? undefined : suggestions[0];
  const leadLesson = leadPick ? byRef.get(leadPick.lesson.ref) : undefined;

  const lead = interrupted ? (
    <UILessonCard
      key={`resume-${interrupted.saved.levelNumber}`}
      className={leadSpan}
      title={practiceTitle(interrupted.lesson.title)}
      subject={byId.get(interrupted.lesson.skillId)?.name ?? interrupted.lesson.skillId}
      progress={{ answered: interrupted.saved.answered, total: interrupted.saved.total }}
      iconName={interrupted.lesson.iconName}
      iconTone={interrupted.lesson.iconTone}
      tone="resume"
      featured
      actionLabel={t("home.carryOn")}
      onClick={() => {
        playSound("pop");
        onStartLesson(interrupted.lesson.levelNumber);
      }}
    />
  ) : leadPick ? (
    <UILessonCard
      key={leadPick.lesson.ref}
      className={leadSpan}
      title={leadPick.lesson.title}
      subject={byId.get(leadPick.lesson.skillId)?.name ?? leadPick.lesson.skillId}
      message={t(`today.${leadPick.kind}`)}
      iconName={leadLesson?.iconName}
      iconTone={leadLesson?.iconTone}
      tone={leadPick.kind}
      featured
      onClick={() => start(leadPick.lesson.ref)}
    />
  ) : null;

  /*
   * Read and Write beside Think: one pick each, from the rule the Read and
   * Write pages' banners use (`src/lib/today.ts`), so the three never disagree.
   * They took the places of the two extra lessons this band used to offer —
   * one thing from each kind of learning is a better day than three lessons.
   * Not for a parent: the picks are about the learner holding the device.
   */
  const categoryCards = isParent
    ? []
    : [
        todayPicks.read && (
          <UILessonCard
            key={`read-${todayPicks.read.book.id}`}
            variant="row"
            icon={<SidebarIcon name="art:menu-library" size={40} className="h-10 w-10 shrink-0" />}
            title={todayPicks.read.book.title}
            subject={t("learnHub.books")}
            message={t(`today.read.${todayPicks.read.why}`, { link: linkName(todayPicks.read.link) })}
            tone={TONE_FOR[todayPicks.read.why]}
            onClick={() => {
              playSound("pop");
              onOpenBook?.(todayPicks.read!.book.id);
            }}
          />
        ),
        todayPicks.write && (
          <UILessonCard
            key={`write-${todayPicks.write.collection.id}`}
            variant="row"
            icon={<SidebarIcon name="art:menu-trace" size={40} className="h-10 w-10 shrink-0" />}
            title={todayPicks.write.collection.title}
            subject={t("learnHub.trace")}
            message={t(`today.write.${todayPicks.write.why}`, { link: linkName(todayPicks.write.link) })}
            tone={TONE_FOR[todayPicks.write.why]}
            onClick={() => {
              playSound("pop");
              onOpenCollection?.(todayPicks.write!.collection.id);
            }}
          />
        ),
        todayPicks.color && (
          <UILessonCard
            key={`color-${todayPicks.color.collection.id}`}
            variant="row"
            icon={<SidebarIcon name="art:menu-trace" size={40} className="h-10 w-10 shrink-0" />}
            title={todayPicks.color.collection.title}
            subject={t("todayPlan.kind.color")}
            message={t(`today.color.${todayPicks.color.why}`, { link: linkName(todayPicks.color.link) })}
            tone={TONE_FOR[todayPicks.color.why]}
            onClick={() => {
              playSound("pop");
              onOpenCollection?.(todayPicks.color!.collection.id);
            }}
          />
        ),
      ].filter(Boolean);

  /*
   * Today's plan: one review due, up to two mistakes, one new lesson, then a
   * book, some tracing and a colouring page (`lib/todayPlan.ts`). The learner's, not a parent's.
   */
  const planLearner = activeLearnerId();
  /** Whole days since this learner last finished something; null if never. */
  const daysSinceLastLesson = (learner: string): number | null => {
    const today = localDayOf(new Date());
    let last: string | null = null;
    for (const e of LearningLog.all()) {
      if (e.learnerId === learner && e.type === "lesson_completed" && e.entry !== "preview" && e.localDay < today) {
        if (!last || e.localDay > last) last = e.localDay;
      }
    }
    if (!last) return null;
    return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${last}T00:00:00Z`)) / 86_400_000);
  };
  const startable = (ref: string): boolean => {
    const lesson = byRef.get(ref);
    return Boolean(
      lesson && registeredIds.has(lesson.skillId) && !premiumLocked({ skillId: lesson.skillId, levelNumber: lesson.levelNumber }),
    );
  };
  /* Until both shelves are read from storage they hold only the starter books
     and no collections; a plan kept then would freeze those picks for the day. */
  const shelvesReady = BookStore.ready() && TraceShelf.ready();
  const frozenPlan = isParent
    ? null
    : planFor(planLearner, {
        day: localDayOf(new Date()),
        now: new Date(),
        reviewOn: settings.reviewEnabled,
        availableMinutes: left,
        goals: settings.goals,
        store: readReview(planLearner),
        canStart: startable,
        newRef: interrupted
          ? `${interrupted.lesson.skillId}/${interrupted.lesson.id}`
          : leadPick?.lesson.ref ?? null,
        newIsResume: Boolean(interrupted),
        daysAway: daysSinceLastLesson(planLearner),
        read: todayPicks.read ? { bookId: todayPicks.read.book.id, title: todayPicks.read.book.title } : null,
        write: todayPicks.write
          ? { collectionId: todayPicks.write.collection.id, title: todayPicks.write.collection.title }
          : null,
        color: todayPicks.color
          ? { collectionId: todayPicks.color.collection.id, title: todayPicks.color.collection.title }
          : null,
        puzzle: Boolean(onOpenWordGuess),
      }, { keep: shelvesReady });
  const plan =
    frozenPlan && shelvesReady
      ? healPlan(frozenPlan, {
          // Swapped out counts as gone: the step is filled with the next pick (which leaves it out too).
          hasBook: (id) => BookStore.shelf().some((b) => b.id === id) && !TodaySkips.has(planLearner, id),
          hasCollection: (id) => shelfBundles().some((c) => c.id === id) && !TodaySkips.has(planLearner, id),
          read: todayPicks.read ? { bookId: todayPicks.read.book.id, title: todayPicks.read.book.title } : null,
          write: todayPicks.write ? { collectionId: todayPicks.write.collection.id, title: todayPicks.write.collection.title } : null,
          color: todayPicks.color ? { collectionId: todayPicks.color.collection.id, title: todayPicks.color.collection.title } : null,
        })
      : frozenPlan;
  const planEvents = plan ? LearningLog.all({ since: planEventsSince(plan) }) : [];
  /** Done on this device, from its own log: what this device tells the others. */
  const doneHere = plan ? plan.steps.map((step) => stepDone(step, plan, planEvents, planLearner)) : [];
  const planDone = plan ? plan.steps.map((step, i) => doneHere[i] || Boolean(plan.done?.[stepKey(step)])) : [];
  const doneHereKeys = plan ? plan.steps.filter((_, i) => doneHere[i]).map(stepKey).join("|") : "";
  const planDay = plan?.day ?? "";
  React.useEffect(() => {
    if (!doneHereKeys || !planDay) return;
    markStepsDone(planLearner, planDay, doneHereKeys.split("|"));
  }, [doneHereKeys, planDay, planLearner]);
  const wholePlanDone = planDone.length > 0 && planDone.every(Boolean);
  React.useEffect(() => {
    // Once a day: the earner keeps the key, so a repaint or another device pays nothing more.
    if (wholePlanDone && planDay === localDayOf(new Date())) earnPlanDone(planLearner);
  }, [wholePlanDone, planDay, planLearner]);
  const startStep = (step: PlanStep) => {
    if (step.ref) return start(step.ref);
    playSound("pop");
    if (step.kind === "puzzle") onOpenWordGuess?.();
    else if (step.bookId) onOpenBook?.(step.bookId);
    else if (step.collectionId) onOpenCollection?.(step.collectionId);
  };
  /*
   * What students of the same age finished this week. Only for a learner
   * session: a parent's Home is about their children, not a feed. One element,
   * placed twice by CSS — under Today on a phone, top of the rail on a computer.
   */
  const feedLearner = session?.learnerId ?? null;
  const studyFeed = (className: string) =>
    feedLearner ? (
      <StudyFeedCard
        learnerId={feedLearner}
        className={className}
        picture={feedPicture(byId)}
        skillName={(skillId) => byId.get(skillId)?.name ?? null}
        lessonTitle={(skillId, lessonId) =>
          byRef.get(`${skillId}/${lessonId}`)?.title ?? null
        }
        onTry={(item) => {
          if (item.kind === "book") {
            playSound("pop");
            onOpenBook?.(item.lessonId);
          } else if (byRef.has(`${item.skillId}/${item.lessonId}`)) start(`${item.skillId}/${item.lessonId}`);
          else open(item.skillId);
        }}
      />
    ) : null;
  const planLabel = (ref: string) => {
    const lesson = byRef.get(ref);
    if (!lesson) return null;
    const skill = byId.get(lesson.skillId);
    return {
      title: lesson.title,
      subject: skill?.name ?? lesson.skillId,
      thumbnail: skill?.thumbnail,
      fallbackIconName: lesson.iconName ?? skill?.iconName,
      category: skill?.category,
    };
  };
  /* With the plan done: the recommender's next lesson that is not already in it, as an extra. */
  const planRefs = new Set(plan?.steps.map((step) => step.ref).filter(Boolean));
  const extra = plan && planDone.every(Boolean) ? suggestions.find((pick) => !planRefs.has(pick.lesson.ref) && startable(pick.lesson.ref)) : undefined;
  const extraLabel = extra ? planLabel(extra.lesson.ref) : null;
  const planCard =
    plan && plan.steps.length > 0 ? (
      <TodayPlanCard
        remainingMinutes={left}
        plan={plan}
        done={planDone}
        onStart={startStep}
        streak={{ count: planStreak.days, cadence: planStreak.cadence }}
        xpToday={XpToday.get(planLearner)}
        welcomeShown={childLayout && absence.state === "away"}
        lessonLabel={planLabel}
        canSwap={(step) => {
          /* Only when something else is there: swapping the last book would drop reading for a week. */
          const id = step.bookId ?? step.collectionId;
          if (!id) return false;
          const ctx = { ...todayContext, skipped: (other: string) => other === id || TodaySkips.has(planLearner, other) };
          if (step.kind === "read") return readPickFrom(BookStore.shelf(), readLang(), ctx) !== null;
          return writePickFrom(shelfBundles(), ctx, step.kind === "write" ? "trace" : "color") !== null;
        }}
        onSwap={(step) => {
          const id = step.bookId ?? step.collectionId;
          if (!id) return;
          playSound("pop");
          TodaySkips.skip(planLearner, id);
        }}
        more={extra && extraLabel ? { label: extraLabel, onStart: () => start(extra.lesson.ref) } : null}
      />
    ) : null;

  const hasPlanCard = Boolean(planCard);
  React.useLayoutEffect(() => {
    const mascotPosition = bannerMascotRef.current;
    const planPosition = planPositionRef.current;
    if (!kodaWalksIn || !mascotPosition || !planPosition) return;

    const measure = () => {
      const banner = mascotPosition.getBoundingClientRect();
      const card = planPosition.getBoundingClientRect();
      mascotPosition.style.setProperty("--koda-plan-x", `${card.right - banner.right - 12}px`);
      mascotPosition.style.setProperty("--koda-plan-y", `${card.top - banner.bottom + 8}px`);
    };
    measure();
    mascotPosition.dataset.planVisit = "";
    window.addEventListener("resize", measure);
    return () => {
      window.removeEventListener("resize", measure);
      delete mascotPosition.dataset.planVisit;
    };
  }, [hasPlanCard, journalOpen, kodaWalksIn]);

  /*
   * "My learning" opens in place of Home, for a learner session only: it is the
   * child's own record. A parent reaches the same page from the child's report.
   */
  if (journalOpen && feedLearner) {
    return (
      <div className="w-full animate-fadeIn pb-6">
        <LearningJournal learnerId={feedLearner} onBack={() => setJournalOpen(false)} />
      </div>
    );
  }
  const journalCard = feedLearner ? (
    <button
      type="button"
      onClick={() => {
        playSound("pop");
        setJournalOpen(true);
      }}
      /* A phone's way in: laptop and tablet have Activities in the menu. */
      className={`${themeSystem.card("default", "p-4")} mt-4 flex w-full items-center gap-3 text-left transition hover:border-indigo-300 ${childLayout ? "sm:hidden" : ""}`}
    >
      <UIArtIcon id="kit-report" className="h-11 w-11" />
      <span className="min-w-0 flex-1">
        <span className="block font-black text-ink">{t("journal.card.title")}</span>
        <span className="block text-sm text-muted">{t("journal.card.body")}</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
    </button>
  ) : null;

  let childHeader: React.ReactNode;
  let childProgress: React.ReactNode;
  if (childLayout) {
    const teaching = lessons.filter((lesson) => !isPracticeLesson(lesson));
    /* This grade's lessons, never the whole catalog (which read "1 / 309"). */
    const { grade, lessons: graded } = gradeLessons(teaching, learnerAge, preferredGrade);
    const done = graded.filter((lesson) => (completedLevels[lesson.levelNumber] ?? 0) > 0);
    const strengths = childStrengths(
      teaching.filter((lesson) => (completedLevels[lesson.levelNumber] ?? 0) > 0),
      subjectCatalog,
    );
    const nextGrade = grade === undefined ? undefined : grade + 1;
    const canTryNext = isLearningGrade(nextGrade) && graded.length > 0 && done.length === graded.length
      && teaching.some((lesson) => browsingLessonGrade(lesson) === nextGrade);
    childProgress = (
      <ChildProgressCard
        completed={done.length}
        total={graded.length}
        grade={grade}
        strengths={strengths}
        onOpenSubject={onOpenSubject}
        talent={talent}
        goal={
          <>
            <TodayGoal userProgress={userProgress} />
            {canTryNext && (
              <UIButton variant="secondary" onClick={() => onBrowseSkills(nextGrade)}>
                {t("catalog.tryGrade", { grade: nextGrade })}
              </UIButton>
            )}
          </>
        }
      />
    );
    const goalToday = Math.max(1, userProgress.dailyGoal);
    const greetingLine =
      welcomeBackLine(absence, t) ??
      (planStreak.solvedToday >= goalToday
        ? `${t("goalBanner.title", { done: planStreak.solvedToday, goal: goalToday })}. ${streakLine(planStreak.days, planStreak.cadence)}`
        : t("childLearning.greetingNote"));
    /* Said for the time of day the child opens the app. */
    const hour = new Date().getHours();
    const partOfDay = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
    childHeader = (
      <header className="md:col-span-2">
        {/* The greeting on the banner itself, and one line that changes with the day: back after
            a break, a streak waiting, today's goal met — or the everyday welcome. */}
        <ChildHomeHero
          level={levelFromXp(userProgress.xp)}
          mascot={mascot}
          mascotRef={bannerMascotRef}
          greeting={{
            title: (
              <>
                {learnerName ? t(`childLearning.${partOfDay}`, { name: learnerName }) : t("childLearning.hello")} <UIArtIcon id="kit-wave" className="size-7 sm:size-9" />
              </>
            ),
            line: greetingLine,
          }}
        />
      </header>
    );
  }

  return (
    /* Column 1 is the app shell's sidebar; this is columns 2 and 3. Neither
       band grows with the lesson count — Today is capped, and the subject list
       grows with the number of skills, which is a small number. */
    <div className={`w-full animate-fadeIn pb-6 grid items-start grid-cols-[minmax(0,1fr)] ${childLayout ? "gap-5 md:grid-cols-[minmax(0,1fr)_minmax(14rem,0.55fr)]" : "gap-6 lg:grid-cols-[minmax(0,1fr)_300px]"} ${kodaWalksIn ? "child-home-koda-entrance" : ""}`}>
      {childHeader}
      {/*
       * `min-w-0`, and a `minmax(0,1fr)` column at every width — not only at
       * `lg`.
       *
       * A grid item's `min-width` is `auto`, which means a column sized `auto`
       * is floored at its *content's* minimum. One long word, one wide
       * thumbnail row, one card that cannot shrink any further, and the column
       * grows past the page — and because every card in it is `w-full`, they
       * all grow with it. That is what a phone shows as "the whole page has
       * slid sideways": the toolbar and the tab bar are laid out against the
       * viewport and stay put, while everything between them hangs off the
       * right edge.
       *
       * `minmax(0, 1fr)` removes the floor, so the column is the page's width
       * and the content inside it does the shrinking — which is what `truncate`
       * and `min-w-0` further down are all waiting to do.
       */}
      <div className={`min-w-0 ${themeSystem.spacing.section}`}>
        {/*
          * A learner's Home, most important first: one alert (back after a
          * break, or today's goal met), today's plan, then — on a phone, where
          * there is no rail — progress and the next badge, then the subjects
          * they are in the middle of. A new child has no plan yet, so their
          * starter picks take its place further down.
          */}
        {childLayout && (
          <>
            {planCard && (
              <div ref={planPositionRef}>
                <div className="child-home-plan-entrance">{planCard}</div>
              </div>
            )}
            {session?.learnerId && <InterestPicker key={session.learnerId} learner={session.learnerId} />}
            {/* What was just published, right under today's work: covers in a swipe row. */}
            <WhatsNew
              layout="row"
              who={session?.learnerId ?? session?.userId ?? null}
              age={viewer.age}
              allAges={viewer.showAllSkills}
              skills={byId}
              onOpenSkill={onOpenSkill}
              onOpenBook={onOpenBook}
              onOpenRebus={onOpenRebus}
            />
          </>
        )}
        {/* A parent's first question, above their own path. Draws nothing for
            a child, or for a family with no children. */}
        <ChildrenOverview onOpenChild={onOpenChild} onAddChild={onAddChild} />
        {registered.length ? (
          <>
            {/* Above Today, because it is about the gap before today rather
                than about any lesson in it — and because the cards directly
                under it are the answer to whatever it says. */}
            {/* The two can never both speak: one is about a gap, the other
                only exists on a day with practice in it. */}
            {!childLayout && <DailyGoalBanner userProgress={userProgress} />}
            {!childLayout && <WelcomeBack userProgress={userProgress} />}
            {(!childLayout || !planCard) && <section>
              {<h2 className={childLayout ? "text-xl font-semibold text-ink" : "font-mono font-black uppercase tracking-widest text-xs text-indigo-600"}>
                {t("home.today")}
              </h2>}

              {!childLayout && planCard && <div className="mt-3">{planCard}</div>}
              {/* A learner's feed lives on Friends now. */}
              {!childLayout && studyFeed("mt-4 lg:hidden")}

              {/*
                * With a plan, the plan is the one main action: its steps
                * already hold the lesson, the book and the writing, so the
                * cards below would only repeat them with more buttons.
                * Without one, the lead card and today's book and writing
                * stand in for it.
                */}
              {planCard ? null : today.length || interrupted || categoryCards.length ? (
                /*
                 * One first thing, then the alternatives.
                 *
                 * The band has a first item — the child's own unfinished round,
                 * or, failing that, whatever `recommendNow` ranked first, which
                 * is already an order (repair, then finish, then something new).
                 * Drawing all three identically hid that, and on a phone it cost
                 * the whole screen: three full-width purple buttons, the same
                 * loudness three times, with the subject list pushed off the
                 * bottom. The lead card keeps the full treatment; the rest go
                 * `compact`, which is a row below 640px and the same card above
                 * it.
                 *
                 * `sm:col-span-2 xl:col-span-1` is the middle width's fix: three
                 * cards into two columns leaves a 2+1 orphan with a hole beside
                 * it, so the lead fills the top row instead. At three columns
                 * they are back to an even row and nothing spans anything.
                 */
                <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {lead}
                  {categoryCards}
                </div>
              ) : (
                <p
                  className={`mt-3 ${themeSystem.card("default")} ${themeSystem.spacing.card} text-sm text-muted`}
                >
                  {t("home.allFinished")}
                </p>
              )}
            </section>}

            {childLayout && keepGoing.length > 0 && (
              <section className="min-w-0">
                <h2 className="flex items-center gap-2 text-lg font-bold leading-tight text-ink">
                  <UIArtIcon id="kit-repeat" className="h-6 w-6" />
                  {t("home.keepGoing")}
                </h2>
                {/* A swipe row on a phone (the next card peeks in), a grid with room for it. */}
                <div className="-mx-4 mt-3 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-[repeat(2,minmax(0,1fr))] sm:gap-4 sm:overflow-visible sm:px-0">
                  {keepGoing.map((entry) => (
                    <div key={entry.skill.id} className="w-[17rem] shrink-0 snap-start sm:w-auto">
                      {lessonCard(entry)}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* A phone has no rail: goal, streak and the next badge as one row of tiles. */}
            {childLayout && (
              <HomeStatsStrip
                className="md:hidden"
                userProgress={userProgress}
                starsEarned={Object.values(completedLevels).reduce((total, stars) => total + stars, 0)}
              />
            )}

            {/* Popular with their age and what friends finished: after their own work, never above it. */}
            {childLayout && studyFeed("")}

            {journalCard}

            {/*
              * The badge, on a phone only — under Today, not above it.
              *
              * The rail's copy is hidden below `lg`, so a phone draws its own
              * here. It used to lead the page, which pushed the Play button a
              * full card down: a child opening the app should reach their
              * lesson in one tap without scrolling, and the badge still sits
              * right where they look next.
              */}
            {!childLayout && (
              <div className="lg:hidden">
                <NextBadge
                  userProgress={userProgress}
                  starsEarned={Object.values(completedLevels).reduce((t, stars) => t + stars, 0)}
                />
              </div>
            )}

            {/* What's new, under today's work rather than above it (a learner's is higher, as covers). */}
            {!childLayout && <WhatsNew
              who={session?.learnerId ?? session?.userId ?? null}
              age={viewer.age}
              allAges={viewer.showAllSkills}
              skills={byId}
              onOpenSkill={onOpenSkill}
              onOpenBook={onOpenBook}
              onOpenRebus={onOpenRebus}
            />}

            {!childLayout && <section>
              <h2 className="font-mono font-black uppercase tracking-widest text-xs text-muted">
                {t("home.yourSubjects")}
              </h2>

              {/* Started subjects are drawn as the lesson they are on; the rest
                  keep the subject row, since there is no lesson to name yet. */}
              {inProgress.length > 0 && (
                <div className="mt-3 space-y-4">
                  {inProgress.map(lessonCard)}
                </div>
              )}

              {otherSubjects.length > 0 && (
                <>
                  {inProgress.length > 0 && (
                    <h3 className="mt-6 font-mono font-black uppercase tracking-widest text-xs text-muted">
                      {t("home.moreSubjects")}
                    </h3>
                  )}
                  {/* Posters, as the Library shows a book: two across a phone, three on a computer. */}
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
                    {otherSubjects.map(({ skill }) => (
                      <UISkillCard
                        key={skill.id}
                        size="md"
                        title={skill.name}
                        tagline={skill.tagline}
                        thumbnail={skill.thumbnail}
                        fallbackIconName={skill.iconName}
                        category={skill.category}
                        subjectName={skill.subjectName}
                        completedLessons={skill.completedLessons}
                        lessonCount={skill.lessonCount}
                        onOpen={() => open(skill.id)}
                      />
                    ))}
                  </div>
                </>
              )}

              {subjects.length > SUBJECTS_SHOWN && (
                <UIButton
                  className="mt-3"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowAllSubjects((shown) => !shown)}
                >
                  {showAllSubjects ? t("home.showFewer") : t("home.showAll", { count: subjects.length })}
                </UIButton>
              )}
            </section>}
          </>
        ) : isParent ? null : (
          /*
           * Nothing added yet — said to the person who would add it.
           *
           * A parent is deliberately not shown this. Their registration scope is
           * their own user id, which nothing ever fills, so this card was
           * permanent for them: an invitation to build a learning list they were
           * never going to build, above a button into the skill catalog, on the
           * one screen where the answer is "add a child". `ChildrenOverview`
           * above says that instead, and says it whether or not this branch runs.
           */
          /*
           * The first day: nothing added yet.
           *
           * Not an empty page and not a catalogue — a greeting, three skills
           * picked for this learner's age that each start a lesson in one tap,
           * and today's book and writing, which need nothing added at all. The
           * whole shelf is one quiet button away for anybody who wants it.
           */
          <>
            {!childLayout && <section
              className={`${themeSystem.card("default")} p-5 sm:p-6 bg-gradient-to-br from-violet-50 to-sky-50 dark:from-violet-950/40 dark:to-sky-950/30`}
            >
              <div className="flex items-start gap-4">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white text-violet-600 shadow-sm dark:bg-slate-900 dark:text-violet-300 sm:h-14 sm:w-14">
                  <Sparkles className="h-6 w-6 sm:h-7 sm:w-7" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h1 className="text-xl font-black leading-tight text-ink sm:text-2xl">
                    {learnerName ? t("starter.welcome", { name: learnerName }) : t("starter.welcomeNoName")}
                  </h1>
                  <p className="mt-1 text-sm text-muted sm:text-base">{t("starter.welcomeBody")}</p>
                </div>
              </div>
            </section>}

            <StarterPicks
              skills={skills}
              viewer={viewer}
              learnerAge={learnerAge}
              completedLevels={completedLevels}
              onStartLesson={onStartLesson}
            />

            {categoryCards.length > 0 && (
              <section>
                <h2 className="text-lg font-bold leading-tight text-ink">{t("starter.orReadWrite")}</h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:gap-4">{categoryCards}</div>
              </section>
            )}

            <div className="flex justify-center">
              <UIButton variant="secondary" iconRight={<ArrowRight />} onClick={() => onBrowseSkills()}>
                {t("starter.seeAll")}
              </UIButton>
            </div>
          </>
        )}
      </div>

      <HomeRail
        userProgress={userProgress}
        starsEarned={Object.values(completedLevels).reduce((total, stars) => total + stars, 0)}
        totalMastered={totalMastered}
        totalLessons={totalLessons}
        summary={childProgress}
        top={childLayout ? null : studyFeed("")}
      />
    </div>
  );
};
