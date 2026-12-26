import React, { useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { pathPosition, type ResolvedLesson } from "../../curriculum";
import { SkillHost } from "../../skills/host/SkillHost";
import { withoutPracticeLabel } from "../../skills/kit/practice";
import { themeSystem } from "../../lib/themeSystem";
import { useT } from "../../lib/i18n";
import {
  MAX_PROBES,
  PROBE_QUESTIONS,
  nextProbe,
  placedAt,
  recordProbe,
  savePlacement,
  startPlacement,
  type PlacementState,
} from "../../lib/learning/placement";

/**
 * "Where do I start?" — a few quick questions that place a new child in a skill.
 *
 * The questions are the lessons' own, run by the lessons' own activities: two
 * from each of up to three lessons, picked by a binary search over the path,
 * with no hints and no "together" (practice rules) — this is the child alone,
 * the way IXL's diagnostic is. Nothing here is a lesson played: it runs as a
 * preview, so no XP, no coins, no stars and nothing in the learning log. Only
 * the start it finds is kept (`savePlacement`), and only when the child agrees.
 */
const SNAPSHOT = { xp: 0, level: 1, streakDays: 0, problemsSolved: 0, dailyGoal: 0, dailySolved: 0 };

export interface PlacementCheckProps {
  skillId: string;
  /** The skill's teaching lessons, in path order. */
  lessons: ResolvedLesson[];
  /** The lesson to ask from first; the middle of the path without one. */
  first?: number;
  /** Who asks: the child's buddy, on the first and last screens. */
  picture?: React.ReactNode;
  onClose(): void;
  /** Start the lesson it found (or the first). */
  onStart(levelNumber: number): void;
}

const quick = (lesson: ResolvedLesson): Record<string, unknown> => {
  const params = (lesson.params ?? {}) as Record<string, unknown>;
  const question = (params.question && typeof params.question === "object" ? params.question : {}) as Record<string, unknown>;
  const short = { questionsPerRound: PROBE_QUESTIONS, practice: true };
  return { ...params, ...short, question: { ...question, ...short } };
};

export const PlacementCheck: React.FC<PlacementCheckProps> = ({ skillId, lessons, first, picture, onClose, onStart }) => {
  const { t } = useT();
  const [state, setState] = useState<PlacementState>(() => startPlacement(lessons.length, first));
  const [stage, setStage] = useState<"intro" | "check" | "result">("intro");
  const probe = nextProbe(state);
  const lesson = probe === null ? undefined : lessons[probe];
  const found = lessons[placedAt(state)];

  const finishProbe = (accuracy: number | undefined) => {
    if (probe === null) return;
    const next = recordProbe(state, probe, (accuracy ?? 0) >= 1);
    setState(next);
    if (nextProbe(next) === null) setStage("result");
  };

  const choose = (level: number | null) => {
    savePlacement(skillId, level);
    onStart(level ?? lessons[0].levelNumber);
  };

  /* Portalled: the skill page sits inside animated (transformed) parents, which
     would trap a fixed overlay and let the page show through. */
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={t("placement.title")} className="fixed inset-0 z-[60] flex flex-col bg-canvas">
      <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-base font-black text-ink">{t("placement.title")}</h2>
          {stage === "check" && (
            <p className="text-xs font-semibold text-muted">
              {t("placement.progress", { n: state.probes.length + 1, total: MAX_PROBES })}
            </p>
          )}
        </div>
        {/* A round has its own way out, just below. */}
        {stage !== "check" && (
          <button type="button" onClick={onClose} aria-label={t("placement.close")} className={themeSystem.button("ghost", "icon")}>
            <X aria-hidden="true" />
          </button>
        )}
      </header>

      {stage === "intro" && (
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 overflow-y-auto p-6 text-center">
          {picture}
          <p className="text-2xl font-black text-ink">{t("placement.introTitle")}</p>
          <p className="text-base text-body">{t("placement.introBody")}</p>
          <button type="button" onClick={() => setStage("check")} className={`${themeSystem.button("primary", "lg")} w-full`}>
            {t("placement.begin")}
          </button>
          <button type="button" onClick={() => choose(null)} className={`${themeSystem.button("secondary", "lg")} w-full`}>
            {t("placement.fromStart")}
          </button>
        </div>
      )}

      {stage === "check" && lesson && (
        <div className="min-h-0 flex-1 overflow-auto">
          <SkillHost
            key={`${lesson.ref}-${state.probes.length}`}
            activityRef={lesson.activity}
            params={{ level: lesson.levelNumber, ...quick(lesson) }}
            level={lesson.levelNumber}
            snapshot={SNAPSHOT}
            entry="preview"
            lesson={{
              skillId: lesson.skillId,
              lessonId: lesson.id,
              conceptKey: lesson.conceptKey ?? "",
              title: withoutPracticeLabel(lesson.title),
              concept: lesson.concept,
              practice: true,
              // Numbered as the lesson itself is, so "Lesson 9" here is lesson 9 on the path.
              lessonNumber: pathPosition(lesson).number,
              totalLessons: pathPosition(lesson).total,
            }}
            onExit={onClose}
            onAwardXp={() => {}}
            onComplete={(result) => finishProbe(result.accuracy)}
          />
        </div>
      )}

      {stage === "result" && found && (
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 overflow-y-auto p-6 text-center">
          {picture}
          <p className="text-sm font-bold text-violet-800 dark:text-violet-300">{t("placement.resultEyebrow")}</p>
          <p className="text-2xl font-black text-ink">{withoutPracticeLabel(found.title)}</p>
          <p className="text-base text-body">
            {placedAt(state) === 0 ? t("placement.resultFirst") : t("placement.resultLater")}
          </p>
          <button type="button" onClick={() => choose(placedAt(state) === 0 ? null : found.levelNumber)} className={`${themeSystem.button("primary", "lg")} w-full`}>
            {t("placement.startHere")}
          </button>
          {placedAt(state) > 0 && (
            <button type="button" onClick={() => choose(null)} className={`${themeSystem.button("secondary", "lg")} w-full`}>
              {t("placement.fromStart")}
            </button>
          )}
        </div>
      )}
    </div>,
    document.body,
  );
};
