import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { ActivityProps, PrintedQuestion } from "../../types";
import {
  SkillRound, SPRING, composeHints, isPractice, modeAt, playCopy, stagger,
  useSkillRound, guideSetup, useGuide, type Pace, type PracticeSetup, type RoundQuestion,
  answerChoices,
} from "../../kit";
import { themeSystem } from "../../../lib/themeSystem";
import { DIFFERENCE, REMOVED_PART, WHOLE } from "../internal/data/subtractionPalette";
import { FRAME_CELL, SCENE } from "../internal/data/subtractionLayout";
import { speechRate, tagLabelsFrom } from "../internal/data/subtractionChrome";
import { useSubtractionTeaching } from "../internal/teaching";
import { pacedQuestion } from "../internal/pace";
import { usePracticeSetup } from "../internal/practice";
import { chime, refuse } from "../internal/data/subtractionSound";
import {
  differenceKey, drawDifference, numberWord, withoutRepeat, type Difference, type DifferenceSpec,
} from "../internal/data/subtractionNumbers";
import { ts } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

export type FrameMode = "five" | "ten" | "from_five" | "from_ten";

export interface FrameSetup extends PracticeSetup {
  mode?: FrameMode;
  minuendRange?: [number, number];
  subtrahendRange?: [number, number];
  differenceRange?: [number, number];
  questionsPerRound?: number;
}

export interface FrameTakeawayParams extends FrameSetup { question?: FrameSetup }

export interface FrameQuestion extends RoundQuestion {
  mode: FrameMode;
  size: 5 | 10;
  minuend: number;
  subtrahend: number;
  difference: number;
}

/**
 * Recall modes state the fact first.
 *
 * `five` and `ten` build the answer by taking counters out. `from_five` and
 * `from_ten` are the same apparatus asking a different question: the child says
 * what is left, and the frame then crosses the counters out to confirm it. Left
 * tappable they would be levels 11 and 12 again with the minuend pinned, which
 * is the master table's point in naming them "Recall".
 */
export const isRecall = (mode: FrameMode): boolean => mode === "from_five" || mode === "from_ten";

const DEFAULT_SPEC: Record<FrameMode, DifferenceSpec> = {
  five: { minuendRange: [2, 5], subtrahendRange: [1, 4] },
  ten: { minuendRange: [3, 10], subtrahendRange: [1, 9] },
  from_five: { minuendRange: [5, 5], subtrahendRange: [1, 5] },
  from_ten: { minuendRange: [10, 10], subtrahendRange: [1, 10] },
};

const declared = (setup: FrameSetup): DifferenceSpec => {
  const out: DifferenceSpec = {};
  if (setup.minuendRange) out.minuendRange = setup.minuendRange;
  if (setup.subtrahendRange) out.subtrahendRange = setup.subtrahendRange;
  if (setup.differenceRange) out.differenceRange = setup.differenceRange;
  return out;
};

export const specFor = (mode: FrameMode, setup: FrameSetup): DifferenceSpec => {
  const spec = { ...DEFAULT_SPEC[mode], ...declared(setup) };
  if (mode === "from_five") spec.minuendRange = [5, 5];
  if (mode === "from_ten") spec.minuendRange = [10, 10];
  return spec;
};

export const buildQuestion = (setup: FrameSetup, index: number, seen: Set<string>): FrameQuestion => {
  const mode = modeAt<FrameMode>(setup, index, "ten");
  const value = withoutRepeat<Difference>(() => drawDifference(specFor(mode, setup)), differenceKey, seen);
  return {
    id: `q${index}-${Date.now().toString(36)}`, taskKind: `subtract_frame_${mode}`,
    mode, size: mode === "five" || mode === "from_five" ? 5 : 10,
    ...value, expected: String(value.difference), itemCount: value.minuend,
  };
};

export const promptFor = (q: FrameQuestion, template?: string): string => {
  const filled = template?.replaceAll("{a}", String(q.minuend)).replaceAll("{b}", String(q.subtrahend)).replaceAll("{difference}", String(q.difference));
  if (filled) return filled;
  return isRecall(q.mode)
    ? ts("frame.promptRecall", { a: q.minuend, b: q.subtrahend })
    : ts("frame.prompt", { b: q.subtrahend, size: q.size });
};

export const printedFor = (q: FrameQuestion): PrintedQuestion => ({
  // A recall question that opens with "cross out five counters" is a counting
  // question again, so on paper the fact comes first and the frame checks it.
  text: isRecall(q.mode)
    ? `${q.minuend} − ${q.subtrahend} =`
    : ts("frame.printed", { a: q.minuend, b: q.subtrahend }),
  answer: String(q.difference),
});

export const methodFor = (q: FrameQuestion): string[] => isRecall(q.mode) ? [
  ts("frame.methodRecall1", { a: q.minuend }),
  ts("frame.methodRecall2", { b: q.subtrahend }),
  ts("frame.methodRecall3", { size: q.size }),
] : [
  ts("frame.method1", { a: q.minuend, size: q.size }),
  ts("frame.method2", { b: q.subtrahend }),
  ts("frame.method3"),
];

export function frameHints(q: FrameQuestion, state: { removed: number; kidTip?: string }): string[] {
  if (isRecall(q.mode)) return composeHints(
    state.kidTip ?? ts("frame.hintRecallTip", { a: q.minuend }),
    ts("frame.hintHolds", { a: q.minuend, b: q.subtrahend }),
    ts("frame.hintPartners", { b: q.subtrahend, difference: q.difference, a: q.minuend }),
  );
  const left = q.subtrahend - state.removed;
  return composeHints(
    state.kidTip ?? ts("frame.hintTip"),
    state.removed === 0
      ? ts("frame.hintStart", { a: q.minuend, b: q.subtrahend })
      : ts("frame.hintMore", { removed: state.removed, left }),
    ts("frame.hintLeaves", { a: q.minuend, b: q.subtrahend, difference: q.difference }),
  );
}

export const figureFor = (q: FrameQuestion): React.ReactNode => {
  const rows = q.size === 5 ? 1 : 2;
  const cell = 26;
  return <svg viewBox={`0 0 ${5 * cell + 2} ${rows * cell + 2}`} width={5 * cell + 2} height={rows * cell + 2}
    role="img" aria-label={isRecall(q.mode)
      ? ts("frame.figureRecall", { size: q.size, a: q.minuend, b: q.subtrahend })
      : ts("frame.figure", { size: q.size, a: q.minuend, b: q.subtrahend })} className="text-slate-900">
    <g stroke="currentColor" strokeWidth="1.5" fill="none">
      {Array.from({ length: q.size }, (_, i) => <rect key={i} x={(i % 5) * cell + 1} y={Math.floor(i / 5) * cell + 1} width={cell} height={cell} />)}
    </g>
    {Array.from({ length: q.minuend }, (_, i) => <circle key={i} cx={(i % 5) * cell + 1 + cell / 2} cy={Math.floor(i / 5) * cell + 1 + cell / 2} r={cell / 3} fill="currentColor" />)}
  </svg>;
};

/** Four near misses, ordered by the question so they cannot be learned by position. */
const choicesFor = (answer: number, seed: string): number[] => answerChoices(answer, seed);

export const FrameTakeaway: React.FC<ActivityProps<FrameTakeawayParams>> = ({ params, koda, onComplete, lesson }) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup = usePracticeSetup<FrameSetup>({ ...params, ...params.question });
  const totalQuestions = setup.questionsPerRound ?? 5;
  const practising = isPractice(setup);
  const copy = playCopy(params);
  const seen = useRef(new Set<string>());
  const [removed, setRemoved] = useState<number[]>([]);
  const [nextStep, setNextStep] = useState<{ kind: string; kidMessage: string }>();
  const round = useSkillRound({
    koda, resumable: practising, totalQuestions, levelNumber: lesson?.levelNumber ?? 11,
    intro: practising ? undefined : copy.audioPrompt,
    nextQuestion: useCallback((index: number, pace?: Pace) =>
      pacedQuestion(setup, pace, seen.current, (used) => buildQuestion(setup, index, used)), [params, setup]),
    onComplete: (result) => { void koda.progress.nextStep().then(setNextStep); onComplete(result); },
  });
  const q = round.question as FrameQuestion;
  const recall = isRecall(q.mode);

  useEffect(() => { setRemoved([]); }, [q.id]);

  /*
   * Put the work back the way this question started.
   *
   * The same lines the effect above runs when a new question arrives, called
   * from a button instead. A wrong answer keeps the child on the same question,
   * and without this the board they got wrong is still in front of them with no
   * way back except undoing every move by hand.
   */
  const restart = (): void => {
    setRemoved([]);
  };


  const speaks = !practising && koda.config.isEnabled("audio_speech", true);
  const badges = koda.config.isEnabled("counting_badges", true);
  const showsDifference = koda.config.isEnabled("running_difference_badge", true);
  const scaffold = koda.config.isEnabled("strategy_scaffold", true);
  const take = (i: number) => {
    if (removed.includes(i) || round.feedback) return;
    if (removed.length >= q.subtrahend) { refuse(koda); return; }
    setRemoved((current) => [...current, i]);
    chime(koda, "moved");
    koda.haptics.tap();
    if (speaks) void koda.speech.say(numberWord(removed.length + 1), speechRate(koda));
  };
  const putBackLast = () => {
    setRemoved((items) => items.slice(0, -1));
    chime(koda, "undone");
    koda.haptics.tap();
  };
  const choose = (value: number) => {
    const correct = value === q.difference;
    // The frame answers back only when the fact is right. Crossing the counters
    // out after a miss would show the child the answer they are still finding.
    if (recall && correct) setRemoved(Array.from({ length: q.subtrahend }, (_, i) => i));
    chime(koda, correct ? "right" : "wrong");
    if (correct) koda.haptics.success(); else koda.haptics.tap();
    round.submit({ correct, given: String(value), expected: q.expected, errorKind: correct ? undefined : "miscounted_items",
      title: correct ? ts("frame.rightTitle") : ts("frame.wrongTitle"),
      message: practising ? undefined : correct ? ts("aMinusBIs", { a: q.minuend, b: q.subtrahend, difference: q.difference }) : teaching.retry });
  };
  const ready = removed.length === q.subtrahend;
  const prompt = promptFor(q, copy.prompts?.default);

  const teaching = useSubtractionTeaching({
    mode: q.mode, values: [q.minuend, q.subtrahend],
    questionId: q.id, practising, koda, useSupport: round.useSupport, kidTip: copy.kidTip, onReturn: restart,
  });

  /*
   * The coach: the same ladder, offered rather than waited for.
   *
   * `hints` is built once and handed to both — the Hint button shows it and
   * the coach raises it — so a child meets one set of words however the help
   * arrived. The switch decides whether it steps in by itself, never what the
   * help looks like.
   */
  const hints = practising ? [] : frameHints(q, { removed: removed.length, kidTip: copy.kidTip });
  const guideCfg = guideSetup(params);
  const guided =
    !practising && (guideCfg.enabled ?? false) && koda.config.isEnabled("guide_coach", true);
  const guide = useGuide({
    koda,
    hintPopup: true,
    enabled: guided,
    setup: guideCfg,
    questionId: q.id,
    rungs: teaching.rungs(hints, round.attempt),
    /* The next counter to take out — the first one still in the frame.
       Taking them in order is what keeps the five-and-some pattern readable,
       which is the whole reason the frame is a frame. */
    target: q.minuend - removed.length > q.minuend - q.subtrahend
      ? Array.from({ length: q.minuend }, (_, i) => i).find((i) => !removed.includes(i)) ?? -1
      : -1,
    progress: removed.length,
    done: false,
    paused: Boolean(round.feedback || round.score || teaching.walkthrough),
    useSupport: round.useSupport,
  });

  return <SkillRound koda={koda} lesson={lesson} fallbackTitle={ts("frame.title")} round={round}
    totalQuestions={totalQuestions} prompt={prompt} iconName="boxes" iconTone="purple"
    tagLabels={tagLabelsFrom(koda)}
    hints={hints}
    guide={practising ? undefined : guide}
    guideMethod={copy.stepByStep}
    guideExample={teaching.example}
    retryVisual={teaching.retryVisual}
    together={teaching.together}
    onStartOver={
      !round.feedback && !teaching.walkthrough && (removed.length > 0) ? restart : undefined
    }
    onExit={koda.ui.exit} recommendation={nextStep}
    onReadAloud={practising ? undefined : () => { round.useSupport("audio_replay"); void koda.speech.say(prompt, speechRate(koda)); }}>
    {teaching.walkthrough || <div className="space-y-4">
      <div className={`${SCENE} p-4 sm:p-6 min-h-[230px] flex flex-col items-center justify-center gap-4`}>
        <div className={`grid grid-cols-5 gap-1.5 sm:gap-2 w-full max-w-[430px] ${q.size === 5 ? "grid-rows-1" : "grid-rows-2"}`}
          role={recall ? "img" : undefined}
          aria-label={recall
            ? removed.length
              ? ts("frame.holdingCrossed", { size: q.size, a: q.minuend, crossed: removed.length })
              : ts("frame.holding", { size: q.size, a: q.minuend })
            : undefined}>
          {Array.from({ length: q.size }, (_, i) => {
            const filled = i < q.minuend;
            const gone = removed.includes(i);
            const interactive = filled && !round.feedback && !recall;
            const cell = `${FRAME_CELL} relative rounded-2xl border-2 flex items-center justify-center ${gone ? `${REMOVED_PART.soft} ${REMOVED_PART.border}` : filled ? `${WHOLE.soft} ${WHOLE.border}` : "bg-surface/70 border-line"}`;
            const enter = { initial: { opacity: 0, scale: 0.7 }, animate: { opacity: 1, scale: 1 }, transition: { ...SPRING.enter, delay: stagger(i) } };
            const contents = <>
              {filled && <span className={`relative block w-2/3 aspect-square rounded-full ${gone ? "bg-rose-300/35 translate-y-1 after:absolute after:left-0 after:right-0 after:top-1/2 after:h-1 after:-rotate-12 after:bg-rose-600" : `${WHOLE.solid} shadow-lg`}`} />}
              {gone && badges && <span className="absolute -top-2 -right-1 w-7 h-7 rounded-full bg-rose-600 text-white text-sm font-black flex items-center justify-center">{removed.indexOf(i) + 1}</span>}
            </>;
            // Nothing in a recall frame is tappable, so nothing in it is a
            // button: the grid reads as the one picture it is.
            return recall
              ? <motion.div key={i} className={cell} {...enter}>{contents}</motion.div>
              : <motion.button key={i} type="button" onClick={interactive ? () => take(i) : undefined} disabled={!interactive}
                /* The glow is nothing to a screen reader, so the space the
                   coach points at says so in words. */
                aria-label={ts(guide.target === i ? "frame.spaceNext" : "frame.space", {
                  n: i + 1,
                  state: ts(gone ? "frame.stateRemoved" : filled ? "frame.stateFilled" : "frame.stateEmpty"),
                })}
                className={`${cell} ${
                  guide.target === i ? "ring-4 ring-indigo-500 animate-pulse rounded-2xl" : ""
                }`} {...enter}>{contents}</motion.button>;
          })}
        </div>
        {showsDifference && removed.length > 0 && <div aria-live="polite" className={`text-4xl font-black tabular-nums ${DIFFERENCE.text}`}>{ready && round.feedback?.status !== "correct" ? "?" : q.minuend - removed.length}<span className="ml-2 text-xs uppercase text-ink/50">{ts("frame.remain")}</span></div>}
        {scaffold && !practising && <div className="text-sm font-bold text-ink/60">{recall
          ? removed.length > 0
            ? ts("frame.helpMake", { b: q.subtrahend, difference: q.difference, a: q.minuend })
            : ts("frame.helpMemory")
          : ready ? ts("countLeft") : ts("frame.helpTakeOut", { left: Math.max(0, q.subtrahend - removed.length) })}</div>}
      </div>
      {!recall && removed.length > 0 && !round.feedback && <div className="flex justify-center"><button type="button" onClick={putBackLast} className={themeSystem.button("ghost", "sm")}>{ts("frame.putBack")}</button></div>}
      {(recall || ready) && <div className="flex flex-wrap justify-center gap-2.5">{choicesFor(q.difference, q.id).map((value) => <button key={value} type="button" onClick={() => choose(value)} disabled={Boolean(round.feedback)} className={themeSystem.button("secondary", "choice")}>{value}</button>)}</div>}
    </div>}
  </SkillRound>;
};
