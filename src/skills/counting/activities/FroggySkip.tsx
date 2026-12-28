import { preKRange } from "../internal/preK";
import { countingExample } from "../internal/countingExamples";
import React, { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import { ArrowRight } from "lucide-react";
import type { ActivityProps, PrintedQuestion } from "../../types";
import {
  SkillRound,
  SPRING,
  composeHints,
  playCopy,
  useSkillRound,
  useSpokenFinish,
  type RoundQuestion,
  isPractice,
  modeAt,
  playChrome,
  guideSetup,
  useGuide,
  useTogether,
  TogetherCue,
  TOGETHER_RING,
  TOGETHER_WAITING,
  adaptRange,
  type Pace,
} from "../../kit";
import { SvgAsset } from "../../../assets/svg";
import { SCENE } from "../internal/data/countingLayout";
import { themeSystem } from "../../../lib/themeSystem";
import { tc } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

/**
 * A number line the child moves along.
 *
 * Two jobs: hop a fixed step to a target, or spot the number missing from a
 * sequence. Both are the same idea — equal steps — seen from opposite ends, so
 * they share an activity and differ by a lesson parameter.
 */

export type NumberLineMode = "hop" | "missing";

export interface FroggySetup {
  mode?: NumberLineMode;
  /** Step sizes to choose from, e.g. [2, 5]. */
  steps?: number[];
  /** `hop`: how many pads, overall or per step size. */
  hopRange?: [number, number];
  hopRangeByStep?: Record<string, [number, number]>;
  /** How long the last hop's number is given before the round reacts. */
  settleMs?: number;
  /** `missing`: how long the sequence is and where it can start. */
  seqLength?: number;
  startRange?: [number, number];
  reverseStartRange?: [number, number];
  missingIndexRange?: [number, number];
  distractorJitter?: [number, number];
  questionsPerRound?: number;
}

export interface FroggySkipParams extends FroggySetup {
  /** Counting nests a level's generator settings under `question`. */
  question?: FroggySetup;
}

export interface LineQuestion extends RoundQuestion {
  mode: NumberLineMode;
  step: number;
  /** `hop`: the pads to land on, in order. */
  pads?: number[];
  /** `missing`: the sequence with one hole, and what fills it. */
  sequence?: (number | null)[];
  answer?: number;
  options?: number[];
  rule?: string;
}

const randomInt = (lo: number, hi: number) => lo + Math.floor(Math.random() * (hi - lo + 1));
const rangeOr = (range: [number, number] | undefined, lo: number, hi: number) =>
  randomInt(range?.[0] ?? lo, range?.[1] ?? hi);
const sample = <T,>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)];

export const buildQuestion = (setup: FroggySetup & { pace?: Pace }, index: number): LineQuestion => {
  /** How the round is going (kit `roundPace`), passed in by the round; never set by a lesson. */
  const pace = setup.pace;
  const locked = Boolean((setup as { seed?: string }).seed);
  const mode = modeAt<NumberLineMode>(
    { mode: setup.mode, modes: (setup as { modes?: NumberLineMode[] }).modes },
    index,
    "hop",
  );
  const step = sample(setup.steps ?? [2, 5]);
  const base = { id: `q${index}-${Date.now().toString(36)}`, taskKind: `numberline_${mode}` };

  if (mode === "missing") {
    // Half the sequences run backwards, so the rule has to be read rather than
    // assumed — a child who only ever counts up never notices they are.
    const reverse = Math.random() > 0.5;
    const length = setup.seqLength ?? 5;

    /*
     * A backward sequence has to stop at zero.
     *
     * Its last term is `start - (length - 1) * step`, and nothing held that
     * above the floor — so counting back by ten across five terms printed
     * "28, 18, 8, -2, -12", with the missing number sometimes being the -2.
     * Negative numbers in a skill whose next lesson is teen numbers, and the
     * shipped lesson hits it: `steps` includes 10 and `reverseStartRange`
     * starts at 25, four hops short of what a ten-step run needs.
     *
     * The lesson's own range is honoured wherever it can be and lifted to the
     * floor where it cannot, keeping its width — so a lesson that asked for a
     * narrow band still gets a narrow band, just a legal one.
     */
    const lowestStart = (length - 1) * step;
    const [declaredLow, declaredHigh] = setup.reverseStartRange ?? [25, 45];
    const low = Math.max(declaredLow, lowestStart);
    const start = reverse
      ? randomInt(low, Math.max(declaredHigh, low + (declaredHigh - declaredLow)))
      : rangeOr(setup.startRange, 5, 20);

    const full = Array.from({ length }, (_, i) => (reverse ? start - i * step : start + i * step));
    const missingIndex = rangeOr(setup.missingIndexRange, 1, 3);
    const answer = full[missingIndex];
    const sequence: (number | null)[] = [...full];
    sequence[missingIndex] = null;

    /*
     * The wrong answers stop at zero too.
     *
     * `answer - step` and the jitter both go under it for a small answer, and a
     * wrong answer a child can dismiss by its sign is not a wrong answer — it
     * is a free elimination, and it quietly teaches that the number line
     * carries on the other side of nought, which is a different lesson three
     * years later.
     */
    const distractors = new Set<number>();
    const offer = (candidate: number) => {
      if (candidate >= 0 && candidate !== answer) distractors.add(candidate);
    };

    offer(answer + step);
    offer(answer - step);
    offer(answer + (reverse ? -1 : 1));
    // Bounded: the jitter can keep landing on the answer or below zero when the
    // answer is small, and a `while` on the set size would spin there.
    for (let tries = 0; distractors.size < 3 && tries < 40; tries += 1) {
      offer(answer + rangeOr(setup.distractorJitter, -4, 4));
    }
    // Whatever is still missing, counted up from the answer. Always available,
    // always positive, and never a repeat.
    for (let n = 1; distractors.size < 3; n += 1) offer(answer + n);

    return {
      ...base,
      mode,
      step,
      sequence,
      answer,
      options: [...Array.from(distractors).slice(0, 3), answer].sort(() => Math.random() - 0.5),
      expected: String(answer),
      rule: tc(reverse ? "numberline.ruleDown" : "numberline.ruleUp", { step }),
    };
  }

  const perStep = setup.hopRangeByStep?.[String(step)];
  const hops = perStep
    ? randomInt(...adaptRange(perStep, pace, locked))
    : setup.hopRange
      ? rangeOr(adaptRange(setup.hopRange, pace, locked), 4, 6)
      : step === 2
        ? randomInt(4, 6)
        : randomInt(3, 5);
  const pads = Array.from({ length: hops + 1 }, (_, i) => i * step);
  return { ...base, mode, step, pads, expected: String(pads[hops]) };
};

/**
 * What to say to a child stuck on the number line.
 *
 * Both modes are the same idea — equal steps — so both ladders end at the same
 * place: the size of one jump, applied from a number that is actually on the
 * screen. For the missing number that stops one step short of the answer,
 * because choosing the answer is the question; for the hop it goes all the way,
 * because the answer is produced by hopping rather than by naming a number.
 *
 * Pure and exported: the arithmetic in a hint has to be tested, and a hint that
 * says "the jump is +5" about a line that steps by 2 is a lie a child will
 * trust over their own eyes.
 */
/** The question in words, as the round says it. */
export const promptFor = (q: LineQuestion): string =>
  q.mode === "missing"
    ? tc("numberline.promptMissing")
    : tc("numberline.promptHop", { step: q.step, goal: q.pads?.[q.pads.length - 1] ?? 0 });

/**
 * On paper.
 *
 * "Which number is missing?" is unanswerable without the sequence, which the
 * round shows on the pads beside it — so the printed question carries the
 * sequence, gap and all. Hopping is a pencil task already: the child writes the
 * numbers they land on.
 */
export const printedFor = (q: LineQuestion): PrintedQuestion => {
  if (q.mode === "missing") {
    const shown = (q.sequence ?? []).map((n) => (n === null ? "___" : String(n))).join(",  ");
    return { text: tc("numberline.printedMissing", { shown }), answer: String(q.answer ?? "") };
  }
  const pads = q.pads ?? [];
  return {
    text: tc("numberline.printedHop", { step: q.step, goal: pads[pads.length - 1] ?? 0 }),
    answer: pads.join(", "),
  };
};

/** How the technique goes, in paper words. */
export const methodFor = (q: LineQuestion): string[] =>
  q.mode === "missing"
    ? [tc("numberline.methodMissing1"), tc("numberline.methodMissing2"), tc("numberline.methodMissing3")]
    : [
        tc("numberline.methodHop1", { step: q.step }),
        tc("numberline.methodHop2"),
        tc("numberline.methodHop3"),
      ];

/**
 * The line, drawn for a pencil.
 *
 * Hopping gets the line with its pads ticked and only the first labelled: the
 * numbers are what the child is working out, so printing them would be printing
 * the answer. The missing-number mode has its sequence in the question already
 * and needs no picture.
 */
export const figureFor = (q: LineQuestion): React.ReactNode | null => {
  if (q.mode === "missing") return null;
  const pads = q.pads ?? [];
  if (pads.length === 0) return null;

  const W = 300;
  const last = pads[pads.length - 1];
  const at = (value: number) => (value / Math.max(1, last)) * W;

  return (
    <svg
      viewBox="-14 0 328 30"
      width={328}
      height={30}
      role="img"
      aria-label={tc("numberline.lineLabel", { pads: pads.length, step: q.step })}
      className="text-slate-900"
    >
      <line x1={0} y1={12} x2={W} y2={12} stroke="currentColor" strokeWidth="1.5" />
      {pads.map((value, i) => (
        <g key={value}>
          <line
            x1={at(value)}
            y1={i === 0 ? 5 : 8}
            x2={at(value)}
            y2={16}
            stroke="currentColor"
            strokeWidth={i === 0 ? 2.5 : 1.5}
          />
          {/* Only the start. The rest is what the child is counting out. */}
          {i === 0 && (
            <text x={at(value)} y={27} textAnchor="middle" fontSize="10" fill="currentColor">
              {value}
            </text>
          )}
        </g>
      ))}
    </svg>
  );
};

export function numberLineHints(
  question: LineQuestion,
  state: { hop: number; kidTip?: string },
): string[] {
  if (question.mode === "missing") {
    const sequence = question.sequence ?? [];
    const gap = sequence.indexOf(null);
    const before = gap > 0 ? sequence[gap - 1] : null;
    const after = gap >= 0 && gap < sequence.length - 1 ? sequence[gap + 1] : null;
    // The line may run backwards, and half of them do — read the direction off
    // the sequence rather than assuming a child is counting up.
    const shown = sequence.filter((n): n is number => n !== null);
    const down = shown.length > 1 && shown[1] < shown[0];
    const jump = tc(down ? "numberline.jumpDown" : "numberline.jumpUp", { step: question.step });

    return composeHints(
      state.kidTip ?? tc("numberline.hintMissingTip"),
      tc("numberline.hintMissingSize", { jump }),
      // The child answers by choosing, so the rung gives the move and stops
      // short of the number.
      before !== null
        ? tc("numberline.hintMissingFrom", { before, jump })
        : after !== null
          ? tc("numberline.hintMissingBack", { step: question.step, after })
          : tc("numberline.hintMissingCount", { jump }),
    );
  }

  const pads = question.pads ?? [];
  const goal = pads[pads.length - 1] ?? 0;
  const here = pads[state.hop] ?? 0;
  const next = pads[state.hop + 1];

  return composeHints(
    state.kidTip ?? tc("numberline.hintHopTip"),
    next === undefined
      ? tc("numberline.hintHopLast", { here })
      : tc("numberline.hintHopNext", { here, step: question.step, next }),
    // Saying the whole chant is the point of skip counting: the pattern is
    // heard before it is understood, and the pads are on screen anyway.
    tc("numberline.hintHopChant", { pads: pads.join(", "), goal }),
  );
}

export const FroggySkip: React.FC<ActivityProps<FroggySkipParams>> = ({
  params,
  koda,
  onComplete,
  lesson,
}) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup: FroggySetup = { ...params, ...params.question };
  const total = setup.questionsPerRound ?? 5;
  /** The lesson's own child-facing copy: the spoken intro, and hint rung one. */
  const copy = playCopy(params);
  /** Practice takes the scaffolding away: no hints, no explanation, no voice. */
  const practising = isPractice(setup as { practice?: boolean });

  const [hop, setHop] = useState(0);
  const [guess, setGuess] = useState<number | null>(null);
  const [nextStep, setNextStep] = useState<{ kind: string; kidMessage: string } | undefined>();

  const round = useSkillRound({
    koda,
    resumable: practising,
    totalQuestions: total,
    levelNumber: lesson?.levelNumber ?? 1,
    // The lesson's own spoken instruction, said once as the round opens.
    intro: practising ? undefined : copy.audioPrompt,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    nextQuestion: useCallback((index: number, pace?: Pace) => {
      if (lesson?.preK && !practising && setup.mode === "hop" && setup.steps?.length === 1 && setup.steps[0] === 10) {
        return buildQuestion({ ...setup, hopRange: preKRange("tens", index) }, index);
      }
      return buildQuestion({ ...setup, pace }, index);
    }, [params, lesson?.preK, practising]),
    onComplete: (result) => {
      void koda.progress.nextStep().then((r) => setNextStep(r ?? undefined));
      onComplete(result);
    },
  });

  const question = round.question as LineQuestion;

  /*
   * "Count together" for the missing number, after a second wrong answer. The
   * child taps each number in the sequence as Koda reads it, left to right;
   * then Koda names the rule ("It goes up by 5 each time") and the child finds
   * the gap themselves. Koda never says the missing number: finding it is the
   * last step, and it stays the child's.
   *
   * Hops have no wrong answer (one button, always forward), so nothing here
   * for them.
   */
  const sequence = question.sequence ?? [];
  const togetherOrder = question.mode === "missing"
    ? sequence.flatMap((v, i) => (v === null ? [] : [i]))
    : [];
  const goingDown = sequence.length > 1 && (sequence.find((v) => v !== null) ?? 0) > (sequence.filter((v) => v !== null).at(-1) ?? 0);
  const together = useTogether({
    questionId: question.id,
    order: togetherOrder,
    useSupport: round.useSupport,
    sayStart: () => koda.speech.say(tc("numberline.together.start")),
    sayStep: (n) => koda.speech.say(String(sequence[togetherOrder[n - 1]] ?? "")),
    sayDone: () => koda.speech.say(tc(goingDown ? "numberline.together.doneDown" : "numberline.together.doneUp", { step: Math.abs(question.step) })),
    onStep: () => {
      playChrome(koda, "clink");
      koda.haptics.tap();
    },
  });
  const answerWaits = together.active && !together.done;

  // This preference controls automatic coaching. The worked example is available on request.
  const guideCfg = guideSetup(params);
  const guided =
    !practising && (guideCfg.enabled ?? false) && koda.config.isEnabled("guide_coach", true);

  const hints = practising ? [] : numberLineHints(question, { hop, kidTip: copy.kidTip });

  const guide = useGuide({
    koda,
    hintPopup: true,
    enabled: guided,
    setup: guideCfg,
    questionId: question.id,
    rungs: hints,
    /* The pad the next hop lands on. In `missing` the child picks a number
       from buttons, so there is no pad to light and the words do the work. */
    target: question.mode === "missing" ? -1 : hop + 1,
    progress: hop,
    done: false,
    paused: Boolean(round.feedback) || Boolean(round.score) || together.active,
    useSupport: round.useSupport,
  });

  /**
   * Report an answer.
   *
   * In practice the verdict stands on its own — a child working unaided is not
   * being walked through what happened, and an explanation after every question
   * would put the scaffolding back one sentence at a time.
   */
  const submit = (outcome: Parameters<typeof round.submit>[0]) =>
    round.submit(practising ? { ...outcome, message: undefined } : outcome);

  /*
   * The last hop's number has to be *heard* before the round congratulates.
   *
   * See `useSpokenFinish`: the praise clip stops whatever is speaking, so
   * submitting in the same tick as the final number cut it off mid-word. The
   * child hopped onto the last pad and was told "well done" instead of being
   * told the number they had counted to — which is the whole point of the hop.
   */
  const finishing = useSpokenFinish({ floorMs: setup.settleMs });

  useEffect(() => {
    finishing.cancel();
    setHop(0);
    setGuess(null);
  }, [question.id, finishing]);

  /*
   * Put the work back the way this question started.
   *
   * The same lines the effect above runs when a new question arrives, called
   * from a button instead. A wrong answer keeps the child on the same question,
   * and without this the board they got wrong is still in front of them with no
   * way back except undoing every move by hand.
   */
  const restart = (): void => {
    finishing.cancel();
    setHop(0);
    setGuess(null);
  };



  /** Say the pad the frog just landed on, resolving once it has been said. */
  const sayPad = (value: number): Promise<void> => {
    if (!!practising && koda.config.isEnabled("audio_speech", true)) return Promise.resolve();
    return koda.speech
      .say(String(value), { rate: koda.config.get("speechRate", 1.0) })
      .catch(() => {});
  };

  const hopForward = () => {
    const pads = question.pads ?? [];
    if (hop >= pads.length - 1) return;

    /*
     * A hop is progress, and there is no such thing as a wrong one here.
     *
     * This line has a single button and the line above guards it, so a child
     * cannot overshoot or land badly — which leaves stalling as the only thing
     * the coach can see. Inventing a second signal to match the other engines
     * would mean inventing a mistake the child cannot make.
     */
    guide.moved();

    const next = hop + 1;
    setHop(next);
    playChrome(koda, "clink");
    koda.haptics.tap();
    const spoken = sayPad(pads[next]);

    if (next === pads.length - 1) {
      playChrome(koda, "success");
      koda.haptics.success();
      // The number the child counted to comes first; the praise waits for it.
      finishing.after(spoken, () =>
        submit({
          correct: true,
          given: String(pads[next]),
          expected: String(pads[next]),
          title: tc("greatCounting"),
          message: tc("numberline.hopDone", { step: question.step, goal: pads[next] }),
        }),
      );
    }
  };

  const answerMissing = (choice: number) => {
    setGuess(choice);
    const correct = choice === question.answer;
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();
    submit({
      correct,
      given: String(choice),
      expected: String(question.answer),
      errorKind: correct ? undefined : "sequence_slip",
      title: correct ? tc("greatCounting") : tc("numberline.checkHops"),
      message: correct
        ? tc("numberline.missingRight", { choice, rule: question.rule ?? "" })
        : tc("numberline.missingWrong"),
    });
  };

  const prompt = promptFor(question);

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={tc("numberline.title")}
      round={round}
      totalQuestions={total}
      prompt={prompt}
      iconName="footprints"
      iconTone="emerald"
      hints={hints}
      guide={practising ? undefined : guide}
      guideMethod={copy.stepByStep}
      guideExample={countingExample(question.mode, Math.abs(question.step) || 2)}
      together={practising || question.mode !== "missing" ? undefined : {
        label: tc("together.label"),
        start: () => {
          restart();
          together.start();
        },
      }}
      onStartOver={
        !round.feedback && (hop > 0 || guess !== null) ? restart : undefined
      }
      onExit={koda.ui.exit}
      onReadAloud={
        practising
          ? undefined
          : () => {
            round.useSupport("audio_replay");
            void koda.speech.say(prompt);
            }
      }
      recommendation={nextStep}
    >
      {question.mode === "hop" ? (
        <div className="space-y-4">
          {/*
            * The line wraps; it never scrolls.
            *
            * It was `justify-center` on an `overflow-x-auto` strip, which hides
            * pads outright: a centred flex row that overflows spills by the same
            * amount off *both* ends, and the left spill cannot be reached,
            * because `scrollLeft` is already 0 there. On a 390px phone a
            * five-hop line put pad "0" at -39px with nowhere to scroll to, so a
            * child began the question looking at a frog that was not on screen.
            *
            * Wrapping rather than a scroll that works: a horizontal scroll a
            * five-year-old has to discover, mid-question, is a scroll that does
            * not exist. `flex-wrap` costs nothing while the line fits — the
            * pads stay in one row — and only folds when the alternative was
            * hiding something. The pads also drop to 48px below `sm`, which is
            * what keeps the common four-to-six-pad line on a single row — at
            * 56px only five fit across a 390px phone, so a six-pad question
            * stranded one pad alone on a second row.
            */}
          <div
            className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-4 sm:gap-3 px-4 py-7 ${SCENE}`}
          >
            {(question.pads ?? []).map((val, idx) => {
              const reached = idx <= hop;
              const here = idx === hop;
              /* Where the next hop lands. The frog is already the loudest thing
                 on the line, so the coach lights the pad *ahead* of it — the
                 place the child is going, which is what they have lost. */
              const lit = guide.target === idx;
              return (
                <div key={idx} className="flex flex-col items-center gap-2 shrink-0">
                  {here ? (
                    <motion.div
                      key="froggy"
                      initial={{ scale: 0.6, y: -16 }}
                      animate={{ scale: 1, y: [0, -10, 0] }}
                      transition={{
                        scale: SPRING.celebrate,
                        y: { duration: 1.2, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.5 },
                      }}
                      /* The frog is the skill's own artwork now. An emoji is a
                         different picture on every platform, and this one is the
                         character a child follows along the whole number line. */
                      className="w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center drop-shadow-[0_4px_10px_rgba(0,0,0,0.2)]"
                    >
                      <SvgAsset id="counting-frog" size="100%" title={tc("numberline.frog")} />
                    </motion.div>
                  ) : (
                    <div
                      className={`w-12 h-12 sm:w-16 sm:h-16 flex items-center justify-center rounded-full transition-[filter,opacity] duration-200 ${
                        reached ? "" : "opacity-70 saturate-[0.65]"
                      } ${lit ? "ring-4 ring-indigo-500 animate-pulse !opacity-100 !saturate-100" : ""}`}
                    >
                      <SvgAsset id="counting-lily-pad" size="100%" title={tc("numberline.lilyPad")} />
                      {lit && <span className="sr-only">{tc("numberline.hopHere")}</span>}
                    </div>
                  )}
                  <span className="font-black text-base text-ink tabular-nums">{val}</span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-center">
            <motion.button
              onClick={hopForward}
              disabled={hop >= (question.pads?.length ?? 1) - 1}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.9, x: 4 }}
              transition={SPRING.tap}
              /* The move this whole screen exists for, at `sm`: 27px tall and
                 12px type, smaller than the numbers it moves between. */
              className={themeSystem.button("primary", "lg")}
            >
              {tc("numberline.hopButton", { step: question.step })}
              <ArrowRight />
            </motion.button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Same centred-overflow trap as the hop strip above, and the same
              fix: a six-tile sequence is wider than a phone, and the tile the
              child has to fill can be the one clipped off the left. */}
          {answerWaits && <TogetherCue text={tc("numberline.together.tap")} />}
          <div
            className={`flex flex-wrap items-center justify-center gap-x-2 gap-y-3 sm:gap-3 px-4 py-7 ${SCENE}`}
          >
            {(question.sequence ?? []).map((val, idx) => {
              const walking = together.active && val !== null;
              const glowing = together.glowing === idx;
              const read = together.counted.includes(idx);
              return (
              <motion.button
                type="button"
                key={idx}
                disabled={!walking}
                onClick={walking ? () => together.tap(idx) : undefined}
                aria-label={walking && glowing ? `${val}, ${tc("numberline.together.tap")}` : undefined}
                animate={val === null ? { scale: [1, 1.04, 1] } : {}}
                transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                className={`w-16 h-16 sm:w-[72px] sm:h-[72px] rounded-2xl border-2 flex flex-col items-center justify-center font-black text-lg shrink-0 disabled:cursor-default ${
                  val === null
                    ? "bg-violet-400/20 border-violet-500 text-slate-800 dark:text-violet-200"
                    : read
                      ? "bg-violet-50 border-violet-400 text-violet-900 dark:bg-violet-500/20 dark:text-violet-100"
                      : "bg-surface border-line text-ink"
                } ${glowing ? `${TOGETHER_RING} animate-pulse` : walking && !read ? TOGETHER_WAITING : ""}`}
              >
                {/* The number is the answer here, so it is the whole tile —
                    a decorative glyph above it only competed for the eye. */}
                <span className="text-2xl tabular-nums">
                  {val === null ? (guess ?? "?") : val}
                </span>
              </motion.button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {(question.options ?? []).map((opt) => (
              <motion.button
                key={opt}
                onClick={() => answerMissing(opt)}
                disabled={answerWaits}
                whileHover={{ scale: 1.08, y: -2 }}
                whileTap={{ scale: 0.88, y: 2 }}
                transition={SPRING.tap}
                className={themeSystem.button("secondary", "choice")}
              >
                {opt}
              </motion.button>
            ))}
          </div>
        </div>
      )}
    </SkillRound>
  );
};
