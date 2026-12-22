import { useAdditionTeaching } from "../internal/teaching";
import { pacedQuestion } from "../internal/pace";
import type { Pace } from "../../kit";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import type { ActivityProps , PrintedQuestion } from "../../types";
import {
  SkillRound,
  SPRING,
  composeHints,
  playCopy,
  useSkillRound,
  type RoundQuestion,
  playChrome,
  guideSetup,
  useGuide,
} from "../../kit";
import { themeSystem } from "../../../lib/themeSystem";
import { ADDEND_A, ADDEND_B, CHANGE, TOTAL } from "../internal/data/additionPalette";
import { SCENE } from "../internal/data/additionLayout";
import { useNudge } from "../internal/ui/useNudge";
import { speechRate, tagLabelsFrom } from "../internal/data/additionChrome";
import { isPractice, modeAt, type PracticeSetup } from "../../kit";
import {
  drawRoundingPair,
  pairKey,
  pick,
  roundTo,
  shuffle,
  withoutRepeat,
} from "../internal/data/additionNumbers";
import { ta } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

/**
 * About how many — and whether an answer could possibly be right.
 *
 * The only two lessons in this skill where the exact total is not the point,
 * and that is precisely what makes them hard to write. A child who has spent
 * forty lessons being asked for the answer will give the answer here, and be
 * wrong, and it will feel unfair. So the prompt says *about*, the choices are
 * all round numbers, and the feedback for an exact answer says what was asked
 * rather than that they got it wrong.
 */

export type EstimateMode = "round_estimate" | "reasonable";

/** What a child says about a claimed answer. */
export type Verdict = "right" | "too_big" | "too_small";

export interface EstimateSetup extends PracticeSetup {
  mode?: EstimateMode;
  /** How many digits the numbers have, which is also what they round to. */
  digits?: 2 | 3;
  questionsPerRound?: number;
}

export interface EstimateDialParams extends EstimateSetup {
  question?: EstimateSetup;
}

export interface EstimateQuestion extends RoundQuestion {
  mode: EstimateMode;
  a: number;
  b: number;
  sum: number;
  /** 10 or 100 — what these numbers round to. */
  unit: 10 | 100;
  /** `round_estimate`: the two neighbours each addend sits between. */
  around: { value: number; below: number; above: number }[];
  /** `round_estimate`: the estimate, and the near misses beside it. */
  options?: number[];
  /** `reasonable`: the answer being claimed, and what is wrong with it. */
  claim?: number;
  verdict?: Verdict;
}

const neighbours = (value: number, unit: 10 | 100) => ({
  value,
  below: Math.floor(value / unit) * unit,
  above: Math.floor(value / unit) * unit + unit,
});

export const buildQuestion = (
  setup: EstimateSetup,
  index: number,
  seen: Set<string>,
): EstimateQuestion => {
  const mode = modeAt<EstimateMode>(setup, index, "round_estimate");
  const digits = setup.digits ?? (mode === "reasonable" ? 3 : 2);
  const unit: 10 | 100 = digits === 3 ? 100 : 10;
  const { a, b, sum } = withoutRepeat(() => drawRoundingPair(digits), pairKey, seen);
  const base = { id: `q${index}-${Date.now().toString(36)}`, taskKind: `estimate_${mode}`, mode, a, b, sum, unit };

  if (mode === "reasonable") {
    /*
     * The three claims are the three things that actually happen.
     *
     * A right answer, a digit slipped one place left, and a digit lost off the
     * end. Drawn from a fixed set so the *reason* is always one a child can
     * say — "ten times too big" — rather than an arbitrary wrong number they
     * can only call wrong.
     */
    const verdict = pick<Verdict>(["right", "too_big", "too_small"]);
    const claim =
      verdict === "right" ? sum : verdict === "too_big" ? sum * 10 : Math.floor(sum / 10);
    return {
      ...base,
      around: [],
      claim,
      verdict,
      expected: verdict,
      itemCount: sum,
    };
  }

  const estimate = roundTo(a, unit) + roundTo(b, unit);
  return {
    ...base,
    around: [neighbours(a, unit), neighbours(b, unit)],
    // Near misses, not silly ones: rounding one addend the wrong way is what
    // actually goes wrong, so those are the alternatives on offer.
    options: shuffle(
      Array.from(
        new Set([estimate, estimate + unit, estimate - unit].filter((v) => v > 0)),
      ),
    ),
    expected: String(estimate),
    itemCount: sum,
  };
};

export const promptFor = (q: EstimateQuestion, template?: string): string => {
  const filled = template
    ?.replaceAll("{a}", String(q.a))
    .replaceAll("{b}", String(q.b))
    .replaceAll("{sum}", String(q.sum))
    .replaceAll("{claim}", String(q.claim ?? ""))
    .replaceAll("{unit}", String(q.unit));
  if (filled) return filled;

  return q.mode === "reasonable"
    ? ta("estimate.promptClaim", { a: q.a, b: q.b, claim: q.claim ?? "" })
    : ta("estimate.prompt", { a: q.a, b: q.b });
};


/**
 * On paper.
 *
 * `reasonable` is a yes-or-no about somebody else's answer, so the key holds
 * the verdict rather than the sum — printing the total would be marking a
 * different question from the one asked.
 */
export const printedFor = (q: EstimateQuestion): PrintedQuestion =>
  q.mode === "reasonable"
    ? {
        text: ta("estimate.printedClaim", { a: q.a, b: q.b, claim: q.claim ?? "" }),
        /* The verdict in words. `expected` is `too_big`, which is the right key
           for the learning log and wrong on a sheet of paper a parent reads —
           an answer key is the one place an internal token cannot appear. */
        answer:
          q.verdict === "right"
            ? ta("estimate.keyRight", { sum: q.sum })
            : q.verdict === "too_big"
              ? ta("estimate.keyTooBig", { sum: q.sum })
              : ta("estimate.keyTooSmall", { sum: q.sum }),
      }
    : {
        text: ta("estimate.printed", { a: q.a, b: q.b }),
        answer: q.expected ?? "",
      };

export function estimateHints(
  q: EstimateQuestion,
  state: { rounded: (number | null)[]; kidTip?: string },
): string[] {
  if (q.mode === "reasonable") {
    const near = roundTo(q.a, q.unit) + roundTo(q.b, q.unit);
    return composeHints(
      state.kidTip ?? ta("estimate.hintClaimTip"),
      ta("estimate.hintRounded", { a: roundTo(q.a, q.unit), b: roundTo(q.b, q.unit), near }),
      // Stops at the comparison: judging it is the question.
      ta("estimate.hintCompare", { claim: q.claim ?? "", near }),
    );
  }

  const undone = state.rounded.findIndex((r) => r === null);
  const which = undone === 0 ? q.a : q.b;
  return composeHints(
    state.kidTip ?? ta("estimate.hintTip"),
    undone === -1
      ? ta("estimate.hintBothRounded")
      : ta("estimate.hintBetween", {
          n: which,
          low: Math.floor(which / q.unit) * q.unit,
          high: Math.floor(which / q.unit) * q.unit + q.unit,
        }),
    ta("estimate.hintAbout", { a: roundTo(q.a, q.unit), b: roundTo(q.b, q.unit) }),
  );
}

/** One number on its own short line, between the two it sits between. */
const Dial: React.FC<{
  around: { value: number; below: number; above: number };
  chosen: number | null;
  tone: string;
  onPick(v: number): void;
  disabled: boolean;
  /** "First" or "Second" — the two addends can be the same number. */
  which: string;
}> = ({ around, chosen, tone, onPick, disabled, which }) => {
  const pct = ((around.value - around.below) / (around.above - around.below)) * 100;
  return (
    <div className="flex-1 min-w-[13rem] space-y-2">
      <p className={`text-center text-2xl font-black tabular-nums ${tone}`}>{around.value}</p>
      <div className="relative h-8">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded bg-ink/20" />
        <motion.div
          className="absolute top-1/2 w-4 h-4 -translate-y-1/2 -translate-x-1/2 rounded-full bg-emerald-500"
          style={{ left: `${pct}%` }}
          aria-hidden="true"
        />
      </div>
      <div className="flex items-center justify-between gap-2">
        {[around.below, around.above].map((v) => (
          <motion.button
            key={v}
            type="button"
            onClick={() => onPick(v)}
            disabled={disabled}
            whileTap={disabled ? undefined : { scale: 0.93 }}
            transition={SPRING.tap}
            /* Named by which addend as well as by its value: 47 + 47 is a
               perfectly good question, and "Round 47 to 50" twice leaves a
               screen-reader user unable to say which dial they mean — or to
               reach the second one at all. */
            aria-label={ta(which === "First" ? "estimate.dialFirst" : "estimate.dialSecond", { value: around.value, to: v })}
            aria-pressed={chosen === v}
            className={themeSystem.button(
              chosen === v ? "success" : "secondary",
              "sm",
              "min-w-[4.5rem] tabular-nums",
            )}
          >
            {v}
          </motion.button>
        ))}
      </div>
    </div>
  );
};

/**
 * How this technique goes, for a sheet that has to teach it.
 *
 * Written for paper: no control is named, nothing is tapped, and each line is
 * something a child could do with a pencil or in their head. See `method` on
 * `WorksheetSource` for why this is not the lesson's own `stepByStep`.
 */
export const methodFor = (q: EstimateQuestion): string[] => q.mode === "reasonable"
  ? [ta("estimate.methodClaim1"), ta("estimate.methodClaim2"), ta("estimate.methodClaim3")]
  : [ta("estimate.method1"), ta("estimate.method2"), ta("estimate.method3")];

const VERDICTS: { key: Verdict; readonly label: string }[] = [
  { key: "too_small", get label() { return ta("estimate.tooSmall"); } },
  { key: "right", get label() { return ta("estimate.aboutRight"); } },
  { key: "too_big", get label() { return ta("estimate.tooBig"); } },
];

export const EstimateDial: React.FC<ActivityProps<EstimateDialParams>> = ({
  params,
  koda,
  onComplete,
  lesson,
}) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup: EstimateSetup = { ...params, ...params.question };
  const totalQuestions = setup.questionsPerRound ?? 5;
  const copy = playCopy(params);
  /** Practice takes the scaffolding away: no hints, no explanation, no voice. */
  const practising = isPractice(setup);
  const seen = useRef(new Set<string>());
  const nudge = useNudge(koda);

  const [rounded, setRounded] = useState<(number | null)[]>([null, null]);
  const [nextStep, setNextStep] = useState<{ kind: string; kidMessage: string } | undefined>();

  const round = useSkillRound({
    koda,
    resumable: practising,
    totalQuestions,
    levelNumber: lesson?.levelNumber ?? 1,
    intro: practising ? undefined : copy.audioPrompt,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    nextQuestion: useCallback(
      (index: number, pace?: Pace) => pacedQuestion(setup, pace, seen.current,
        used => buildQuestion(setup, index, used)),
      [params],
    ),
    onComplete: (result) => {
      void koda.progress.nextStep().then((r) => setNextStep(r ?? undefined));
      onComplete(result);
    },
  });

  const question = round.question as EstimateQuestion;

  /**
   * Report an answer.
   *
   * In practice the verdict stands on its own — a child working unaided is not
   * being walked through what happened, and an explanation after every question
   * would put the scaffolding back one sentence at a time.
   */
  const submit = (outcome: Parameters<typeof round.submit>[0]) =>
    round.submit({
      ...outcome,
      message: practising ? undefined : outcome.correct ? outcome.message : teaching.retry,
    });

  useEffect(() => {
    setRounded([null, null]);
    nudge.clear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  /*
   * Put the work back the way this question started.
   *
   * The same lines the effect above runs when a new question arrives, called
   * from a button instead. A wrong answer keeps the child on the same question,
   * and without this the board they got wrong is still in front of them with no
   * way back except undoing every move by hand.
   */
  const restart = (): void => {
    setRounded([null, null]);
    nudge.clear();
  };


  const scaffold = koda.config.isEnabled("strategy_scaffold", true);


  const roundOne = (index: number, to: number) => {
    if (round.feedback) return;
    const value = index === 0 ? question.a : question.b;
    if (to !== roundTo(value, question.unit)) {
      // A wrong rounding is a wrong route, not a wrong answer — the child has
      // not said what the estimate is yet.
      const nearer = roundTo(value, question.unit);
      guide.stumbled();
      nudge.refuse(ta("estimate.refuseNearer", { value, nearer, to }));
      return;
    }
    setRounded((prev) => prev.map((v, i) => (i === index ? to : v)));
    playChrome(koda, "clink");
    koda.haptics.tap();
  };

  const chooseEstimate = (value: number) => {
    if (round.feedback) return;
    if (rounded.some((r) => r === null)) {
      guide.stumbled();
      nudge.refuse(ta("estimate.refuseRoundFirst"));
      return;
    }
    const correct = String(value) === question.expected;
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();
    submit({
      correct,
      given: String(value),
      errorKind: correct ? undefined : "off_by_more",
      title: correct ? ta("estimate.rightTitle") : ta("estimate.notNearest"),
      message: correct
        ? ta("estimate.right", {
            a: roundTo(question.a, question.unit),
            b: roundTo(question.b, question.unit),
            estimate: question.expected ?? "",
            sum: question.sum,
          })
        : ta("estimate.wrong", {
            a: question.a,
            ra: roundTo(question.a, question.unit),
            b: question.b,
            rb: roundTo(question.b, question.unit),
            estimate: question.expected ?? "",
          }),
    });
  };

  const judge = (verdict: Verdict) => {
    if (round.feedback) return;
    const correct = verdict === question.verdict;
    const near = roundTo(question.a, question.unit) + roundTo(question.b, question.unit);
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();
    submit({
      correct,
      given: verdict,
      errorKind: correct ? undefined : "off_by_more",
      title: correct ? ta("estimate.goodJudgement") : ta("lookAgain"),
      message:
        question.verdict === "right"
          ? ta("estimate.claimRight", { claim: question.claim ?? "", near })
          : question.verdict === "too_big"
            ? ta("estimate.claimTooBig", { claim: question.claim ?? "", near })
            : ta("estimate.claimTooSmall", { claim: question.claim ?? "", near }),
    });
  };

  const prompt = promptFor(question, copy.prompts?.default);
  const estimating = question.mode === "round_estimate";

  /*
   * The coach: the same ladder, offered rather than waited for.
   *
   * `hints` is built once and handed to both — the Hint button shows it and
   * the coach raises it — so a child meets one set of words however the help
   * arrived, rather than two systems with two vocabularies.
   */
  const hints = practising ? [] : estimateHints(question, { rounded, kidTip: copy.kidTip });
  /*
   * Two different questions, so two different conditions.
   *
   * `guided` is whether Koda steps in *by itself* — the clock and the stumbles
   * — and that is what the parent's switch turns off. Whether the help *looks
   * like* the coach is not a setting at all: the Hint button shows the same
   * bubble, the same rungs and the same "Got it" either way. It used to fall
   * back to the old hint card when the switch was off, so turning off the
   * interruptions also changed what help looked like, and a child had two
   * panels to learn for one ladder.
   */
  const guideCfg = guideSetup(params);
  const guided =
    !practising && (guideCfg.enabled ?? false) && koda.config.isEnabled("guide_coach", true);
  const teaching = useAdditionTeaching(
    question.mode, question.id, practising, koda, round.useSupport,
    [question.a, question.b], question.unit, question.claim,
  );
  const guide = useGuide({
    hintPopup: true,
    koda,
    enabled: guided,
    setup: guideCfg,
    questionId: question.id,
    rungs: round.attempt > 1 && teaching.safeHints ? teaching.safeHints : hints,
    target: -1,
    progress: rounded.filter((v) => v !== null).length,
    done: false,
    paused: Boolean(round.feedback || round.score || teaching.walkthrough),
    useSupport: round.useSupport,
  });

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={ta("estimate.title")}
      round={round}
      totalQuestions={totalQuestions}
      prompt={prompt}
      iconName="scale"
      iconTone="emerald"
      tagLabels={tagLabelsFrom(koda)}
      nudge={nudge.message}
      hints={hints}
      guide={practising ? undefined : guide}
      guideExample={teaching.example}
      retryVisual={teaching.retryVisual}
      together={teaching.together}
      guideMethod={copy.stepByStep}
      onStartOver={
        !round.feedback && (rounded.some((r) => r !== null)) ? restart : undefined
      }
      onExit={koda.ui.exit}
      onReadAloud={
        practising
          ? undefined
          : () => {
            round.useSupport("audio_replay");
            void koda.speech.say(prompt, speechRate(koda));
            }
      }
      recommendation={nextStep}
    >
      {teaching.walkthrough || <>
      <div className="space-y-4">
        <div className={`${SCENE} p-5 sm:p-7 space-y-5`}>
          {estimating ? (
            <>
              <div className="flex flex-wrap gap-6 justify-center">
                {question.around.map((around, i) => (
                  <Dial
                    key={i}
                    around={around}
                    chosen={rounded[i]}
                    tone={i === 0 ? ADDEND_A.text : ADDEND_B.text}
                    onPick={(v) => roundOne(i, v)}
                    disabled={Boolean(round.feedback)}
                    which={i === 0 ? "First" : "Second"}
                  />
                ))}
              </div>
              {scaffold && (
                <p className="text-center text-sm font-bold text-ink/55 tabular-nums">
                  {rounded.every((r) => r !== null)
                    ? ta("estimate.aboutBoth", { a: rounded[0] ?? 0, b: rounded[1] ?? 0 })
                    : ta("estimate.roundEach")}
                </p>
              )}
            </>
          ) : (
            <div className="text-center space-y-2">
              <p className="text-3xl sm:text-4xl font-black tabular-nums text-ink">
                <span className={ADDEND_A.text}>{question.a}</span>
                <span className="text-ink/35"> + </span>
                <span className={ADDEND_B.text}>{question.b}</span>
                <span className="text-ink/35"> = </span>
                <span className={CHANGE.text}>{question.claim}</span>
              </p>
              <p className="text-sm font-bold uppercase tracking-wide text-ink/45">
                someone's answer
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {estimating
            ? question.options!.map((value) => (
                <motion.button
                  key={value}
                  type="button"
                  onClick={() => chooseEstimate(value)}
                  disabled={Boolean(round.feedback)}
                  whileHover={{ scale: 1.06, y: -2 }}
                  whileTap={{ scale: 0.9 }}
                  transition={SPRING.tap}
                  aria-label={ta("estimate.about", { value })}
                  className={themeSystem.button("secondary", "choice", "min-w-[5.5rem]")}
                >
                  {value}
                </motion.button>
              ))
            : VERDICTS.map(({ key, label }) => (
                <motion.button
                  key={key}
                  type="button"
                  onClick={() => judge(key)}
                  disabled={Boolean(round.feedback)}
                  whileHover={{ scale: 1.05, y: -2 }}
                  whileTap={{ scale: 0.92 }}
                  transition={SPRING.tap}
                  className={themeSystem.button("secondary", "md", "min-w-[8rem]")}
                >
                  {label}
                </motion.button>
              ))}
        </div>

        {estimating && (
          <p className={`text-center text-xs font-semibold ${TOTAL.text}`}>
            {ta("estimate.help")}
          </p>
        )}
      </div>
      </>}
    </SkillRound>
  );
};

export const figureFor = (q: EstimateQuestion) => (
  <div dir="ltr" className="space-y-1">
    {[q.a,q.b].map((value,i) => {
      const { below, above } = neighbours(value,q.unit);
      return <p key={i} className="font-bold tabular-nums">{below} ← {value} → {above}</p>;
    })}
  </div>
);
