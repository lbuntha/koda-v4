import { Play } from "lucide-react";
import type { ReactNode } from "react";
import type { SvgAssetId } from "../../assets/svg";
import { getCourseLessons, practiceTitle, type ResolvedLesson } from "../../curriculum";
import { formatNumber, useT } from "../../lib/i18n";
import { useStudyGate } from "../../lib/sessionTime";
import { STEP_MINUTES, type PlanStep } from "../../lib/todayPlan";
import type { Viewer } from "../../skills/viewer";
import { UIArtIcon, UIUnitPicture } from "../ui";
import { LevelSteps, levelOf } from "./LevelSteps";
import { KIND_ART } from "./TodayPlanCard";
import { useTodayPlan } from "./useTodayPlan";

/**
 * What to play next, on the card after a lesson: today's plan while some of it
 * is left, then the next level. One picture, one name, one button, so a child
 * who cannot read yet still knows what comes. Every skill gets it from the shared
 * result card (`RoundNextSlot`), in the plain view and in Koda City alike; a book
 * or a drawing can end on it too. Never draw a second one in a skill.
 */
export function PlayNext({ played, next, note, completedLevels, viewer, onNext, onStep, fallback }: {
  /** The lesson just finished. Left out after a book or a drawing: the plan ticks those itself. */
  played?: ResolvedLesson;
  /** The lesson after it, when its path goes on. */
  next?: ResolvedLesson;
  /** Said over the next lesson instead of "Next level": another course, or a practice round. */
  note?: string;
  completedLevels: Record<number, number>;
  viewer: Viewer;
  onNext(): void;
  onStep(step: PlanStep): void;
  /** The plain button, when there is nothing to draw (the path's end, or the day's time is up). */
  fallback: ReactNode;
}) {
  const { t, language } = useT();
  const gate = useStudyGate();
  const { plan, done, contentAvailable } = useTodayPlan({ completedLevels, puzzle: true });
  if (gate.closed) return <>{fallback}</>;

  const step = plan?.steps.find((s, i) => !done[i] && (!s.ref || s.ref !== played?.ref) && contentAvailable(s));
  const stepLesson = step?.ref ? getCourseLessons(viewer).find((l) => l.ref === step.ref) : undefined;
  const planned = step && (!step.ref || stepLesson) ? step : undefined;
  const lesson = planned ? stepLesson : next;
  if (!planned && !lesson) return <>{fallback}</>;

  const level = lesson && levelOf(lesson, played ? { ...completedLevels, [played.levelNumber]: completedLevels[played.levelNumber] || 1 } : completedLevels, viewer);
  const title = lesson ? practiceTitle(lesson.title) : planned?.kind === "puzzle" ? t("wordGuess.title") : planned?.title || t(`todayPlan.kind.${planned!.kind}`);
  const finished = done.filter(Boolean).length;
  const other = planned && next && next.ref !== planned.ref ? next : undefined;

  return (
    <div className="space-y-2">
      <button type="button" data-testid="play-next" onClick={planned ? () => onStep(planned) : onNext}
        className="koda-press flex w-full items-center gap-3 rounded-3xl border-2 border-violet-400 bg-violet-50 p-3 text-left hover:bg-violet-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 dark:border-violet-500 dark:bg-violet-950 dark:hover:bg-violet-900">
        {level
          ? <UIUnitPicture unitId={level.unitId} icons={level.icons} className="size-16" />
          : <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center"><UIArtIcon id={(KIND_ART[planned!.kind] ?? "kit-target") as SvgAssetId} className="size-14" /></span>}
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-body">
            {planned && plan
              ? `${t("todayPlan.title")} · ${formatNumber(finished, language)}/${formatNumber(plan.steps.length, language)}`
              : note ?? t("round.nextLevel")}
          </span>
          <span className="block text-lg font-black leading-snug text-ink [overflow-wrap:anywhere]">{title}</span>
          {level
            ? <LevelSteps level={level} />
            : <span className="block text-sm font-semibold text-body">{t("childSettings.playTime.minutes", { count: STEP_MINUTES[planned!.kind] })}</span>}
        </span>
        <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-violet-700 text-white shadow-md">
          <Play className="ml-1 size-7 fill-current" />
        </span>
      </button>
      {other && (
        <button type="button" onClick={onNext}
          className="min-h-12 w-full rounded-full px-4 py-2 text-base font-bold leading-snug text-violet-800 hover:bg-violet-100 focus-visible:outline-2 focus-visible:outline-violet-600 dark:text-violet-200 dark:hover:bg-violet-900">
          {t("round.orPlay", { lesson: practiceTitle(other.title) })}
        </button>
      )}
    </div>
  );
}
