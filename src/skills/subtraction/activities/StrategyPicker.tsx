import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { ActivityProps, PrintedQuestion } from "../../types";
import {
  SkillRound, SPRING, composeHints, isPractice, modeAt, playCopy,
  useSkillRound, guideSetup, useGuide, type Pace, type PracticeSetup, type RoundQuestion,
} from "../../kit";
import { themeSystem } from "../../../lib/themeSystem";
import { COMPARISON, DIFFERENCE, REMOVED_PART, WHOLE } from "../internal/data/subtractionPalette";
import { SCENE, TOUCH_TARGET } from "../internal/data/subtractionLayout";
import { speechRate, tagLabelsFrom } from "../internal/data/subtractionChrome";
import { useSubtractionTeaching } from "../internal/teaching";
import { pacedQuestion } from "../internal/pace";
import { usePracticeSetup } from "../internal/practice";
import { chime } from "../internal/data/subtractionSound";
import {
  cardFor, comparisonPair, strategiesFor, STRATEGY_CARDS,
  type StrategyCard, type StrategyId,
} from "../internal/data/strategyCards";
import {
  differenceKey, drawDifference, shuffle, withoutRepeat,
  type Difference, type DifferenceSpec,
} from "../internal/data/subtractionNumbers";
import { listAnd, ts } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

export type StrategyMode = "compare_paths";

export interface StrategySetup extends PracticeSetup {
  mode?: StrategyMode;
  minuendRange?: [number, number];
  subtrahendRange?: [number, number];
  questionsPerRound?: number;
}

export interface StrategyPickerParams extends StrategySetup { question?: StrategySetup }

export interface StrategyQuestion extends RoundQuestion {
  mode: StrategyMode;
  minuend: number;
  subtrahend: number;
  difference: number;
  /** Every strategy that genuinely fits — all of them are accepted. */
  fits: StrategyId[];
  offered: StrategyId[];
  /** The two worked paths compared after a choice is made. */
  pair: [StrategyCard, StrategyCard];
}

const DEFAULT_SPEC: DifferenceSpec = { minuendRange: [20, 99], subtrahendRange: [2, 89], excludeEqual: true };

export const specFor = (setup: StrategySetup): DifferenceSpec => ({
  ...DEFAULT_SPEC,
  ...(setup.minuendRange ? { minuendRange: setup.minuendRange } : {}),
  ...(setup.subtrahendRange ? { subtrahendRange: setup.subtrahendRange } : {}),
  excludeEqual: true,
});

export const buildQuestion = (setup: StrategySetup, index: number, seen: Set<string>): StrategyQuestion => {
  modeAt<StrategyMode>(setup, index, "compare_paths");
  // A question worth asking has at least two paths; one fit means there is no
  // choice to make and the lesson is a quiz about a single method.
  const value = withoutRepeat<Difference>(() => {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const drawn = drawDifference(specFor(setup));
      if (strategiesFor(drawn).length >= 2) return drawn;
    }
    return drawDifference(specFor(setup));
  }, differenceKey, seen);

  const fits = strategiesFor(value);
  const misfits = STRATEGY_CARDS.map((card) => card.id).filter((id) => !fits.includes(id));
  const offered = shuffle([...fits.slice(0, 3), ...misfits.slice(0, 2)]);
  return {
    id: `q${index}-${Date.now().toString(36)}`, taskKind: "subtract_strategy_compare",
    mode: "compare_paths", ...value, fits, offered, pair: comparisonPair(value, fits),
    expected: fits.join("|"), itemCount: value.minuend,
  };
};

export const promptFor = (q: StrategyQuestion, template?: string): string => {
  const filled = template?.replaceAll("{a}", String(q.minuend)).replaceAll("{b}", String(q.subtrahend)).replaceAll("{difference}", String(q.difference));
  return filled ?? ts("strategyPicker.prompt", { a: q.minuend, b: q.subtrahend });
};

export const printedFor = (q: StrategyQuestion): PrintedQuestion => ({
  text: ts("strategyPicker.printed", { a: q.minuend, b: q.subtrahend }),
  answer: ts("strategyPicker.printedAnswer", { difference: q.difference, names: q.fits.map((id) => cardFor(id).name).join(", ") }),
});

export const methodFor = (q: StrategyQuestion): string[] => [
  ts("strategyPicker.method1"),
  ts("strategyPicker.method2", { name: cardFor(q.pair[0].id).name.toLowerCase(), steps: q.pair[0].steps(q) }),
  ts("strategyPicker.method3"),
];

/** An open line from one number to the other: room to try any of the ways. */
export const figureFor = (q: StrategyQuestion): React.ReactNode => (
  <svg viewBox="0 0 240 40" width="240" height="40" role="img" className="text-slate-900"
    aria-label={ts("strategyPicker.figure", { a: q.minuend, b: q.subtrahend })}>
    <line x1="20" y1="18" x2="220" y2="18" stroke="currentColor" strokeWidth="1.5" />
    {([[20, q.subtrahend], [220, q.minuend]] as const).map(([x, value]) => <g key={x}>
      <line x1={x} y1="12" x2={x} y2="24" stroke="currentColor" strokeWidth="2" />
      <text x={x} y="36" textAnchor="middle" fontSize="11" fill="currentColor">{value}</text>
    </g>)}
  </svg>
);

export function strategyHints(
  q: StrategyQuestion,
  state: { chosen?: StrategyId; kidTip?: string },
): string[] {
  return composeHints(
    state.kidTip ?? ts("strategyPicker.hintTip"),
    state.chosen
      ? ts("strategyPicker.hintFits", { name: cardFor(state.chosen).name })
      : q.difference <= 5
        ? ts("strategyPicker.hintClose", { b: q.subtrahend, a: q.minuend })
        : ts("strategyPicker.hintShape", { b: q.subtrahend }),
    /*
     * Two named, not all of them.
     *
     * Every fitting strategy listed runs to nineteen words on the questions
     * where four fit — and a child choosing between strategies is exactly the
     * child who cannot hold a list of four. Two is enough to make the point
     * that more than one works, which is the lesson.
     */
    q.fits.length > 2
      ? ts("strategyPicker.hintSeveral", { names: listAnd(q.fits.slice(0, 2).map((id) => cardFor(id).name)) })
      : ts("strategyPicker.hintMore", { names: q.fits.map((id) => cardFor(id).name).join(", ") }),
  );
}

export const StrategyPicker: React.FC<ActivityProps<StrategyPickerParams>> = ({ params, koda, onComplete, lesson }) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup = usePracticeSetup<StrategySetup>({ ...params, ...params.question });
  const totalQuestions = setup.questionsPerRound ?? 5;
  const practising = isPractice(setup);
  const copy = playCopy(params);
  const seen = useRef(new Set<string>());
  const [chosen, setChosen] = useState<StrategyId>();
  const [nextStep, setNextStep] = useState<{ kind: string; kidMessage: string }>();
  const round = useSkillRound({
    koda, resumable: practising, totalQuestions, levelNumber: lesson?.levelNumber ?? 52,
    intro: practising ? undefined : copy.audioPrompt,
    nextQuestion: useCallback((index: number, pace?: Pace) =>
      pacedQuestion(setup, pace, seen.current, (used) => buildQuestion(setup, index, used)), [params, setup]),
    onComplete: (result) => { void koda.progress.nextStep().then((value) => setNextStep(value)); onComplete(result); },
  });
  const q = round.question as StrategyQuestion;

  useEffect(() => { setChosen(undefined); }, [q.id]);

  const restart = (): void => setChosen(undefined);

  /* A miss clears the choice. The two paths are compared only once one fits. */
  useEffect(() => {
    if (round.attempt > 1 && !round.feedback) { setChosen(undefined); }
  }, [round.attempt, round.feedback]);

  const scaffold = koda.config.isEnabled("strategy_scaffold", true);
  const prompt = promptFor(q, copy.prompts?.default);

  /**
   * Every fitting strategy is right.
   *
   * Marking one "the" answer would teach that methods have owners rather than
   * uses, so the answer is scored on whether the chosen strategy suits these
   * numbers — and the comparison afterwards is about steps, between two paths
   * that both work.
   */
  const choose = (id: StrategyId) => {
    if (round.feedback) return;
    const correct = q.fits.includes(id);
    setChosen(id);
    chime(koda, correct ? "right" : "wrong");
    if (correct) koda.haptics.success(); else koda.haptics.tap();
    round.submit({
      correct, given: id, expected: q.expected, errorKind: correct ? undefined : "off_by_more",
      title: correct ? ts("strategyPicker.rightTitle") : ts("strategyPicker.wrongTitle"),
      message: practising ? undefined
        : correct
          ? ts("strategyPicker.right", {
              name: cardFor(id).name,
              a: q.minuend,
              b: q.subtrahend,
              others: q.fits.filter((other) => other !== id).map((other) => cardFor(other).name).join(", ") || ts("strategyPicker.nothingElse"),
            })
          : teaching.retry,
    });
  };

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
  const hints = practising ? [] : strategyHints(q, { chosen, kidTip: copy.kidTip });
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
    target: -1,
    progress: chosen === undefined ? 0 : 1,
    done: false,
    paused: Boolean(round.feedback || round.score || teaching.walkthrough),
    useSupport: round.useSupport,
  });

  return <SkillRound koda={koda} lesson={lesson} fallbackTitle={ts("strategyPicker.title")} round={round}
    totalQuestions={totalQuestions} prompt={prompt} iconName="scale" iconTone="emerald"
    tagLabels={tagLabelsFrom(koda)}
    hints={hints}
    guide={practising ? undefined : guide}
    guideMethod={copy.stepByStep}
    guideExample={teaching.example}
    retryVisual={teaching.retryVisual}
    together={teaching.together}
    onExit={koda.ui.exit} recommendation={nextStep}
    onReadAloud={practising ? undefined : () => { round.useSupport("audio_replay"); void koda.speech.say(prompt, speechRate(koda)); }}>
    {teaching.walkthrough || <div className="space-y-4">
      <div className={`${SCENE} p-4 sm:p-7 space-y-4`}>
        <div className="text-center text-4xl font-black tabular-nums">
          <span className={WHOLE.text}>{q.minuend}</span><span className="text-ink/30"> − </span><span className={REMOVED_PART.text}>{q.subtrahend}</span>
        </div>

        {round.feedback?.status === "correct" && <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.enter}
          className="mx-auto max-w-md space-y-2" role="group" aria-label={ts("strategyPicker.compared")}>
          {q.pair.map((card, i) => <div key={card.id} className={`rounded-2xl border-2 p-3 ${i === 0 ? `${DIFFERENCE.soft} ${DIFFERENCE.border}` : `${COMPARISON.soft} ${COMPARISON.border}`}`}>
            <div className={`text-sm font-black ${i === 0 ? DIFFERENCE.text : COMPARISON.text}`}>{ts("strategyPicker.aboutSteps", { name: card.name, steps: card.steps(q) })}</div>
            <div className="text-xs font-bold text-ink/60">{card.how}</div>
          </div>)}
          <p className="text-center text-xs font-bold text-ink/55">{ts("strategyPicker.bothCorrect")}</p>
        </motion.div>}

        {scaffold && !practising && !round.feedback && <div className="text-center text-sm font-bold text-ink/60">
          {ts("strategyPicker.help")}
        </div>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {q.offered.map((id) => {
          const card = cardFor(id);
          return <button key={id} type="button" onClick={() => choose(id)} disabled={Boolean(round.feedback)}
            aria-label={ts("strategyPicker.cardLabel", { name: card.name, how: card.how })}
            className={`${TOUCH_TARGET} text-left ${themeSystem.button("secondary", "md")} ${chosen === id ? "ring-4 ring-violet-400/60" : ""}`}>
            {/* One column inside the button, not two `block` children of it:
                `themeSystem.button` is `inline-flex … justify-center`, so the
                name and the description became columns side by side and
                "Count up" was squeezed into a two-line sliver at 360px. */}
            <span className="flex w-full flex-col items-start gap-0.5 text-left">
              <span className="text-sm font-black leading-tight">{card.name}</span>
              <span className="text-[11px] font-bold leading-snug opacity-70">{card.how}</span>
            </span>
          </button>;
        })}
      </div>
    </div>}
  </SkillRound>;
};
