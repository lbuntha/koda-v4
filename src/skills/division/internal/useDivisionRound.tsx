import React, { useCallback, useEffect, useMemo } from "react";
import type { ActivityProps } from "../../types";
import {
  SkillRound,
  guideSetup,
  isPractice,
  playCopy,
  useGuide,
  useSkillRound,
  type Pace,
  type PracticeSetup,
} from "../../kit";
import { useT } from "../../../lib/i18n";
import { refuse, tap, verdict } from "./data/divisionSound";
import { td } from "./i18n";
import { pacedQuestion, useDivisionTeaching, usePracticeSetup, type DivisionQuestion } from "./teaching";

type Setup = PracticeSetup & { questionsPerRound?: number; seed?: string };
type Params<S> = S & { question?: S };

/** What one activity brings: its questions, its words and its board's state. */
export interface DivisionEngine<S, Q> {
  build(setup: S, index: number, seen: Set<string>): Q;
  hints(question: Q, kidTip?: string): string[];
  title: string;
  icon: Pick<React.ComponentProps<typeof SkillRound>, "iconName" | "iconTone">;
  /** What the speaker button reads: the story and the question. */
  spoken?(question: Q): string;
  /** Put the board back to how the question starts. */
  reset(question: Q): void;
  /** Clear only what was wrong after a miss. Leave out where nothing is typed. */
  clear?(question: Q): void;
  /** Which part of the board the coach lights, or -1. */
  light?(question: Q): number;
}

/**
 * One round of any division activity.
 *
 * All twelve teach, coach, score and read aloud in the same way, so that is
 * here once and an activity file holds only its questions and its board.
 */
export function useDivisionRound<S extends Setup, Q extends DivisionQuestion>(
  { params, koda, onComplete, lesson }: ActivityProps<Params<S>>, engine: DivisionEngine<S, Q>,
) {
  useT();
  const { build } = engine;
  const setup = usePracticeSetup(useMemo(() => ({ ...params, ...params.question, question: undefined }) as S, [params]));
  const practising = isPractice(setup);
  const total = setup.questionsPerRound ?? 5;
  const seen = useMemo(() => new Set<string>(), []);
  const round = useSkillRound({
    koda,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    intro: undefined,
    resumable: practising,
    nextQuestion: useCallback((index: number, pace?: Pace) =>
      pacedQuestion(setup, pace, seen, (used) => build(setup, index - 1, used)), [setup, seen, build]),
    onComplete,
  });
  const question = round.question as Q;
  const busy = Boolean(round.feedback);

  useEffect(() => { engine.reset(question); }, [question]);
  useEffect(() => {
    if (round.attempt > 1 && !busy) engine.clear?.(question);
  }, [round.attempt, busy, question]);

  const copy = playCopy(params);
  const hints = practising ? [] : engine.hints(question, copy.kidTip);
  const teaching = useDivisionTeaching({ question, koda, practising, useSupport: round.useSupport, kidTip: copy.kidTip });
  const guideCfg = guideSetup(params);
  const guide = useGuide({
    koda,
    enabled: !practising && (guideCfg.enabled ?? false) && koda.config.isEnabled("guide_coach", true),
    setup: guideCfg,
    questionId: question.id,
    hintPopup: true,
    rungs: teaching.rungs(hints, round.attempt),
    target: engine.light?.(question) ?? -1,
    progress: 0,
    done: false,
    paused: busy || Boolean(round.score) || Boolean(teaching.walkthrough),
    useSupport: round.useSupport,
  });

  const spoken = engine.spoken?.(question) ?? question.prompt ?? "";

  return {
    question,
    practising,
    busy,
    guide,
    move: () => tap(koda),
    refuse: () => refuse(koda),
    /** Score an answer. A miss gets the method back, never what was right. */
    judge(correct: boolean, given: string, message: string) {
      verdict(koda, correct);
      round.submit({
        correct, given, expected: question.expected,
        title: td(correct ? "yes" : "notYet"),
        message: correct ? message : practising ? undefined : teaching.retry,
      });
    },
    /** The board inside the lesson's frame, or the walk-through in its place. */
    frame: (board: React.ReactNode, changed = false) => (
      <SkillRound
        koda={koda}
        lesson={lesson}
        fallbackTitle={engine.title}
        round={round}
        totalQuestions={total}
        prompt={question.prompt ?? ""}
        onExit={() => koda.ui.exit()}
        hints={hints}
        guide={practising ? undefined : guide}
        guideMethod={copy.stepByStep}
        guideExample={teaching.example}
        retryVisual={teaching.retryVisual}
        together={teaching.together}
        onStartOver={changed && !busy && !teaching.walkthrough ? () => engine.reset(question) : undefined}
        {...engine.icon}
        tagLabels={{
          warmup: koda.config.get("warmupLabel", "") || undefined,
          activity: koda.config.get("activityLabel", "") || undefined,
          guided: koda.config.get("guidedLabel", "") || undefined,
          milestone: koda.config.get("milestoneLabel", "") || undefined,
        }}
        onReadAloud={practising || !koda.config.isEnabled("audio_speech", true) ? undefined : () => {
          round.useSupport("audio_replay");
          void koda.speech.say(spoken, { rate: koda.config.get("speechRate", 1) });
        }}
      >
        {teaching.walkthrough || <div className="mx-auto flex w-full max-w-xl flex-col gap-4">{board}</div>}
      </SkillRound>
    ),
  };
}
