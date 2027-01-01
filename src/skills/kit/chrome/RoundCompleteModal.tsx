import React, { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, BookOpen, ChevronRight, RotateCcw, Star, Target } from "lucide-react";
import { KodaVoiceAvatar } from "../../../components/KodaVoiceAvatar";
import { useKodaAvatar } from "../../../lib/useKodaAvatar";
import { useSystem } from "../../../lib/sync";
import { SvgAsset } from "../../../assets/svg";
import { UIRewardIcon } from "../../../components/ui/UIRewardIcon";
import { UIRewardProgress } from "../../../components/ui/UIRewardProgress";
import { formatNumber, useT } from "../../../lib/i18n";
import { useStreakOn } from "../../../lib/streak";
import { playSound } from "../../../utils/audio";
import type { TeachingBand } from "../teaching";
import type { RoundChallenge } from "../../types";
import { roundPraise } from "../round/roundPraise";
import "./roundComplete.css";

/** Only the solo lesson host supplies a room reward. Races and previews stay independent. */
export const RoundRewardSlot = React.createContext<React.ReactNode>(null);

/** Only the solo lesson host says what to play next as a picture card. Without it the plain "Next lesson" button stands. */
export interface RoundNext {
  /** Draws the card, or `fallback` when it has nothing to offer. */
  card(props: { onNext(): void; fallback: React.ReactNode }): React.ReactNode;
  /** Where leaving goes, when that is not the lesson list: "Back to Koda City". */
  exitLabel?: string;
}
export const RoundNextSlot = React.createContext<RoundNext | null>(null);

function ResultsCompanion({ celebrating }: { celebrating: boolean }) {
  const avatar = useKodaAvatar();
  const { allows } = useSystem();
  if (!allows("ui.kodaMascot")) return null;
  return (
    <span className="round-results-mascot aspect-square">
      <KodaVoiceAvatar avatar={avatar} state={celebrating ? "celebrating" : "waving"} size="100%" />
    </span>
  );
}

/** What the top of the results card shows, for a skill that draws it itself. */
export interface RoundResultsView {
  stars: 1 | 2 | 3;
  /** A big win: three stars or the end of the path. */
  celebrating: boolean;
  /** The short praise, e.g. "Well done!". */
  banner: string;
  /** The standard picture and stars. */
  flat: React.ReactNode;
}

interface PracticeRoundCompleteModalProps {
  scene?: (view: RoundResultsView) => React.ReactNode;
  levelNumber: number;
  levelTitle: string;
  totalLessons?: number;
  stars: number;
  coinsEarned?: number;
  nextLevelNumber?: number;
  nextIsPractice?: boolean;
  /** The next step in words, when it is in another course: "Next: English Builders · Grade 1". */
  nextLessonLabel?: string;
  pathComplete?: boolean;
  practiceRound?: boolean;
  onNextLevel: () => void;
  onPracticeAgain: () => void;
  onBackToLessons?: () => void;
  onGoHome?: () => void;
  teachingBand?: TeachingBand;
  challenge?: RoundChallenge;
  recommendation?: { kind: string; kidMessage: string };
  standing?: {
    streakDays: number;
    cadence?: "daily" | "weekly";
    dailySolved: number;
    dailyGoal: number;
  };
  /** Every question right on the first try, without support. */
  perfect?: boolean;
  /** This lesson's concept, as a kind meter. Absent when there is nothing to show. */
  mastery?: RoundMastery;
}

const ACTION =
  "flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-balance text-base font-bold leading-snug transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600";
const PRIMARY = `${ACTION} bg-gradient-to-b from-[#824bc7] to-[#6932b0] text-white shadow-sm hover:from-[#743dbb] hover:to-[#58279b]`;
const SECONDARY = `${ACTION} text-violet-800 hover:bg-violet-100 dark:text-violet-200 dark:hover:bg-violet-900`;
const QUIET =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 text-sm font-semibold text-body hover:text-violet-700 focus-visible:outline-2 focus-visible:outline-violet-600 dark:hover:text-violet-300";

function ResultStat({ icon, value, label, tone }: {
  icon: React.ReactNode;
  value: string;
  label: string;
  tone: string;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col border-l border-violet-200/80 px-1 first:border-l-0 dark:border-violet-800/70 sm:px-2">
      <dt className="order-last text-xs leading-snug text-body sm:text-sm">{label}</dt>
      <dd className={`order-first mb-0.5 flex items-center justify-center gap-0.5 text-lg font-bold leading-none tabular-nums sm:gap-1 sm:text-xl ${tone}`}>
        {icon}
        {value}
      </dd>
    </div>
  );
}

/** Where the child is with this lesson's concept: Learning → Getting good → Mastered. */
export interface RoundMastery {
  /** The concept in words, e.g. "Seeing amounts at a glance". */
  label?: string;
  from: number;
  value: number;
  stage: "learning" | "growing" | "mastered";
}

function RoundMasteryMeter({ mastery }: { mastery: RoundMastery }) {
  const { t } = useT();
  const [displayed, setDisplayed] = useState(mastery.from);
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (reduce) {
      setDisplayed(mastery.value);
      return;
    }
    const timer = window.setTimeout(() => setDisplayed(mastery.value), 450);
    return () => window.clearTimeout(timer);
  }, [mastery.value]);
  return (
    <div className="space-y-0.5 px-1" data-mastery={mastery.stage}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-left text-sm font-semibold">
        <span className="min-w-0 truncate text-ink">{mastery.label ?? t("round.mastery.title")}</span>
        <span className={mastery.stage === "mastered" ? "text-emerald-700 dark:text-emerald-300" : "text-violet-800 dark:text-violet-300"}>
          {t(`round.mastery.${mastery.stage}`)}
        </span>
      </div>
      <UIRewardProgress
        value={displayed}
        max={100}
        label={t("round.mastery.label", { stage: t(`round.mastery.${mastery.stage}`) })}
        tone={mastery.stage === "mastered" ? "emerald" : "violet"}
        reward={null}
        hideCount
      />
    </div>
  );
}

export const PracticeRoundCompleteModal: React.FC<PracticeRoundCompleteModalProps> = ({
  scene,
  levelNumber,
  levelTitle,
  totalLessons,
  stars: earnedStars,
  coinsEarned = 0,
  nextLevelNumber,
  nextIsPractice = false,
  nextLessonLabel,
  pathComplete = false,
  practiceRound = false,
  onNextLevel,
  onPracticeAgain,
  onBackToLessons,
  onGoHome,
  teachingBand,
  challenge,
  recommendation,
  standing,
  perfect = false,
  mastery,
}) => {
  const { t } = useT();
  const reward = React.useContext(RoundRewardSlot);
  const next = React.useContext(RoundNextSlot);
  const showStreak = useStreakOn();
  const titleId = useId();
  const progressId = useId();
  const [expanded, setExpanded] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  const stars = earnedStars === 3 ? 3 : earnedStars === 2 ? 2 : 1;
  // The round that took this skill to mastered: said once, when the bar gets there.
  const newlyMastered = mastery?.stage === "mastered" && mastery.from < mastery.value;
  const praise = roundPraise({
    stars,
    perfect,
    streakDays: standing?.streakDays ?? 0,
    cadence: standing?.cadence,
    dailySolved: standing?.dailySolved ?? 0,
    dailyGoal: standing?.dailyGoal ?? 0,
    finale: pathComplete,
    newlyMastered,
    practiceRound,
  });
  // Keep milestone, goal and streak celebrations intact.
  const note = teachingBand && !practiceRound && (praise.kind === "stars" || praise.kind === "perfect")
    ? t(`round.teaching.${teachingBand}.${perfect ? "perfect" : "reflect"}`)
    : praise.note;
  const celebrating = stars === 3 || praise.kind === "finale" || praise.kind === "mastered";
  const banner = praise.kind === "perfect" || praise.kind === "stars"
    ? t(celebrating ? "round.greatWork" : "round.wellDone")
    : praise.tag;
  const remaining = 3 - stars;
  const shouldReplay = !challenge && (recommendation?.kind === "practise" || recommendation?.kind === "review");
  const warmup = challenge?.direction === "warmup";
  const nextLabel = nextLevelNumber === undefined
    ? t("round.backToLessons")
    : nextLessonLabel ? nextLessonLabel
    : nextIsPractice
      ? t("round.tryPractice")
      : t("round.nextLessonN", { n: nextLevelNumber });
  const secondaryIsNext = shouldReplay || warmup;
  const secondaryLabel = !secondaryIsNext
    ? t(nextIsPractice ? "round.playAgain" : "round.practiceAgain")
    : shouldReplay && nextLevelNumber !== undefined && !nextIsPractice && !nextLessonLabel
      ? t("round.skipToLesson", { n: nextLevelNumber })
      : nextLabel;
  const exitLabel = next?.exitLabel ?? t("round.backToLessons");
  const nextCard = challenge || shouldReplay ? null : next;
  const showExit = onBackToLessons && nextLevelNumber !== undefined;
  const streak = standing?.streakDays ?? 0;
  const goal = standing?.dailyGoal ?? 0;
  const solved = standing?.dailySolved ?? 0;
  const violet = "text-violet-800 dark:text-violet-300";

  useEffect(() => {
    const previous = document.activeElement;
    const dialog = card.current;
    dialog?.focus({ preventScroll: true });
    playSound("levelup");
    return () => {
      if (
        previous instanceof HTMLElement && previous.isConnected &&
        (document.activeElement === document.body || dialog?.contains(document.activeElement))
      ) previous.focus({ preventScroll: true });
    };
  }, []);

  function keepFocus(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Tab") return;
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button");
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (event.shiftKey && (event.target === first || event.target === event.currentTarget)) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  const primary = (
    <button type="button" onClick={challenge?.open ?? (shouldReplay ? onPracticeAgain : onNextLevel)} className={PRIMARY}>
      {shouldReplay && <RotateCcw aria-hidden="true" className="h-5 w-5 shrink-0" />}
      {challenge
        ? challenge.label ?? t(warmup ? "round.warmupLesson" : "round.challengeLesson", { n: challenge.lessonNumber })
        : shouldReplay ? t("round.oneMore") : nextLabel}
      {!shouldReplay && <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0" />}
    </button>
  );
  const picture = (
    <div className="round-results-hero">
      <div className="round-results-confetti" aria-hidden="true">
        <Star className="round-results-sprinkle left-[8%] top-[59%] h-5 w-5 fill-amber-300 text-amber-400" />
        <Star className="round-results-sprinkle right-[8%] top-[52%] h-6 w-6 fill-amber-300 text-amber-400" />
        <span className="round-results-sprinkle left-[19%] top-[22%] h-2 w-4 rotate-[28deg] rounded-full bg-fuchsia-400" />
        <span className="round-results-sprinkle right-[19%] top-[25%] h-2 w-4 -rotate-[35deg] rounded-full bg-sky-400" />
        <span className="round-results-sprinkle left-[20%] top-[80%] h-2 w-3 -rotate-[38deg] rounded-full bg-sky-400" />
        <span className="round-results-sprinkle right-[20%] top-[79%] h-2 w-3 rotate-[37deg] rounded-full bg-violet-400" />
      </div>
      <ResultsCompanion celebrating={celebrating} />
    </div>
  );
  const starRow = (
    <div className="flex items-center justify-center gap-2 sm:gap-3" aria-hidden="true">
      {([1, 2, 3] as const).map((n) => (
        <span key={n} data-earned={n <= stars} className="round-results-star inline-grid h-11 w-11 place-items-center">
          <Star
            className={`h-[91%] w-[91%] ${n <= stars
              ? "fill-amber-300 text-amber-500 drop-shadow-sm"
              : "fill-violet-100 text-violet-300 dark:fill-violet-950 dark:text-violet-600"}`}
            strokeWidth={1.5}
          />
        </span>
      ))}
    </div>
  );

  return (
    <div
      id="practice-round-complete-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/25 p-2 backdrop-blur-sm sm:p-4"
    >
      <div
        id="practice-round-complete-container"
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={keepFocus}
        className="round-results-card relative max-h-[calc(100dvh-1rem)] w-full max-w-[28rem] overflow-y-auto overscroll-contain rounded-[1.75rem] border border-violet-100 bg-surface px-4 pb-3 pt-3 text-center shadow-2xl outline-none dark:border-violet-800/60 sm:max-h-[calc(100dvh-2rem)] sm:rounded-[2.25rem] sm:px-8 sm:pb-4"
      >
        <header className="space-y-1">
          {scene ? scene({ stars, celebrating, banner, flat: <>{picture}{starRow}</> }) : picture}
          {!scene && praise.kind !== "perfect" && praise.kind !== "stars" && (
            <p className={`text-sm font-semibold ${violet}`}>{banner}</p>
          )}
          <h2 id={titleId} className="text-[1.55rem] font-bold leading-tight tracking-tight text-ink sm:text-3xl">{praise.headline}</h2>
          {praise.kind === "mastered" && (
            <p className="text-lg font-bold leading-snug text-emerald-700 dark:text-emerald-300" data-testid="now-mastered">{levelTitle}</p>
          )}
          <p className="text-sm text-muted">
            {totalLessons
              ? t(practiceRound ? "round.practiceNOf" : "round.lessonNOf", { n: levelNumber, total: totalLessons })
              : t(practiceRound ? "round.practiceN" : "round.lessonN", { n: levelNumber })}
            {praise.kind !== "mastered" && <> · {levelTitle}</>}
          </p>
        </header>

        <div className="round-results-ratings mb-3 mt-2">
          {!scene && starRow}
          <p className={remaining ? `mt-0.5 text-sm font-bold ${violet}` : "sr-only"}>
            {t("round.starsOutOfThree", { count: stars })}
          </p>
        </div>

        <div className="round-results-details flex flex-col gap-3">
          {coinsEarned > 0 && (
            <dl className="mx-auto flex w-full max-w-xs py-1">
              <ResultStat icon={<UIRewardIcon kind="coins" size={23} />} value={`+${formatNumber(coinsEarned)}`} label={t("round.coinsEarned")} tone={violet} />
            </dl>
          )}
          {coinsEarned > 0 && reward}

          {shouldReplay ? (
            <p className="rounded-2xl border border-violet-200/70 bg-violet-50 px-3 py-2 text-sm font-medium text-body dark:border-violet-800 dark:bg-violet-950/50">
              {t(`today.${recommendation.kind}`)}
            </p>
          ) : remaining > 0 && (
            <button
              type="button"
              onClick={onPracticeAgain}
              className="flex w-full items-center gap-3 rounded-2xl border border-violet-200/70 bg-violet-50 px-3 py-2.5 text-left hover:bg-violet-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 dark:border-violet-800 dark:bg-violet-950/50 dark:hover:bg-violet-900"
            >
              <Target aria-hidden="true" className="h-6 w-6 shrink-0 text-violet-600 dark:text-violet-300" />
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-bold ${violet}`}>{t("round.moreStars", { count: remaining })}</span>
                <span className="block text-xs leading-snug text-body sm:text-sm">{t("round.replayForStars")}</span>
              </span>
              <ChevronRight aria-hidden="true" className={`h-4 w-4 shrink-0 ${violet}`} />
            </button>
          )}

          <div className="space-y-2">
            {nextCard ? nextCard.card({ onNext: onNextLevel, fallback: primary }) : primary}
            {/* With stars left to win, "Get 1 more star" above already plays it again. */}
            {!(nextCard && remaining > 0) && <button type="button" onClick={secondaryIsNext ? onNextLevel : onPracticeAgain} className={SECONDARY}>
              {secondaryIsNext
                ? <BookOpen aria-hidden="true" className="h-5 w-5 shrink-0" />
                : <RotateCcw aria-hidden="true" className="h-5 w-5 shrink-0" />}
              {secondaryLabel}
            </button>}
          </div>
          <button type="button" className={QUIET} aria-expanded={expanded} aria-controls={progressId} onClick={() => setExpanded(!expanded)}>
            {t("library.progress")}
            <ChevronRight aria-hidden="true" className={expanded ? "-rotate-90" : "rotate-90"} size={16} />
          </button>
          <div id={progressId} hidden={!expanded} className="space-y-4">
            <p className="text-sm leading-snug text-body sm:text-base">{note}</p>
            {((standing && showStreak) || goal > 0) && (
              <dl className="flex">
                {standing && showStreak && (
                  <ResultStat
                    icon={<UIRewardIcon kind="streak" size={23} className={streak ? "" : "opacity-50 grayscale"} />}
                    value={formatNumber(streak)}
                    label={t(standing.cadence === "weekly" ? "round.inARowWeeks" : "round.inARowDays", { count: streak })}
                    tone={streak ? "text-orange-700 dark:text-orange-300" : "text-muted"}
                  />
                )}
                {goal > 0 && (
                  <ResultStat
                    icon={<Target aria-hidden="true" className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400" />}
                    value={`${formatNumber(solved)}/${formatNumber(goal)}`}
                    label={t("round.todayGoal")}
                    tone={solved >= goal ? "text-emerald-700 dark:text-emerald-300" : "text-ink"}
                  />
                )}
              </dl>
            )}
            {mastery && <RoundMasteryMeter mastery={mastery} />}
          </div>
        </div>

        {(showExit || onGoHome) && (
          <footer className="mt-2 flex items-center justify-center gap-2 sm:gap-4">
            {showExit && (
              <button type="button" onClick={onBackToLessons} className={QUIET}>
                <BookOpen aria-hidden="true" className="h-5 w-5 shrink-0 text-violet-600 dark:text-violet-300" />
                {exitLabel}
              </button>
            )}
            {showExit && onGoHome && <span className="h-5 w-px bg-violet-200 dark:bg-violet-800" aria-hidden="true" />}
            {onGoHome && (
              <button type="button" onClick={onGoHome} className={QUIET}>
                <SvgAsset untitled id="menu-home" size={21} />
                {t("nav.home")}
              </button>
            )}
          </footer>
        )}
      </div>
    </div>
  );
};
