import { ChildSettingsAPI } from "../../../lib/childSettings";
import React, { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { Box } from "lucide-react";
import { SPRING } from "../motion";
import type { ActivityLesson, KodaSDK } from "../../types";
import { UIAnswerFlash, UIKidMessage } from "../../../components/ui";
import { PracticeStepHeader, type StepTagLabels } from "./PracticeStepHeader";
import { SkillHint } from "./SkillHint";
import { SkillGuide, type WorkedExample } from "./SkillGuide";
import { PracticeRoundCompleteModal, type RoundResultsView } from "./RoundCompleteModal";
import { SkillRoundTopBar, type SkillVoiceContext } from "./SkillRoundTopBar";
import { retryMessage } from "../teaching";
import { withoutPracticeLabel } from "../practice";
import type { RoundController } from "../round/useSkillRound";
import { TeachingPrompt } from "./TeachingPrompt";
import { coachMode, isGuideQuiet, type GuideController } from "../round/useGuide";
import { useT } from "../../../lib/i18n";
import { useMusicScene } from "../../../lib/music";
import { offersTogether } from "../round/useTogether";
import { getConceptMastery, meterAfter, type ConceptMastery } from "../../../lib/learning/mastery";

/**
 * How long a correct answer's praise stays up before the round moves on.
 *
 * Matched to the recorded praise clips, which run 1.7–2.1 seconds: advancing
 * sooner cuts the voice off mid-sentence, which is the same mistake as
 * congratulating a child over the last number they counted.
 */
const PRAISE_MS = 2300;

/** One round is on screen at a time, so the panel can have a fixed name. */
const HINT_PANEL_ID = "skill-round-hint";

export interface SkillRoundProps {
  /** Non-scored interactions such as a piece that does not fit. */
  placementMisses?: number;
  koda: KodaSDK;
  /** Which lesson is running, for the bar and the completion modal. */
  lesson?: ActivityLesson;
  /** Fallback name when a mount supplied no lesson. */
  fallbackTitle: string;
  round: RoundController;
  totalQuestions: number;
  /** The question, in words. Read aloud and shown in the step header. */
  prompt: string;
  /** Reserve space for a directly manipulated board, retaining named help controls. */
  compactPrompt?: boolean;
  onExit(): void;
  /** Read the question aloud. Omitted hides the button — see the header. */
  onReadAloud?(): void;
  /**
   * This question's hint ladder, gentlest first — usually built with
   * `composeHints`. Empty (or omitted) takes the Hint button off the header.
   *
   * Rebuilt on every render on purpose: a hint that describes what the child
   * has already done — "you have filled four of the ten" — has to be read off
   * live state, not off the question. Which rung is showing lives on
   * `round.hint`, so a skill supplies the words and nothing else.
   */
  hints?: string[];
  /**
   * A coach, for a skill that mounts one. Absent leaves everything as it was.
   *
   * With it, the Hint button and the offered cue stop being two systems: the
   * button opens *this*, the panel below is the bubble rather than the hint
   * card, and `hints` is what both read from. Opt-in precisely because this is
   * shared chrome — a skill that passes nothing keeps `SkillHint`, the pulled
   * ladder and the wording it has today, unchanged.
   */
  guide?: GuideController;
  /** Pages behind the cue — the lesson's `stepByStep`. With `guide` only. */
  guideMethod?: string[];
  guideExample?: WorkedExample;
  retryVisual?: React.ReactNode;
  /**
   * "Let's do it together" (`useTogether`). When given, a second wrong answer
   * on one question offers it as the card's main button, with "Try again
   * myself" beneath. Leave it out in practice.
   */
  together?: { label?: string; start(): void };
  /** What the child is answering. The only part a skill draws itself. */
  children: React.ReactNode;
  /**
   * Draw the right / try-again moment yourself (a 3D place shows it in its
   * scene). Gets exactly what the standard flash would show, buttons
   * included; return null to fall back to the standard flash.
   */
  feedbackView?: (view: RoundFeedbackView) => React.ReactNode | null;
  /** How long a right answer stays (ms), when it says something worth reading. Next always goes on at once. */
  praiseMs?: number;
  /**
   * Draw the top of the results card (Koda and the stars) yourself, e.g. in 3D.
   * The card keeps its words, numbers and buttons. `flat` is the standard
   * picture, for a device that cannot draw yours.
   */
  resultsScene?: (view: RoundResultsView) => React.ReactNode;
  iconName?: string;
  iconTone?: string;
  voice?: SkillVoiceContext;
  tagLabels?: Partial<StepTagLabels>;
  contextTag?: React.ReactNode | null;
  /** Extra controls for the bar. Rarely needed. */
  extras?: React.ReactNode;
  /**
   * Put the work back the way the question started it, or undefined.
   *
   * Every engine where a child builds something owes them this. Without it a
   * wrong answer leaves the strip shaded, the board grouped or the marker
   * placed exactly as it was, "Try again" returns to the same question, and the
   * only route back to a clean start is undoing each move by hand — which a
   * child who is already stuck will not manage. Reported from a real session.
   *
   * Supply it only while there is something to undo: a button that resets
   * nothing is one more thing on the screen to read.
   */
  onStartOver?(): void;
  /**
   * A word about a move that was not allowed, or null.
   *
   * Shown in the same strip as the answer feedback, because it is the same
   * kind of thing — Koda saying something to the child — and a message that
   * appeared somewhere else would read as a different kind of event. Feedback
   * wins if both are somehow set: an answer has been given, so "you have not
   * finished" is no longer true.
   */
  nudge?: string | null;
  /** What the log advises next, shown on the completion modal. */
  recommendation?: { kind: string; kidMessage: string };
  onNextLevel?(): void;
  onPracticeAgain?(): void;
}

/**
 * Everything around a question.
 *
 * The bar, the step header, the feedback message and the completion modal are
 * the same in every skill, so a skill should not be assembling them — it should
 * hand over what is being asked and draw the part a child touches. Before this,
 * each skill wired all four itself, which is how one ended up with a bespoke
 * top bar and a non-standard feedback message.
 */
/** The answer moment, as SkillRound would show it: words, tone and what the buttons do. */
export interface RoundFeedbackView {
  key: string;
  tone: "correct" | "tryAgain";
  title: string;
  message?: string;
  actionLabel: string;
  onAction(): void;
  example?: { label: string; onClick(): void };
  secondary?: { label: string; onClick(): void };
}

export const SkillRound: React.FC<SkillRoundProps> = ({
  koda,
  lesson,
  fallbackTitle,
  round,
  totalQuestions,
  prompt,
  compactPrompt,
  onExit,
  onReadAloud,
  hints = [],
  placementMisses = 0,
  guide,
  guideMethod,
  guideExample,
  retryVisual,
  together,
  children,
  iconName,
  iconTone,
  tagLabels,
  contextTag,
  extras,
  feedbackView,
  praiseMs = PRAISE_MS,
  resultsScene,
  onStartOver,
  nudge,
  recommendation,
  onNextLevel,
  onPracticeAgain,
}) => {
  const { t } = useT();
  /*
   * What the bar calls this lesson.
   *
   * A practice lesson is titled "Practice: Number Bonds" and its concept line
   * reads "Practice Without Help", which is right in a list of sixty lessons
   * and wrong here: this screen *is* the practice, so the word was printed
   * twice above a question about number bonds and told the child nothing either
   * time. The technique is what they came for, so the technique is what stays.
   */
  const named = lesson?.title ?? fallbackTitle;
  const title = lesson?.practice ? withoutPracticeLabel(named) : named;
  const subtitle =
    lesson?.concept && lesson.practice ? withoutPracticeLabel(lesson.concept) : lesson?.concept;
  const levelNumber = lesson?.levelNumber ?? 1;
  const lessonNumber = lesson?.lessonNumber ?? levelNumber;
  const nextLesson = koda.ui.nextLesson;

  /* Practice is quiet unless a parent allows music in it. */
  useMusicScene(lesson?.practice ? "practice" : null);

  /*
   * Whether the step is framed as warm-up / challenge / milestone.
   *
   * Read here rather than in each activity, because in the activities it was
   * read by one skill and forgotten by the other: addition checked it twelve
   * times over and counting never did, so the same switch worked in one lesson
   * and was decorative in the next. A skill still overrides the tag itself by
   * passing one; the switch only ever takes it away.
   */
  const showsStepTag = koda.config.isEnabled("step_context_tags", true);

  /*
   * What a family has renamed the framing chips to — read here, like the switch
   * above and for the same reason.
   *
   * Four skills each kept their own `tagLabelsFrom`, identical to the line; the
   * skills that never wrote one simply ignored the setting. Counting is the
   * case that shows what that costs: it declares all four labels in its Skill
   * Manager, shows the chips, and read none of them — so a parent could rename
   * "Warm-up Exercise", watch nothing happen, and have no way to tell that from
   * a bug.
   *
   * A skill that passes its own still wins, so nothing that was already wired
   * changes. Blank means "no opinion" and falls through to the kit's default;
   * passing an empty string would replace the chip with nothing.
   */
  const labels: Partial<StepTagLabels> = tagLabels ?? {
    warmup: koda.config.get("warmupLabel", "") || undefined,
    activity: koda.config.get("activityLabel", "") || undefined,
    guided: koda.config.get("guidedLabel", "") || undefined,
    milestone: koda.config.get("milestoneLabel", "") || undefined,
  };

  const band = lesson?.practice ? undefined : lesson?.teachingBand;
  React.useSyncExternalStore(ChildSettingsAPI.subscribe, ChildSettingsAPI.version);
  const coaching = !lesson?.practice && ChildSettingsAPI.current().aiHelpEnabled &&
    koda.config.isEnabled("guide_coach", true) && !isGuideQuiet(koda.skillId);
  const misses = Math.max(round.attempt - 1, placementMisses);
  const [request, setRequest] = React.useState<{ key: string; open: boolean } | null>(null);
  const questionKey = JSON.stringify([lesson?.id, round.index, round.question.id, misses]);
  const requested = request?.key === questionKey && request.open;
  const dismissed = request?.key === questionKey && !request.open;
  const ask = lesson?.loadGuidance ? () => setRequest({ key: questionKey, open: !requested })
    : guide?.rungs ? guide.ask : hints.length ? round.hint.toggle : undefined;

  /*
   * Move on by itself after a right answer.
   *
   * Read from `round.feedback` rather than fired at the call site so every skill
   * behaves the same way — an activity that forgot to schedule it would strand
   * the child on a feedback panel with no button, since the button is now shown
   * only for a wrong answer.
   */
  const advanceRef = useRef(round.advance);
  advanceRef.current = round.advance;
  const feedback = round.feedback;
  const correctFeedback = feedback?.status === "correct";
  const feedbackMessage = feedback?.status === "incorrect"
    ? retryMessage(band, round.attempt, feedback.message, lesson?.practice ? [] : hints,
        band ? t(`round.teaching.${band}.retry`) : undefined)
    : feedback?.message;
  const exampleAfterRetry = useRef<string | null>(null);
  /* The second miss on one question (attempt is 3 once two have been missed). */
  // "Learn together" is a standard switch: an operator can turn it off per skill.
  const offersTogetherNow = feedback?.status === "incorrect" && Boolean(together)
    && koda.config.isEnabled("learn_together", true)
    && offersTogether(round.attempt, Boolean(lesson?.practice), lesson?.togetherSooner);
  const offersRetryExample = feedback?.status === "incorrect" && !lesson?.practice
    && guide?.hintPopup && guide.rungs > 0 && guideExample;

  useEffect(() => {
    if (feedback || exampleAfterRetry.current === null) return;
    const questionId = exampleAfterRetry.current;
    exampleAfterRetry.current = null;
    // The guide is paused until the wrong-answer flash has closed.
    if (round.question.id === questionId && !guide?.exampleOpen) guide?.ask();
  }, [feedback, guide, round.question.id]);

  useEffect(() => {
    if (!correctFeedback) return;
    // Tunable through the SDK, like every other timing a lesson may want to
    // adjust — and so a test can set it to 0 rather than spending two real
    // seconds per question watching an animation it does not assert on.
    const wait = koda.config.get("praiseMs", praiseMs);
    if (wait <= 0) {
      advanceRef.current();
      return;
    }
    const timer = window.setTimeout(() => advanceRef.current(), wait);
    return () => window.clearTimeout(timer);
  }, [correctFeedback, round.index, koda, praiseMs]);

  /*
   * Where this round left the learner — streak, today's count.
   *
   * Read once the round is scored rather than on mount, because the round is
   * what changes it: the host records the practice as it hears the
   * result, so a snapshot taken at the start would show the streak the child had
   * *before* the round that extended it, and congratulate them on yesterday.
   *
   * Undefined until it arrives, and the modal draws a complete screen without
   * it — a preview with telemetry off is not shown a broken streak.
   */
  const [standing, setStanding] = React.useState<
    | {
        streakDays: number;
        cadence?: "daily" | "weekly";
        dailySolved: number;
        dailyGoal: number;
      }
    | undefined
  >();

  const scored = Boolean(round.score);
  /*
   * The concept as it stood when the lesson opened, so the finish card can show
   * the bar filling from there. Read once; the log moves as the child answers.
   */
  const conceptKey = lesson?.conceptKey;
  const [masteryBefore] = React.useState<ConceptMastery | undefined>(() =>
    conceptKey ? getConceptMastery(conceptKey) : undefined);
  const mastery = React.useMemo(() => {
    if (!round.score || !conceptKey) return undefined;
    const meter = meterAfter(masteryBefore, getConceptMastery(conceptKey));
    return meter.value > 0 ? { ...meter, label: lesson?.concept } : undefined;
  }, [round.score, conceptKey, masteryBefore, lesson?.concept]);
  useEffect(() => {
    if (!scored) {
      setStanding(undefined);
      return;
    }
    let live = true;
    void koda.progress
      .snapshot()
      .then((snap) => {
        if (!live) return;
        setStanding({
          streakDays: snap.streakDays,
          cadence: snap.streakCadence,
          dailySolved: snap.dailySolved,
          dailyGoal: snap.dailyGoal,
        });
      })
      // A host that cannot answer leaves the screen as it was before this
      // existed. Nothing a child sees may depend on a figure arriving.
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [scored, koda]);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <SkillRoundTopBar
        koda={koda}
        title={title}
        subtitle={subtitle}
        levelNumber={lesson ? lessonNumber : undefined}
        iconName={iconName}
        iconTone={iconTone}
        questionIndex={round.index}
        totalQuestions={totalQuestions}
        onExit={onExit}
        onHelp={coaching && !round.feedback && !scored && !nudge && !guide?.open && !guide?.exampleOpen && !round.hint.open ? ask : undefined}
        extras={extras}
        scored={scored}
      />

      <main className={compactPrompt
        ? "flex-1 p-3 flex flex-col justify-center max-w-4xl mx-auto w-full"
        : "flex-1 p-3 sm:p-6 pb-32 flex flex-col justify-center max-w-4xl mx-auto w-full"}>
        {/*
          * No card around the question.
          *
          * The round already sits on its own full-bleed screen, so wrapping it
          * in a translucent panel drew a box whose only content was another box
          * — the play scene — and boxes inside boxes is most of what makes a
          * screen feel busy. The activity is the page; it does not need framing.
          */}
        <div className={compactPrompt ? "space-y-2" : "space-y-5"}>
          <PracticeStepHeader
            compact={compactPrompt}
            teachingBand={band}
            stepNumber={round.index}
            totalSteps={totalQuestions}
            title={prompt}
            /* One button, one ladder. With a coach mounted the button shows
               and hides *it*, so a child never meets two kinds of help with
               two sets of words; without one, this is the hint panel exactly
               as every other skill has it. */
            showTip={guide?.hintPopup ? Boolean(guide.exampleOpen) : guide ? guide.open : round.hint.open}
            onToggleTip={guide ? guide.ask : round.hint.toggle}
            hintCount={guide ? guide.rungs : hints.length}
            hintPanelId={HINT_PANEL_ID}
            hintPopup={guide?.hintPopup}
            onReadAloud={onReadAloud}
            levelNumber={lessonNumber}
            contextTag={showsStepTag ? contextTag : null}
            tagLabels={labels}
          />
          {/* Above the play area, under the question it is a hint about. A
              child looking for help looks where the question is, and a panel
              below the scene would be off-screen on a phone exactly when it is
              wanted. */}
          {guide ? (
            <SkillGuide
              cue={guide.cue}
              method={guideMethod}
              onDismiss={guide.dismiss}
              example={guideExample}
              onClosePopup={guide.exampleOpen ? () => {
                koda.speech.stop();
                guide.ask();
              } : undefined}
              onReadExample={koda.config.isEnabled("audio_speech", true) ? (text) => {
                void koda.speech.say(text, { rate: koda.config.get("speechRate", 1.0) }).catch(() => {});
              } : undefined}
              id={HINT_PANEL_ID}
            />
          ) : (
            <SkillHint koda={koda} hints={hints} hint={round.hint} id={HINT_PANEL_ID} />
          )}
          {lesson?.loadGuidance && coaching && !dismissed && (requested || misses > 0 || round.followUp) && (
            <TeachingPrompt key={lesson.id} load={lesson.loadGuidance} round={round} hints={hints}
              requested={requested} fallback={prompt || title} onDismiss={() => setRequest({ key: questionKey, open: false })}
              onRequestOnly={!requested && coachMode(koda.config.get("coachMode", "ladder")) === "once"}
              misses={misses}
              paused={round.hint.open || !!guide?.open || !!guide?.exampleOpen || !!nudge} />
          )}
          {koda.ui.playIn3D && !round.feedback && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={koda.ui.playIn3D}
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-violet-600 px-4 text-sm font-bold text-white shadow-md active:scale-[0.98]"
              >
                <Box className="h-4 w-4" aria-hidden />
                {t("round.playIn3D")}
              </button>
            </div>
          )}
          {children}
          {/* Under the work, because it is about the work. Quiet on purpose —
              starting over is a normal move, not a failure, and it should not
              compete with the answer buttons above it. */}
          {onStartOver && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={onStartOver}
                className="min-h-11 rounded-2xl px-4 py-2 text-sm font-semibold text-muted underline decoration-line underline-offset-4 hover:text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                {t("round.startOver")}
              </button>
            </div>
          )}
        </div>
      </main>

      {/* `bg-surface` on the strip below, which is what `MainLayout`'s column
          paints the page — not `bg-canvas`. The two differ by a shade (#FFFFFF
          against #F8FAFC), so the sticky strip drew a second, greyer background
          in a band around the message card and the feedback read as two stacked
          panels rather than one. Opaque, so the blur it carried has nothing left
          to do. */}
      {/*
        * One strip along the bottom, for anything Koda says about this question.
        *
        * A refusal used to be drawn by each activity, inline, as a bare line of
        * text in the middle of the screen — unthemed, in a different place from
        * every other message, and above the fold only by luck. It belongs here,
        * in the same strip and the same component as the feedback, so a child
        * learns one place to look. The safe-area padding is why this matters
        * most on a phone: the strip already sits clear of the home indicator.
        */}
      {!round.feedback && nudge && (
        <motion.div
          initial={{ y: 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={SPRING.enter}
          className="sticky bottom-0 left-0 right-0 z-30 p-3 sm:p-4 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-[calc(1rem+env(safe-area-inset-bottom))] bg-surface"
        >
          <UIKidMessage tone="nudge" title={t("round.notYet")} message={nudge} />
        </motion.div>
      )}

      {/* The verdict flashes into the middle of the screen, where the child
          is already looking. A right answer still moves on by itself and
          still offers the button: a child who wants to go *now* has
          something to tap, and one who waits is not stalled. */}
      {feedback && (() => {
        const persisted = misses > 0 || feedback.assisted;
        const reaction = correctFeedback
          ? persisted ? "cheer" : "nod"
          : misses > 1 ? "guide" : "think";
        const view: RoundFeedbackView = {
          key: `${round.question.id}-${feedback.status}-${feedback.title}`,
          tone: correctFeedback ? "correct" : "tryAgain",
          title: feedback.title,
          message: feedbackMessage,
          ...(offersTogetherNow ? {
            actionLabel: together!.label ?? t("round.together.label"),
            onAction: () => {
              round.advance();
              together!.start();
            },
            secondary: { label: t("round.together.myself"), onClick: round.advance },
          } : {
            actionLabel: correctFeedback ? t("studio.next") : t("studio.tryAgain"),
            onAction: round.advance,
          }),
          example: offersRetryExample && !offersTogetherNow ? {
            label: t("round.example.title"),
            onClick: () => {
              exampleAfterRetry.current = round.question.id;
              round.advance();
            },
          } : undefined,
        };
        const own = feedbackView?.(view);
        if (own) return own;
        return (
          <UIAnswerFlash
            key={`${feedback.status}-${feedback.title}`}
            tone={view.tone}
            reaction={reaction}
            title={view.title}
            message={view.message}
            retryVisual={correctFeedback ? undefined : retryVisual}
            actionLabel={view.actionLabel}
            onAction={view.onAction}
            exampleAction={view.example}
            secondaryAction={view.secondary}
          />
        );
      })()}

      {round.score && (
        <PracticeRoundCompleteModal
          teachingBand={band}
          scene={resultsScene}
          levelNumber={lessonNumber}
          levelTitle={title}
          totalLessons={lesson?.totalLessons}
          stars={round.score.stars}
          coinsEarned={round.score.coinsEarned}
          perfect={round.score.perfect}
          standing={standing}
          nextLevelNumber={nextLesson?.lessonNumber}
          nextIsPractice={nextLesson?.practice ?? false}
          nextLessonLabel={nextLesson?.label}
          pathComplete={koda.ui.pathComplete}
          practiceRound={lesson?.practice ?? false}
          recommendation={recommendation}
          challenge={round.score.challenge}
          mastery={mastery}
          onNextLevel={onNextLevel ?? nextLesson?.open ?? onExit}
          onPracticeAgain={onPracticeAgain ?? round.restart}
          onBackToLessons={onExit}
          /* Null where the host has no home screen, and the modal then draws
             only the lesson-list door. */
          onGoHome={koda.ui.goHome ?? undefined}
        />
      )}
    </div>
  );
};
