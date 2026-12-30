import { companionLine, type CompanionMoment } from "../../lib/companion";
import type { DailyMission } from "../../lib/missions";
import React, { useId, useState } from "react";
import { Check, ChevronDown, ChevronUp, Play, Shuffle } from "lucide-react";
import { themeSystem } from "../../lib/themeSystem";
import { formatNumber, useT } from "../../lib/i18n";
import { STEP_MINUTES, type PlanStep, type PlanStepKind, type TodayPlan } from "../../lib/todayPlan";
import { UIArtIcon, UIButton, UIProgressBar } from "../ui";
import { UISkillThumbnail, useHasSkillArtwork } from "../ui/UISkillThumbnail";
import { GlassButton } from "../../skills/kit/world3d/ui/GlassButton";
import { glassTile } from "../../skills/kit/world3d/ui/glass";
import type { SvgAssetId } from "../../assets/svg";

/**
 * Today's plan, as one card with one big button.
 *
 * The button always means "do the next thing", so a child never has to decide
 * where to start: it opens the suggested unfinished step. The list under it is
 * there to show how far they have come, and each row also opens its own step
 * for a child who wants to pick.
 */

const KIND_TONE: Record<PlanStepKind, string> = {
  review: "bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  fix: "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
  new: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  continue: "bg-violet-100 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  read: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  write: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300",
  color: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300",
  puzzle: "bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300",
};

/** Rows shown before "More": the card stays short on a phone. */
export const PLAN_ROWS_SHOWN = 3;

/**
 * Which steps show while the list is folded: three in a row, starting so the
 * next step is always among them — the big button opens it, and a child must be
 * able to see what it will open. Done steps above it fold away first.
 */
export function shownSteps(total: number, next: number, rows = PLAN_ROWS_SHOWN): number[] {
  if (total <= rows) return Array.from({ length: total }, (_, i) => i);
  const start = next < 0 ? 0 : Math.min(next, total - rows);
  return Array.from({ length: rows }, (_, i) => start + i);
}

export interface TodayPlanCardProps {
  encouragement?: CompanionMoment | null;
  savingGoal?: React.ReactNode;
  mission?: DailyMission & { bonus: number };
  remainingMinutes?: number | null;
  plan: TodayPlan;
  /** One per step, in order. */
  done: boolean[];
  /** A lesson step's title and subject, in the language on screen, and its skill's picture. */
  lessonLabel(ref: string): PlanLessonLabel | null;
  onStart(step: PlanStep): void;
  /** The run so far, for the cheer line. Weeks are left out: "3 days" must not mean three weeks. */
  streak?: { count: number; cadence: "daily" | "weekly" };
  /** The welcome-back alert above is already saying it: the card's line moves on to the next thing. */
  welcomeShown?: boolean;
  /** Swap a book, tracing or colouring step the child does not want for the next pick. Steps get no Swap without it. */
  onSwap?(step: PlanStep): void;
  /** Whether there is something to swap this step for; Swap is offered only then (all swappable steps when unsaid). */
  canSwap?(step: PlanStep): boolean;
  /** With every step done: one extra thing to do, just for fun. */
  more?: { label: PlanLessonLabel; onStart(): void } | null;
  /**
   * "card" (default): a card of its own, on a page. "glass": inside a frosted
   * pop-up over the 3D world (Koda's Home): no card or title of its own (the
   * pop-up has them), see-through rows and round violet buttons.
   */
  look?: "card" | "glass";
}

/** Steps a child can swap: the ones that stay until finished, so a book they gave up on does not stick. */
const SWAPPABLE: ReadonlySet<PlanStepKind> = new Set(["read", "write", "color"]);

export interface PlanLessonLabel {
  title: string;
  subject: string;
  /** The skill's tile, as a skill card takes it: art id, image, icon key. */
  thumbnail?: string;
  fallbackIconName?: string;
  category?: string;
}

/** The picture for a step that is not a lesson. */
export const KIND_ART: Partial<Record<PlanStepKind, SvgAssetId>> = {
  read: "subject-reading",
  write: "subject-writing",
  color: "kit-palette",
  puzzle: "kit-words",
};

/**
 * A step's picture, where the number used to be: the skill's own art, or one
 * for books, writing, colouring and the word puzzle. A finished step keeps its
 * picture and gains a tick on the corner, so the row is still recognisable.
 */
const StepPicture: React.FC<{ kind: PlanStepKind; label: PlanLessonLabel; done: boolean; glass?: boolean; big?: boolean }> = ({ kind, label, done, glass = false, big = false }) => {
  const drawn = useHasSkillArtwork(label.thumbnail);
  const art = KIND_ART[kind];
  return (
    <span aria-hidden className={`relative grid shrink-0 place-items-center overflow-hidden ${big ? "size-20 rounded-2xl shadow-sm sm:size-28" : "size-12 rounded-xl"} ${glass ? "bg-white/70" : "bg-surface-muted"}`}>
      {art ? (
        <UIArtIcon id={art} className={big ? "size-16 sm:size-20" : "size-9"} />
      ) : drawn ? (
        <UISkillThumbnail thumbnail={label.thumbnail} fallbackIconName={label.fallbackIconName} category={label.category} fill cover />
      ) : (
        <UISkillThumbnail thumbnail={label.thumbnail} fallbackIconName={label.fallbackIconName} category={label.category} size={big ? "lg" : "sm"} />
      )}
      {done && (
        <span className="absolute bottom-0.5 right-0.5 grid size-5 place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-surface">
          <Check className="size-3" strokeWidth={3} />
        </span>
      )}
    </span>
  );
};

/**
 * The one friendly line at the top of the card.
 *
 * One, chosen by what matters most today, because three messages are read as
 * none: back after a break first (be welcoming), then mistakes waiting (the
 * point of the plan), then the streak (keep coming back). Never a scolding —
 * mistakes are "waiting to be fixed", not "you got wrong".
 */
export function planMessage(
  plan: TodayPlan,
  done: boolean[],
  streak: TodayPlanCardProps["streak"],
  welcomeShown = false,
): { key: string; values?: Record<string, string> } | null {
  const allDone = done.length > 0 && done.every(Boolean);
  const days = streak?.cadence === "daily" ? streak.count : 0;
  if (allDone) return days >= 2 ? { key: "todayPlan.cheer.doneStreak", values: { n: String(days) } } : null;
  if (plan.welcomeBack && !welcomeShown) return { key: "todayPlan.welcomeBack" };
  const fixesLeft = plan.steps.filter((s, i) => s.kind === "fix" && !done[i]).length;
  if (fixesLeft === 1) return { key: "todayPlan.cheer.oneMistake" };
  if (fixesLeft > 1) return { key: "todayPlan.cheer.mistakes", values: { n: String(fixesLeft) } };
  if (days >= 2) return { key: "todayPlan.cheer.streak", values: { n: String(days) } };
  return null;
}

export const TodayPlanCard: React.FC<TodayPlanCardProps> = ({ plan, done, encouragement, savingGoal, mission, remainingMinutes, lessonLabel, onStart, streak, welcomeShown = false, onSwap, canSwap, more, look = "card" }) => {
  const { t, language } = useT();
  const glass = look === "glass";
  const listId = useId();
  const total = plan.steps.length;
  const minutesToFinish = plan.steps.reduce(
    (sum, step, index) => sum + (done[index] ? 0 : STEP_MINUTES[step.kind]),
    0,
  );
  const finished = done.filter(Boolean).length;
  const next = mission?.next ?? plan.steps.findIndex((_, i) => !done[i]);
  const allDone = next === -1;
  const message = mission?.paused ? null
    : encouragement && !allDone && !(welcomeShown && encouragement.kind === "welcome")
      ? companionLine(encouragement, ref => lessonLabel(ref)?.title, n => formatNumber(n, language), plan.day)
      : planMessage(plan, done, streak, welcomeShown);
  const [expanded, setExpanded] = useState(false);
  const folded = shownSteps(total, next, PLAN_ROWS_SHOWN);
  const visible = expanded ? plan.steps.map((_, i) => i) : folded;
  const hidden = total - folded.length;

  const labelOf = (step: PlanStep): PlanLessonLabel => {
    if (step.ref) return lessonLabel(step.ref) ?? { title: step.ref, subject: "" };
    if (step.kind === "puzzle") return { title: t("wordGuess.title"), subject: t("todayPlan.puzzleSubject") };
    return { title: step.title ?? "", subject: t(step.kind === "read" ? "learnHub.books" : "learnHub.trace") };
  };

  return (
    <section
      aria-label={t("todayPlan.title")}
      className={glass ? "space-y-3" : `${themeSystem.card("default")} ${themeSystem.spacing.card} space-y-4`}
    >
      <div className={`flex justify-between gap-3 ${glass ? "items-center px-1" : "items-start"}`}>
        <div className="min-w-0">
          {glass ? null : <h2 className="text-lg font-bold leading-tight text-ink">{t("todayPlan.title")}</h2>}
          <p className={`text-sm ${glass ? "font-semibold text-slate-700" : "text-muted"}`}>{allDone ? t("todayPlan.allDoneNote") : t("routine.toFinish", { count: minutesToFinish })}</p>
          {message ? (
            <p className="mt-1 text-sm font-bold text-violet-700 dark:text-violet-300">{t(message.key, message.values)}</p>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={`font-mono text-sm font-black tabular-nums ${glass ? "koda-glass-chip rounded-full px-2.5 py-0.5 text-violet-900" : "text-ink"}`}>
            {t("todayPlan.progress", { done: String(finished), total: String(total) })}
          </span>
          {remainingMinutes != null && (
            <span className="text-xs font-semibold text-muted">{t("routine.left", { count: remainingMinutes })}</span>
          )}
        </div>
      </div>

      {glass ? (
        <div role="progressbar" aria-label={t("todayPlan.title")} aria-valuemin={0} aria-valuemax={total} aria-valuenow={finished} className="koda-glass-chip mx-1 h-2.5 overflow-hidden rounded-full">
          <div className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-pink-500 shadow-[0_0_10px_rgba(168,85,247,0.6)] transition-[width] duration-700" style={{ width: `${total ? (finished / total) * 100 : 0}%` }} />
        </div>
      ) : (
        <UIProgressBar value={finished} max={total} label={t("todayPlan.title")} />
      )}

      {glass && mission && !allDone && !mission.paused && (
        <div className="px-1 text-violet-950" aria-live="polite">
          <p className="text-xs font-bold">{t(`missions.theme.${mission.theme}`)}</p>
          <p className="font-black">{t(`missions.prompt.${plan.steps[next].kind}`, { title: labelOf(plan.steps[next]).title })}</p>
          {mission.bonus > 0 && <p className="text-sm font-semibold">{t("missions.bonus", { count: mission.bonus })}</p>}
        </div>
      )}

      {mission?.paused && !allDone ? (
        <p role="status" className="text-center font-bold">{t("missions.paused")}</p>
      ) : allDone ? (
        <div className="space-y-3">
          <p className={`rounded-2xl px-4 py-3 text-center font-black text-emerald-800 ${glass ? "bg-emerald-100/80" : "bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-200"}`}>
            {t("todayPlan.allDone")}
          </p>
          {/* A keen child is not left with nothing to tap: one extra, outside the plan. */}
          {more ? (
            <div data-testid="plan-more" className="space-y-2">
              <p className="text-sm font-bold text-ink">{t("todayPlan.wantMore")}</p>
              <button
                type="button"
                onClick={more.onStart}
                className={`flex w-full min-w-0 items-center gap-3 px-3 py-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${glass ? glassTile(true) : "rounded-2xl border-2 border-indigo-400 bg-indigo-50 dark:bg-indigo-950/50"}`}
              >
                <StepPicture kind="new" label={more.label} done={false} glass={glass} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold text-ink">{more.label.title}</span>
                  {more.label.subject ? <span className="block truncate text-xs text-muted">{more.label.subject}</span> : null}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-indigo-600 px-3 py-1 text-xs font-black text-white">
                  <Play aria-hidden className="h-3.5 w-3.5" />
                  {t("todayPlan.play")}
                </span>
              </button>
            </div>
          ) : null}
        </div>
      ) : glass ? (
        <GlassButton primary big wide icon={<Play className="fill-current" />} onClick={() => onStart(plan.steps[next])}>
          {finished ? t("todayPlan.continue") : t("todayPlan.start")}
        </GlassButton>
      ) : (
        /* What the button opens, next to the button: a child who cannot read yet goes by the picture. */
        <div data-testid="plan-next" className="flex flex-wrap items-center gap-4 rounded-3xl bg-violet-100 p-4 dark:bg-violet-950/60">
          <StepPicture kind={plan.steps[next].kind} label={labelOf(plan.steps[next])} done={false} big />
          <div className="min-w-0 flex-1 text-ink" aria-live="polite">
            {mission && <p className="text-xs font-bold text-violet-800 dark:text-violet-200">{t(`missions.theme.${mission.theme}`)}</p>}
            <p className="text-lg font-black leading-tight sm:text-xl">{t(`missions.prompt.${plan.steps[next].kind}`, { title: labelOf(plan.steps[next]).title })}</p>
            {mission && mission.bonus > 0 && <p className="mt-1 text-sm font-semibold">{t("missions.bonus", { count: mission.bonus })}</p>}
          </div>
          <UIButton size="lg" className="w-full sm:w-auto" icon={<Play className="h-5 w-5 fill-current" />} onClick={() => onStart(plan.steps[next])}>
            {finished ? t("todayPlan.continue") : t("todayPlan.start")}
          </UIButton>
        </div>
      )}

      {savingGoal}

      <ol id={listId} className="space-y-2">
        {visible.map((i) => {
          const step = plan.steps[i];
          const label = labelOf(step);
          const { title, subject } = label;
          const isNext = !mission?.paused && i === next;
          const swappable = Boolean(onSwap) && SWAPPABLE.has(step.kind) && !done[i] && (canSwap?.(step) ?? true);
          return (
            <li key={`${step.kind}-${step.ref ?? step.bookId ?? step.collectionId ?? ""}`} className={`flex items-center gap-1.5 ${glass ? "koda-item-in" : ""}`} style={glass ? ({ "--i": visible.indexOf(i) * 2 } as React.CSSProperties) : undefined}>
              <button
                type="button"
                disabled={mission?.paused}
                onClick={() => onStart(step)}
                className={`flex w-full min-w-0 items-center gap-3 px-3 py-2 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  glass
                    ? done[i] && !isNext ? "koda-press rounded-[1.25rem] bg-white/35 ring-1 ring-white/60" : glassTile(isNext)
                    : `rounded-2xl border-2 ${isNext ? "border-indigo-400 bg-indigo-50 dark:bg-indigo-950/50" : "border-line bg-surface hover:border-indigo-300"}`
                }`}
              >
                <StepPicture kind={step.kind} label={label} done={done[i]} glass={glass} />
                <span className="min-w-0 flex-1">
                  <span className={`block truncate font-bold ${done[i] ? "text-muted line-through" : "text-ink"}`}>{title}</span>
                  <span className="block text-xs text-muted">
                    {subject && <span>{subject} · </span>}{t("routine.estimate", { count: STEP_MINUTES[step.kind] })}
                  </span>
                </span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-black ${KIND_TONE[step.kind]} ${glass ? "ring-1 ring-white/70 shadow-sm" : ""}`}>
                  {t(`todayPlan.kind.${step.kind}`)}
                </span>
                <span className="sr-only">{done[i] ? t("todayPlan.doneLabel") : ""}</span>
              </button>
              {swappable ? (
                <button
                  type="button"
                  onClick={() => onSwap?.(step)}
                  aria-label={t("todayPlan.swap", { title })}
                  title={t("todayPlan.swap", { title })}
                  className={`grid h-11 w-9 shrink-0 place-items-center rounded-xl transition ${glass ? "koda-glass-chip text-slate-700" : "text-muted"} hover:bg-surface-muted hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500`}
                >
                  <Shuffle aria-hidden className="h-4 w-4" />
                </button>
              ) : null}
            </li>
          );
        })}
      </ol>

      {hidden > 0 ? (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((open) => !open)}
          className={`flex w-full items-center justify-center gap-1 py-2 text-sm font-black transition ${glass ? "koda-press koda-glass-chip min-h-11 rounded-full text-violet-900" : "rounded-2xl text-indigo-700"} hover:bg-indigo-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:text-indigo-300 dark:hover:bg-indigo-950/50`}
        >
          {expanded ? t("todayPlan.less") : t("todayPlan.more", { n: String(hidden) })}
          {expanded ? <ChevronUp aria-hidden className="h-4 w-4" /> : <ChevronDown aria-hidden className="h-4 w-4" />}
        </button>
      ) : null}
    </section>
  );
};
