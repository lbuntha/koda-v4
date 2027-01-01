import { preferProven, togetherHelped } from "../../lib/learning/teachingMemory";
import { teachingLibrary } from "../../lib/teachingLibrary";
import React, { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTheme } from "../../context/ThemeContext";
import { getSkill, loadSkill, resolveActivity, skillLoadFailed, useLoadedSkill } from "../registry";
import { UIButton, UIPageLoader } from "../../components/ui";
import { translate, useT } from "../../lib/i18n";
import { waitsForVoice, whenSkillVoiceReady } from "../../lib/skillVoice";
import { COMMON_VOICE } from "../../lib/voiceClips";
import { createKodaSDK, type KodaHost, type RoundObserver } from "../sdk/createKodaSDK";
import type { ActivityLesson, LearnerSnapshot, SkillResult } from "../types";
import type { LearningContext, LessonEntry } from "../../lib/learning/events";
import { getCourseLessons, getLessonByLevel } from "../../curriculum";
import { challengeDirection, selectChallenge } from "../../curriculum/challenge";
import { afterWarmup, easierLesson, forgetWarmup, needsEasier, rememberWarmup } from "../../curriculum/ladder";
import { activeLearnerId, LearningLog } from "../../lib/learning/learningLog";
import { loadCompletedLevels } from "../../lib/learnerProgress";
import { buildCatalog } from "../catalog";
import { recommendNext } from "../../lib/learning/recommend";
import { ageFromBirthYear, useAudienceViewer } from "../viewer";
import { useSession } from "../../lib/sync/useSession";
import { teachingBandFor } from "../kit/teaching";
import { ActivityErrorBoundary } from "../kit/chrome/ActivityErrorBoundary";
import { RoundNextSlot } from "../kit/chrome/RoundCompleteModal";

export interface SkillHostProps {
  /** Activity reference, "skillId/activityId". */
  activityRef: string;
  /** Lesson-supplied configuration, merged over the activity's defaults. */
  params?: Record<string, unknown>;
  level?: number;
  snapshot: LearnerSnapshot;
  onComplete(result: SkillResult): void;
  onExit(): void;
  /**
   * Out of the round to the learner's home screen.
   *
   * Optional: `onExit` goes back to the list the round was opened from, which
   * is the right door for "show me the other lessons" and the wrong one for
   * "I am done for today". A host with no home screen — the teacher preview,
   * the activity harness — simply omits it and the chrome stops offering it.
   */
  onGoHome?(): void;
  /**
   * Whether a grown-up's limit has closed play. A round checks it between
   * questions and leaves when it is true. Omitted for previews and races.
   */
  timeUp?(): boolean;
  /** Course-owned route to the next lesson in this skill. `practice` marks the
   *  optional practice round offered once the teaching path is finished. */
  nextLesson?: { levelNumber: number; lessonNumber: number; practice?: boolean; label?: string };
  /** Whether the lesson being played is the last of its own path. */
  pathComplete?: boolean;
  onStartLesson?(levelNumber: number): void;
  /** The course level of this lesson's 3D twin, when it has one: draws "Play in 3D". */
  threeD?: { levelNumber: number };
  /**
   * Which lesson is being run, for the learning log.
   *
   * Supplied by the host rather than the skill: a skill naming its own lesson
   * could mislabel the concept its data lands under, and mastery is shared
   * across skills. Omit it and telemetry is off for this mount — which is how
   * the teacher preview stays out of a child's record.
   */
  lesson?: {
    skillId?: string;
    lessonId: string;
    conceptKey: string;
    standards?: string[];
    ageBand?: [number, number];
    /** Display only — passed through to the activity for its chrome. */
    title?: string;
    concept?: string;
    /** Learner-facing position inside the owning skill. */
    lessonNumber?: number;
    /** How many lessons the skill has. Shown as "Lesson 3 of 15". */
    totalLessons?: number;
    /**
     * Practice rather than teaching, as the course decides it.
     *
     * Reaches two places from here: the chrome, which stops saying "practice"
     * on a screen that already is it, and every learning event, which is what
     * lets speed be read off practice alone.
     */
    practice?: boolean;
  };
  /** How the learner got here. `"preview"` also disables telemetry. */
  entry?: LessonEntry;
  /**
   * Playing this round in a group race, or not.
   *
   * `seed` is the room's: handed to the activity as `params.seed` (and
   * `params.question.seed`), so every player's device builds the same
   * questions — the promise a skill makes by declaring `group_play`. The
   * observer follows the answers so the race can report progress.
   */
  race?: { seed: string; observer: RoundObserver };
}

/**
 * A lesson's params with the race's seed laid over them, where every engine looks.
 *
 * Engines flatten `{ ...params, ...params.question }`, so the seed goes in both
 * places: on the question it wins over a lesson that pinned its own, at the top
 * it reaches an engine that reads params directly.
 */
export function withRaceSeed(params: Record<string, unknown>, seed: string | undefined): Record<string, unknown> {
  if (!seed) return params;
  const question = (params.question && typeof params.question === "object" ? params.question : {}) as Record<string, unknown>;
  return { ...params, seed, question: { ...question, seed } };
}

/**
 * Mounts one activity with its SDK bound.
 *
 * This is the piece the skill system was missing: `InstalledSkill` could
 * describe a skill but nothing could run one, so counting had to be hardwired
 * into App.tsx.
 */
export const SkillHost: React.FC<SkillHostProps> = ({
  activityRef,
  params,
  level = 1,
  snapshot,
  onComplete,
  onExit,
  onGoHome,
  timeUp,
  nextLesson: hostNext,
  threeD,
  pathComplete = false,
  onStartLesson,
  lesson,
  entry = "path",
  race,
}) => {
  const { theme } = useTheme();
  const viewer = useAudienceViewer();
  const session = useSession();
  // The catalog has a fallback preview age. Only a known learner gets age-specific coaching.
  const teachingBand = session?.learnerId && session.learnerBirthYear && entry !== "preview" && !race && !lesson?.practice
    ? teachingBandFor(ageFromBirthYear(session.learnerBirthYear))
    : undefined;
  // The skill's games arrive on demand; this re-renders the host when they do.
  const ownerId = activityRef.split("/")[0] ?? "";
  const lessonOwner = lesson?.skillId ?? ownerId;
  const lessonId = lesson?.lessonId;
  const conceptKey = lesson?.conceptKey;
  const canGuide = entry !== "preview" && !race && !lesson?.practice;
  const loadGuidance = useMemo<ActivityLesson["loadGuidance"]>(() => {
    if (!canGuide || !lessonId || !conceptKey) return undefined;
    const learner = activeLearnerId();
    // One request on first need, even when a question remounts the help panel.
    let pending: ReturnType<typeof teachingLibrary.forLesson> | undefined;
    return async (taskKind, language) => {
      pending ??= teachingLibrary.forLesson(lessonOwner, lessonId).catch(() => []);
      const published = await pending;
      if (activeLearnerId() !== learner) return [];
      return preferProven(published, LearningLog.profile().teaching,
        { skillId: lessonOwner, lessonId, conceptKey, taskKind }, language);
    };
  }, [canGuide, lessonOwner, lessonId, conceptKey, session?.learnerId]);
  // Read once per lesson and learner: whether "together" has helped this child here before.
  const togetherSooner = useMemo(
    () => Boolean(canGuide && lessonId && togetherHelped(LearningLog.profile().teaching, lessonOwner, lessonId) >= 2),
    [canGuide, lessonOwner, lessonId, session?.learnerId],
  );
  const ownerLoaded = useLoadedSkill(ownerId);
  const activity = resolveActivity(activityRef);
  const { language } = useT();

  // The skill's voice in the learner's language (Khmer is recorded in Studio and
  // kept on the device). The round says its intro the moment it opens, so it
  // waits — at most a moment — for the clips this device already holds. English
  // with nothing recorded on the device never waits; with no network and nothing saved the
  // skill speaks exactly as it did before.
  const voiceKey = `${ownerId}:${language}`;
  const [voiceReady, setVoiceReady] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    // The skill's own lines and the shared ones (praise, number words) together.
    void Promise.all([whenSkillVoiceReady(ownerId, language), whenSkillVoiceReady(COMMON_VOICE, language)]).then(() => {
      if (live) setVoiceReady(voiceKey);
    });
    return () => {
      live = false;
    };
  }, [ownerId, language, voiceKey]);
  const hasClips = useMemo(() => Boolean(ownerId) && waitsForVoice(ownerId, language), [ownerId, language]);
  const waitingForVoice = hasClips && voiceReady !== voiceKey;

  /**
   * The host's callbacks, read through a ref.
   *
   * Callers write these as inline arrows, so their identity changes on every
   * render of the parent. Depending on them directly rebuilt the SDK — and with
   * it the lesson tracker — mid-round, which silently dropped the round's
   * `lesson_completed`. Reading through a ref means the SDK is bound once per
   * activity and always calls the current handlers.
   */
  const hostRef = useRef({
    onComplete,
    onExit,
    onGoHome,
    onStartLesson,
    timeUp,
    snapshot,
    viewer,
    race,
  });
  hostRef.current = { onComplete, onExit, onGoHome, onStartLesson, timeUp, snapshot, viewer, race };

  /* After a warm-up from an easier course the way on is back to the lesson it was for. */
  const playing = `${lessonOwner}/${lessonId}`;
  const goBack = entry !== "preview" && !race && lessonId ? afterWarmup(activeLearnerId(), playing, viewer) : undefined;
  const nextLesson = goBack
    ? { levelNumber: goBack.levelNumber, lessonNumber: goBack.levelNumber, practice: false, label: translate("round.backToLesson", { lesson: goBack.title }) }
    : hostNext;

  /* That way back is a promise made to the child, so it is not replaced by the plan's next step. */
  const hostRoundNext = useContext(RoundNextSlot);
  const roundNext = goBack && hostRoundNext ? { ...hostRoundNext, card: ({ fallback }: { fallback: ReactNode }) => fallback } : hostRoundNext;

  const koda = useMemo(() => {
    const skillId = activityRef.split("/")[0] ?? "unknown";
    const host: KodaHost = {
      completeSkill: (result) => hostRef.current.onComplete(result),
      getSnapshot: () => hostRef.current.snapshot,
      theme,
      region: viewer.region ?? "INTL",
      exit: () => hostRef.current.onExit(),
      timeUp: () => hostRef.current.timeUp?.() ?? false,
      /* Bound only when the host actually has a home screen, because the SDK
         publishes `goHome` as null when it does not and the chrome draws the
         door from that. A closure that always exists would always draw it. */
      ...(onGoHome ? { goHome: () => hostRef.current.onGoHome?.() } : {}),
      ...(threeD ? { playIn3D: () => hostRef.current.onStartLesson?.(threeD.levelNumber) } : {}),
      nextLesson: nextLesson
        ? {
            lessonNumber: nextLesson.lessonNumber,
            practice: nextLesson.practice,
            label: nextLesson.label,
            open: () => {
              if (goBack) forgetWarmup(activeLearnerId(), playing);
              hostRef.current.onStartLesson?.(nextLesson.levelNumber);
            },
          }
        : null,
      pathComplete: pathComplete && !goBack,
      ...(race
        ? {
            roundObserver: {
              answered: (report) => hostRef.current.race?.observer.answered(report),
              completed: () => hostRef.current.race?.observer.completed(),
            },
          }
        : {}),
      // The course, not the skill, decides what a level means. Telemetry is off
      // for previews, so this resolver is not consulted there either.
      // Built fresh per call so a skill enabled or a lesson unlocked between
      // rounds is reflected immediately.
      challengeFor: (round) => {
        const live = hostRef.current;
        if (!live.onStartLesson || live.race || live.timeUp?.() || round.levelNumber == null) return;
        const history = LearningLog.all({ conceptKey: round.conceptKey });
        const current = getLessonByLevel(round.levelNumber, live.viewer);
        if (current?.ref !== `${round.skillId}/${round.lessonId}` || current.conceptKey !== round.conceptKey) return;
        /* Two hard rounds: the same idea a grade down, then back here. */
        const easier = needsEasier(round, history) ? easierLesson(current, live.viewer) : undefined;
        if (easier) {
          return {
            direction: "warmup",
            lessonNumber: easier.levelNumber,
            label: translate("round.warmupTitle", { lesson: easier.title }),
            open: () => {
              const host = hostRef.current;
              if (activeLearnerId() !== round.learnerId || host.timeUp?.()) return;
              if (getLessonByLevel(easier.levelNumber, host.viewer)?.ref !== easier.ref) return;
              rememberWarmup(round.learnerId, easier.ref, current.ref);
              host.onStartLesson?.(easier.levelNumber);
            },
          };
        }
        const direction = challengeDirection(round, history);
        if (!direction) return;
        const pick = selectChallenge(current, direction, loadCompletedLevels(), live.viewer);
        if (!pick) return;
        return {
          direction,
          lessonNumber: pick.number,
          open: () => {
            const host = hostRef.current;
            if (activeLearnerId() !== round.learnerId || host.timeUp?.()) return;
            const target = getLessonByLevel(pick.lesson.levelNumber, host.viewer);
            if (target?.ref === pick.lesson.ref) host.onStartLesson?.(target.levelNumber);
          },
        };
      },
      recommendNext: (finished) => {
        /*
         * What has been finished, from the record that syncs.
         *
         * The recommender can derive this from its own log, but the log is a
         * capped ring: on a device a child has played on for a term, the
         * earliest completions have been trimmed out of it, and a recommender
         * reading only that would offer a lesson from last month as the next
         * one. `completedLevels` is the durable half — the same document the
         * padlocks and the star counts are drawn from — so the round-complete
         * screen and the learning path cannot disagree about what is left.
         *
         * Read per call, not per mount: the level just played is written before
         * this is asked, and a set captured at mount would not contain it.
         */
        const viewer = hostRef.current.viewer;
        const stars = loadCompletedLevels();
        const completed = new Set(
          getCourseLessons(viewer)
            .filter((l) => (stars[l.levelNumber] ?? 0) > 0)
            .map((l) => `${l.skillId}/${l.id}`),
        );
        return recommendNext(
          { ...finished, ref: `${finished.skillId}/${finished.lessonId}` },
          buildCatalog(viewer),
          { completed },
        );
      },
      lessonForLevel: (n: number) => {
        const found = getLessonByLevel(n, hostRef.current.viewer);
        if (!found?.conceptKey) return undefined;
        return {
          lessonId: found.id,
          conceptKey: found.conceptKey,
          levelNumber: n,
          standards: found.standards,
          ageBand: found.ageBand,
        };
      },
    };
    const owner = getSkill(skillId);

    const learningContext: LearningContext | undefined =
      lesson && entry !== "preview"
        ? {
            skillId,
            activityId: activityRef.split("/")[1] ?? "unknown",
            lessonId: lesson.lessonId,
            conceptKey: lesson.conceptKey,
            levelNumber: level,
            standards: lesson.standards,
            ageBand: lesson.ageBand,
            practice: lesson.practice,
            ...(race ? { group: true } : {}),
          }
        : undefined;

    return createKodaSDK(
      skillId,
      host,
      { features: owner?.features ?? [], settings: owner?.settings ?? {} },
      learningContext,
    );
    // `snapshot` is read through a getter, so it does not need to re-bind the SDK.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    // Deliberately keyed on values, not object identity: everything mutable is
    // read through `hostRef`, so this must rebind only when the activity or the
    // lesson it is running actually changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    activityRef,
    theme,
    entry,
    level,
    lesson?.lessonId,
    lesson?.conceptKey,
    lesson?.practice,
    nextLesson?.levelNumber,
    nextLesson?.lessonNumber,
    nextLesson?.practice,
    nextLesson?.label,
    threeD?.levelNumber,
    pathComplete,
    Boolean(onGoHome),
    race?.seed,
  ]);

  if (!ownerLoaded && getSkill(ownerId)) {
    if (!skillLoadFailed(ownerId)) return <UIPageLoader label={translate("round.gettingReady")} />;
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center">
        <div className="max-w-sm space-y-4">
          <p className="text-ink font-bold">{translate("round.couldNotLoad")}</p>
          <UIButton onClick={() => void loadSkill(ownerId).catch(() => {})}>{translate("round.tryAgain")}</UIButton>
        </div>
      </div>
    );
  }

  if (waitingForVoice) return <UIPageLoader label={translate("round.gettingReady")} />;

  if (!activity) {
    /* A lesson the child cannot open (a draft skill, an old link, a resume card
       for a lesson since taken down) gets a way back, not a riddle. The
       reference is still shown while developing, where it is a config bug. */
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-center">
        <div className="max-w-sm space-y-4" data-testid="lesson-not-available">
          <div>
            <p className="text-ink font-bold">{translate("round.notAvailable")}</p>
            <p className="text-sm text-muted mt-1">{translate("round.notAvailableNote")}</p>
          </div>
          <UIButton onClick={onExit}>{translate("round.backToLessons")}</UIButton>
          {import.meta.env.DEV ? (
            <p className="text-xs text-muted">
              Nothing is registered for <code className="font-mono">{activityRef}</code>.
            </p>
          ) : null}
        </div>
      </div>
    );
  }

  const Component = activity.component as React.ComponentType<{
    params: unknown;
    level: number;
    koda: typeof koda;
    onComplete(result: SkillResult): void;
    lesson?: ActivityLesson;
  }>;

  /*
   * Every activity runs inside a boundary.
   *
   * Here rather than in each activity, for the same reason the round loop lives
   * in the kit: a skill that forgot would take the whole app down with it, and
   * the failure would look like the app breaking rather than one lesson doing
   * so. Keyed on the activity so leaving a crashed lesson and opening another
   * starts clean instead of inheriting the last one's error.
   */
  return (
    <RoundNextSlot.Provider value={roundNext}>
      <ActivityErrorBoundary key={activityRef} activityRef={activityRef} onExit={onExit}>
        <Component
          params={withRaceSeed({ ...(activity.defaultParams as object), ...(params ?? {}) }, race?.seed)}
          level={level}
          koda={koda}
          onComplete={onComplete}
          lesson={
            lesson && {
              id: lesson.lessonId,
              teachingBand,
              preK: (teachingBand === "early" && viewer.age === 5) ||
                (entry === "preview" && activityRef.startsWith("counting/") && !lesson.practice && !race),
              togetherSooner,
              conceptKey,
              loadGuidance,
              // The id is a poor title, but a visibly wrong one beats a blank bar.
              title: lesson.title ?? lesson.lessonId,
              concept: lesson.concept,
              levelNumber: level,
              lessonNumber: lesson.lessonNumber,
              totalLessons: lesson.totalLessons,
              practice: lesson.practice,
            }
          }
        />
      </ActivityErrorBoundary>
    </RoundNextSlot.Provider>
  );
};
