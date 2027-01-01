import { Check } from "lucide-react";
import { getCourseUnits, isExtraLesson, isPracticeLesson, skillPathLessons, type ResolvedLesson } from "../../curriculum";
import { formatNumber, useT } from "../../lib/i18n";
import type { Viewer } from "../../skills/viewer";

/** A unit shorter than this says little about how far a child has come; the whole path is used instead. */
const SHORT_UNIT = 3;
/** Steps that fit one line of a phone's card. */
const MOST_STEPS = 8;

export interface Level {
  number: number;
  total: number;
  steps: { ref: string; done: boolean; now: boolean }[];
  unitId: string;
  icons: (string | undefined)[];
}

/** Where a lesson sits among its neighbours: "Level 3 of 8", and which of them are done. */
export function levelOf(lesson: ResolvedLesson, completed: Record<number, number>, viewer?: Viewer): Level {
  const unit = getCourseUnits(viewer).find((u) => u.lessons.some((l) => l.ref === lesson.ref));
  const inUnit = (unit?.lessons ?? []).filter((l) =>
    l.skillId === lesson.skillId && isPracticeLesson(l) === isPracticeLesson(lesson) && (!isExtraLesson(l) || l.ref === lesson.ref));
  const path = inUnit.length >= SHORT_UNIT ? inUnit : skillPathLessons(lesson, viewer);
  const at = Math.max(0, path.findIndex((l) => l.ref === lesson.ref));
  const from = Math.max(0, Math.min(at - Math.floor(MOST_STEPS / 2), path.length - MOST_STEPS));
  return {
    number: at + 1,
    total: Math.max(1, path.length),
    steps: path.slice(from, from + MOST_STEPS).map((l) => ({ ref: l.ref, done: (completed[l.levelNumber] ?? 0) > 0, now: l.ref === lesson.ref })),
    unitId: unit?.id ?? "",
    icons: [unit?.icon, lesson.iconName],
  };
}

/** The line of steps: done ones ticked, this one glowing. `glass`: on Koda City's always-light glass. */
export function LevelSteps({ level, glass = false }: { level: Level; glass?: boolean }) {
  const { t, language } = useT();
  const dark = (classes: string) => (glass ? "" : classes);
  return (
    <span className="block" data-testid="level-steps">
      <span className={`block text-sm font-bold text-violet-800 ${dark("dark:text-violet-200")}`}>
        {t("round.level", { n: formatNumber(level.number, language), total: formatNumber(level.total, language) })}
      </span>
      {level.steps.length > 1 && (
        <span aria-hidden="true" className="mt-1.5 flex items-center gap-1">
          {level.steps.map((step) => (
            <span key={step.ref} data-step={step.now ? "now" : step.done ? "done" : "later"}
              className={step.now
                ? `koda-level-now size-5 rounded-full border-4 border-violet-600 bg-white ${dark("dark:border-violet-300 dark:bg-violet-950")}`
                : step.done
                  ? "grid size-5 place-items-center rounded-full bg-emerald-600 text-white"
                  : `size-3.5 rounded-full border-2 border-violet-300 ${dark("dark:border-violet-600")}`}>
              {step.done && !step.now && <Check className="size-3.5" strokeWidth={4} />}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
