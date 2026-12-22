import { useAdditionTeaching } from "../internal/teaching";
import { pacedQuestion } from "../internal/pace";
import { DoubleRows } from "../internal/ui/DoubleRows";
import { adaptRange, type Pace } from "../../kit";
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
  answerChoices,
  guideSetup,
  useGuide,
} from "../../kit";
import { themeSystem } from "../../../lib/themeSystem";
import { ADDEND_A, ADDEND_B, CHANGE, TOTAL } from "../internal/data/additionPalette";
import { SCENE } from "../internal/data/additionLayout";
import { useNudge } from "../internal/ui/useNudge";
import { speechRate, tagLabelsFrom } from "../internal/data/additionChrome";
import { isPractice, modeAt, type PracticeSetup } from "../../kit";
import { NumberPad } from "../internal/ui/NumberPad";
import {
  drawDouble,
  drawNearDouble,
  drawPair,
  pairKey,
  shuffle,
  withoutRepeat,
  type PairSpec,
} from "../internal/data/additionNumbers";
import { ta } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

/**
 * Facts, and the facts that get you to them.
 *
 * Recall is not the lesson here — the *relationship* is. A child who knows six
 * and six can have seven and six for almost nothing, and the whole point of
 * this deck is that the helper fact is on screen, named, and visibly one step
 * away. A card that only asked "what is 7 + 6?" would be a flashcard, and a
 * flashcard teaches whoever already knew.
 *
 * So naming the double is a **support**, not a question. The child is not
 * scored for saying six and six is twelve; they are scored on what they do with
 * it. Reporting it as an answer would put a second answer against a question
 * that has one, and mark a child down for using the strategy being taught.
 */

export type FactMode = "doubles" | "near_up" | "near_down" | "known_fact" | "family" | "commute";

export interface Fact {
  a: number;
  b: number;
  sum: number;
}

export interface FactSetup extends PracticeSetup {
  mode?: FactMode;
  /** `doubles` and the near doubles: which n to build the fact from. */
  nRange?: [number, number];
  addendRange?: [number, number];
  aRange?: [number, number];
  bRange?: [number, number];
  sumMax?: number;
  questionsPerRound?: number;
}

export interface FactDeckParams extends FactSetup {
  question?: FactSetup;
}

export interface FactQuestion extends RoundQuestion {
  mode: FactMode;
  a: number;
  b: number;
  sum: number;
  /** The fact this one leans on, where there is one. */
  helper?: Fact;
  /** `known_fact`: the helper offered beside two that do not help. */
  helpers?: Fact[];
  /** `commute`: the switched fact, and the ones it is offered beside. */
  choices?: Fact[];
  /** `family`: the four members, each answered. */
  members?: { text: string; answer: number }[];
  /** How the answer is given. */
  answerShape: "number" | "fact" | "members";
}

const factOf = (a: number, b: number): Fact => ({ a, b, sum: a + b });
const sameFact = (x: Fact, y: Fact) => x.a === y.a && x.b === y.b;

const DEFAULT_SPEC: Record<FactMode, PairSpec> = {
  doubles: { addendRange: [1, 10] },
  near_up: { addendRange: [1, 9] },
  near_down: { addendRange: [2, 10] },
  /* The helper has to be near the target or it helps with nothing: 3 + 9 beside
     the double 3 + 3 is six steps away, and a lesson full of those teaches that
     the strategy does not work. */
  known_fact: { addendRange: [3, 9], sumMax: 18, maxGap: 2 },
  family: { addendRange: [1, 9], sumMax: 18, distinct: true },
  // A gap worth switching for: 2 + 9 is worth reordering, 4 + 5 is not.
  commute: { aRange: [1, 4], bRange: [6, 9], minGap: 3 },
};

const declared = (setup: FactSetup): PairSpec => {
  const out: PairSpec = {};
  if (setup.addendRange) out.addendRange = setup.addendRange;
  if (setup.aRange) out.aRange = setup.aRange;
  if (setup.bRange) out.bRange = setup.bRange;
  if (setup.sumMax !== undefined) out.sumMax = setup.sumMax;
  return out;
};

export const specFor = (mode: FactMode, setup: FactSetup): PairSpec => {
  const spec: PairSpec = { ...DEFAULT_SPEC[mode], ...declared(setup) };
  if (mode === "commute") spec.minGap = DEFAULT_SPEC.commute.minGap;
  if (mode === "family") spec.distinct = true;
  // A helper fact that is not close is not a helper.
  if (mode === "known_fact") spec.maxGap = DEFAULT_SPEC.known_fact.maxGap;
  return spec;
};

export const buildQuestion = (
  setup: FactSetup & { pace?: Pace; seed?: string },
  index: number,
  seen: Set<string>,
): FactQuestion => {
  const mode = modeAt<FactMode>(setup, index, "doubles");
  const nRange = setup.nRange ?? (DEFAULT_SPEC[mode].addendRange as [number, number]);
  const base = { id: `q${index}-${Date.now().toString(36)}`, taskKind: `fact_${mode}`, mode };

  if (mode === "doubles") {
    const { a, b, sum } = withoutRepeat(() => drawDouble(adaptRange(nRange, setup.pace, Boolean(setup.seed))), pairKey, seen);
    return { ...base, a, b, sum, answerShape: "number", expected: String(sum), itemCount: sum };
  }

  if (mode === "near_up" || mode === "near_down") {
    const drawn = withoutRepeat(
      () => drawNearDouble(nRange, mode === "near_up" ? 1 : -1),
      pairKey,
      seen,
    );
    return {
      ...base,
      a: drawn.a,
      b: drawn.b,
      sum: drawn.sum,
      helper: factOf(drawn.a, drawn.a),
      answerShape: "number",
      expected: String(drawn.sum),
      itemCount: drawn.sum,
    };
  }

  if (mode === "known_fact") {
    const { a, b, sum } = withoutRepeat(() => drawPair(specFor(mode, setup)), pairKey, seen);
    /*
     * The helper is one step away, and the two beside it are not.
     *
     * A double the child is likely to hold, one away from the target. The
     * distractors are real facts too — an obviously silly option would let a
     * child choose correctly without thinking about which fact helps.
     */
    const helper = factOf(a, a);
    const others = [factOf(b, b), factOf(a + 1, a + 1), factOf(a - 1, a - 1)]
      .filter((f,i,all) => !sameFact(f, helper) && all.findIndex(other => sameFact(f,other)) === i);
    return {
      ...base,
      a,
      b,
      sum,
      helper,
      helpers: shuffle([helper, ...others.slice(0, 2)]),
      answerShape: "number",
      expected: String(sum),
      itemCount: sum,
    };
  }

  if (mode === "commute") {
    const { a, b, sum } = withoutRepeat(() => drawPair(specFor(mode, setup)), pairKey, seen);
    const switched = factOf(b, a);
    return {
      ...base,
      a,
      b,
      sum,
      // The original sits among the choices on purpose: choosing it is the
      // mistake this lesson is about, and it has to be available to make.
      choices: shuffle([switched, factOf(a, b), factOf(b, a + 1)]),
      answerShape: "fact",
      expected: `${switched.a}+${switched.b}`,
      itemCount: sum,
    };
  }

  const { a, b, sum } = withoutRepeat(() => drawPair(specFor(mode, setup)), pairKey, seen);
  return {
    ...base,
    a,
    b,
    sum,
    members: [
      { text: `${a} + ${b} =`, answer: sum },
      { text: `${b} + ${a} =`, answer: sum },
      { text: `${sum} − ${a} =`, answer: b },
      { text: `${sum} − ${b} =`, answer: a },
    ],
    answerShape: "members",
    expected: [sum, sum, b, a].join(","),
    itemCount: sum,
  };
};

export const promptFor = (q: FactQuestion, template?: string): string => {
  const filled = template
    ?.replaceAll("{a}", String(q.a))
    .replaceAll("{b}", String(q.b))
    .replaceAll("{sum}", String(q.sum))
    .replaceAll("{double}", String(q.helper?.sum ?? ""));
  if (filled) return filled;

  switch (q.mode) {
    case "near_up":
    case "near_down":
      return ta("fact.promptNear", { a: q.a, b: q.b });
    case "known_fact":
      return ta("fact.promptKnown", { a: q.a, b: q.b });
    case "family":
      return ta("fact.promptFamily", { a: q.a, b: q.b, sum: q.sum });
    case "commute":
      return ta("fact.promptCommute", { a: q.a, b: q.b });
    default:
      return ta("fact.promptDouble", { a: q.a });
  }
};


/**
 * On paper.
 *
 * Facts are already written arithmetic, so most of these print as themselves.
 * The two that do not are the ones whose answer is another *fact* rather than a
 * number, and those say so.
 */
export const printedFor = (q: FactQuestion): PrintedQuestion => {
  switch (q.mode) {
    case "commute":
      return {
        text: ta("fact.printedCommute", { a: q.a, b: q.b }),
        answer: `${q.b} + ${q.a} = ${q.sum}`,
      };
    case "family":
      return {
        text: ta("fact.printedFamily", { a: q.a, b: q.b, sum: q.sum }),
        answer: `${q.a}+${q.b}=${q.sum}; ${q.b}+${q.a}=${q.sum}; ${q.sum}-${q.a}=${q.b}; ${q.sum}-${q.b}=${q.a}`,
      };
    case "near_up":
    case "near_down":
      return {
        text: ta("fact.printedNear", { a: q.a, b: q.b }),
        answer: String(q.sum),
      };
    case "known_fact":
      return { text: ta("fact.printedKnown", { a: q.a, b: q.b }), answer: String(q.sum) };
    default:
      return { text: ta("fact.printedDouble", { a: q.a }), answer: String(q.sum) };
  }
};

/**
 * How this technique goes, for a sheet that has to teach it.
 *
 * Written for paper: no control is named, nothing is tapped, and each line is
 * something a child could do with a pencil or in their head. See `method` on
 * `WorksheetSource` for why this is not the lesson's own `stepByStep`.
 */
export const methodFor = (q: FactQuestion): string[] => {
  switch (q.mode) {
    case "near_up":
    case "near_down":
      return [ta("fact.methodNear1"), ta("fact.methodNear2")];
    case "known_fact":
      return [ta("fact.methodKnown1"), ta("fact.methodKnown2")];
    case "family":
      return [ta("fact.methodFamily1"), ta("fact.methodFamily2")];
    case "commute":
      return [ta("fact.methodCommute1"), ta("fact.methodCommute2")];
    default:
      return [ta("fact.hintDoubleTip"), ta("doubleLesson.retry")];
  }
};

export function factHints(
  q: FactQuestion,
  state: { revealed: boolean; kidTip?: string },
): string[] {
  switch (q.mode) {
    case "near_up":
    case "near_down": {
      /*
       * Up and down are different techniques, so they get different words.
       *
       * Both lessons used to be handed the same middle rung — "tap the double
       * first, this one sits right beside it" — which is true of both and
       * teaches neither. Which *side* of the double you are on is the entire
       * lesson, so the rung has to say it before the child taps anything.
       */
      const up = q.mode === "near_up";
      return composeHints(
        state.kidTip ?? ta("fact.hintNearTip"),
        state.revealed
          ? ta(up ? "fact.hintRevealedUp" : "fact.hintRevealedDown", { a: q.a, double: q.helper!.sum })
          : ta(up ? "fact.hintTapUp" : "fact.hintTapDown", { a: q.a }),
        ta(up ? "fact.hintOneMore" : "fact.hintOneLess", { double: q.helper!.sum, sum: q.sum }),
      );
    }
    case "known_fact":
      return composeHints(
        state.kidTip ?? ta("fact.hintKnownTip"),
        ta("fact.hintClosest", { a: q.a }),
        ta("fact.hintCountFrom", { double: q.helper!.sum, a: q.a, b: q.b }),
      );
    case "family":
      return composeHints(
        state.kidTip ?? ta("fact.hintFamilyTip"),
        ta("fact.hintFamily", { a: q.a, b: q.b, sum: q.sum }),
        ta("fact.hintFamilyExample", { a: q.a, b: q.b, sum: q.sum }),
      );
    case "commute":
      return composeHints(
        state.kidTip ?? ta("fact.hintCommuteTip"),
        ta("fact.hintStartsWith", { b: q.b }),
        // Stops short of pointing at a tile: choosing is the question.
        ta("fact.hintSwap"),
      );
    default:
      return composeHints(
        ta("doubleLesson.tip"),
        ta("doubleLesson.retry"),
        ta("doubleLesson.check"),
      );
  }
}

/** Four answers around the right one, never below zero. */
/** Four near misses, ordered by the question so they cannot be learned by position. */
export const choicesFor = (answer: number, seed: string): number[] => answerChoices(answer, seed);

export function figureFor(q: FactQuestion) {
  if (q.mode !== "doubles") return null;
  return (
    <svg role="img" aria-label={ta("doubleLesson.label", { n: q.a })}
      width={q.a * 16} height={34} className="text-slate-900">
      {Array.from({ length: q.sum }, (_, i) => (
        <circle key={i} cx={8 + (i % q.a) * 16} cy={i < q.a ? 8 : 25} r={5}
          stroke="currentColor" strokeWidth={1.5} fill={i < q.a ? "currentColor" : "none"} />
      ))}
    </svg>
  );
}

export const FactDeck: React.FC<ActivityProps<FactDeckParams>> = ({
  params,
  koda,
  onComplete,
  lesson,
}) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup: FactSetup = { ...params, ...params.question };
  const totalQuestions = setup.questionsPerRound ?? 5;
  const copy = playCopy(params);
  /** Practice takes the scaffolding away: no hints, no explanation, no voice. */
  const practising = isPractice(setup);
  const seen = useRef(new Set<string>());

  const [revealed, setRevealed] = useState(false);
  const [entry, setEntry] = useState("");
  const [members, setMembers] = useState<Record<number, string>>({});
  const nudge = useNudge(koda);
  const [nextStep, setNextStep] = useState<{ kind: string; kidMessage: string } | undefined>();

  const round = useSkillRound({
    koda,
    resumable: practising,
    totalQuestions,
    levelNumber: lesson?.levelNumber ?? 1,
    intro: practising ? undefined : copy.audioPrompt,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    nextQuestion: useCallback(
      (index: number, pace?: Pace) => modeAt<FactMode>(setup, index, "doubles") === "doubles"
        ? buildQuestion({ ...setup, pace }, index, seen.current)
        : pacedQuestion(setup, pace, seen.current, used => buildQuestion(setup, index, used)),
      [params],
    ),
    onComplete: (result) => {
      void koda.progress.nextStep().then((r) => setNextStep(r ?? undefined));
      onComplete(result);
    },
  });

  const question = round.question as FactQuestion;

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
    setRevealed(false);
    setEntry("");
    setMembers({});
    nudge.clear();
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
    setRevealed(false);
    setEntry("");
    setMembers({});
    nudge.clear();
  };



  const scaffold = koda.config.isEnabled("strategy_scaffold", true);
  /** A family may prefer four tiles to a pad. Read here, which is what makes it
   *  a setting rather than a line in a manifest. */
  const answerInput = koda.config.get<string>("answerInput", "pad");


  /**
   * Show the double this fact leans on.
   *
   * A support, and reported as one. The child is not answering — they are
   * fetching the fact the strategy is built on, which is exactly the behaviour
   * the lesson wants. Scoring it would mark them down for doing the thing.
   */
  const revealHelper = () => {
    if (revealed || round.feedback) return;
    setRevealed(true);
    round.useSupport("walkthrough");
    playChrome(koda, "clink");
  };

  const chooseHelper = (fact: Fact) => {
    if (round.feedback) return;
    if (!sameFact(fact, question.helper!)) {
      // A wrong route, not a wrong answer: the child has not said what the
      // total is, so nothing may be filed against them for it.
      guide.stumbled();
      nudge.refuse(
        ta("fact.refuseNotClose", { fa: fact.a, fb: fact.b, a: question.a, b: question.b }),
      );
      return;
    }
    setRevealed(true);
    round.useSupport("walkthrough");
    playChrome(koda, "success");
  };

  const submitNumber = (value: number) => {
    if (round.feedback) return;
    const correct = value === question.sum;
    if (!correct) setEntry("");
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();
    submit({
      correct,
      given: String(value),
      errorKind: correct ? undefined : Math.abs(value - question.sum) === 1 ? "off_by_one" : "off_by_more",
      title: correct ? ta("fact.rightTitle") : question.mode === "doubles" && !practising ? ta("countAgain") : ta("notQuite"),
      message: !correct && question.mode === "doubles"
        ? ta("doubleLesson.retry")
        : correct && question.helper
          ? ta("fact.rightNear", { h: question.helper.a, double: question.helper.sum, a: question.a, b: question.b, sum: question.sum })
          : ta("aAndBIs", { a: question.a, b: question.b, sum: question.sum }),
    });
  };

  const chooseFact = (fact: Fact) => {
    if (round.feedback) return;
    const correct = `${fact.a}+${fact.b}` === question.expected;
    // Choosing the fact they were shown is not a random miss — it is the
    // misunderstanding this lesson is named after.
    const restated = fact.a === question.a && fact.b === question.b;
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();
    submit({
      correct,
      given: `${fact.a}+${fact.b}`,
      errorKind: correct ? undefined : restated ? "reversed" : "off_by_more",
      title: correct ? ta("fact.commuteTitle") : ta("lookAgain"),
      message: correct
        ? ta("fact.commuteRight", { a: question.a, b: question.b, sum: question.sum })
        : restated
          ? ta("fact.restated")
          : ta("fact.otherWay", { a: question.a, b: question.b }),
    });
  };

  const checkMembers = () => {
    if (round.feedback) return;
    const missing = question.members!.filter((_, i) => (members[i] ?? "") === "");
    if (missing.length > 0) {
      guide.stumbled();
      nudge.refuse(ta("fact.refuseEmpty", { count: missing.length }));
      return;
    }
    const given = question.members!.map((_, i) => members[i] ?? "");
    const correct = given.join(",") === question.members!.map((m) => String(m.answer)).join(",");
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();
    submit({
      correct,
      given: given.join(","),
      errorKind: correct ? undefined : "off_by_more",
      title: correct ? ta("fact.familyTitle") : ta("checkAgain"),
      message: ta("fact.familyMessage", { a: question.a, b: question.b, sum: question.sum }),
    });
  };

  const prompt = promptFor(question, copy.prompts?.default);
  const needsHelper = question.mode === "near_up" || question.mode === "near_down";
  const picking = question.mode === "known_fact" && !revealed;

  /*
   * The coach: the same ladder, offered rather than waited for.
   *
   * `hints` is built once and handed to both — the Hint button shows it and
   * the coach raises it — so a child meets one set of words however the help
   * arrived, rather than two systems with two vocabularies.
   */
  const hints = practising ? [] : factHints(question, { revealed, kidTip: copy.kidTip });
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
    [question.a, question.b],
  );
  const guide = useGuide({
    hintPopup: true,
    koda,
    enabled: guided,
    setup: guideCfg,
    questionId: question.id,
    rungs: round.attempt > 1 && teaching.safeHints ? teaching.safeHints : hints,
    target: -1,
    progress: revealed ? 1 : 0,
    done: false,
    paused: Boolean(round.feedback || round.score || teaching.walkthrough),
    useSupport: round.useSupport,
  });

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={ta("fact.title")}
      round={round}
      totalQuestions={totalQuestions}
      prompt={prompt}
      iconName={question.mode === "family" ? "gem" : "zap"}
      iconTone="pink"
      tagLabels={tagLabelsFrom(koda)}
      nudge={nudge.message}
      hints={hints}
      guide={practising ? undefined : guide}
      guideExample={teaching.example}
      retryVisual={teaching.retryVisual}
      together={teaching.together}
      guideMethod={copy.stepByStep}
      onStartOver={
        !round.feedback && (revealed || entry !== "" || Object.values(members).some((v) => v !== "")) ? restart : undefined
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
        <div className={`${SCENE} p-5 sm:p-7 flex flex-col items-center justify-center gap-4 min-h-[190px]`}>
          {/* The fact itself, big enough to be the thing on the screen. */}
          <p className="text-4xl sm:text-5xl font-black tabular-nums text-ink">
            <span className={ADDEND_A.text}>{question.a}</span>
            <span className="text-ink/35"> + </span>
            <span className={ADDEND_B.text}>{question.b}</span>
            {question.answerShape === "number" && <span className="text-ink/35"> = ?</span>}
          </p>

          {question.mode === "doubles" && scaffold && (
            <DoubleRows n={question.a} />
          )}

          {needsHelper &&
            (revealed ? (
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={SPRING.enter}
                className={`text-xl font-black tabular-nums ${TOTAL.text}`}
              >
                {question.helper!.a} + {question.helper!.a} = {question.helper!.sum}
              </motion.p>
            ) : (
              <motion.button
                type="button"
                onClick={revealHelper}
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.94 }}
                transition={SPRING.tap}
                aria-label={ta("fact.showDouble", { a: question.a })}
                className={themeSystem.button("secondary", "md")}
              >
                {ta("fact.iKnow", { a: question.a })}
              </motion.button>
            ))}

          {picking && (
            <div className="flex flex-wrap justify-center gap-2.5">
              {question.helpers!.map((fact) => (
                <motion.button
                  key={`${fact.a}+${fact.b}`}
                  type="button"
                  onClick={() => chooseHelper(fact)}
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.92 }}
                  transition={SPRING.tap}
                  aria-label={ta("fact.helperLabel", { a: fact.a, b: fact.b })}
                  className={themeSystem.button("secondary", "choice", "min-w-[6rem]")}
                >
                  {fact.a} + {fact.b}
                </motion.button>
              ))}
            </div>
          )}

          {question.mode === "known_fact" && revealed && (
            <p className={`text-xl font-black tabular-nums ${TOTAL.text}`}>
              {question.helper!.a} + {question.helper!.b} = {question.helper!.sum}
            </p>
          )}

          {question.answerShape === "members" && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full max-w-md">
              {question.members!.map((m, i) => (
                <label key={i} className="flex items-center justify-end gap-2 text-xl font-black tabular-nums text-ink">
                  <span>{m.text}</span>
                  <input
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={members[i] ?? ""}
                    onChange={(e) =>
                      setMembers((prev) => ({
                        ...prev,
                        [i]: e.target.value.replace(/[^0-9]/g, "").slice(0, 3),
                      }))
                    }
                    disabled={Boolean(round.feedback)}
                    aria-label={ta("fact.answerFor", { fact: m.text.replace("−", ta("minusWord")).replace("+", ta("plusWord")) })}
                    className={themeSystem.field("md", "w-16 text-center text-xl font-black tabular-nums")}
                  />
                </label>
              ))}
            </div>
          )}
        </div>

        {question.answerShape === "fact" && (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {question.choices!.map((fact) => (
              <motion.button
                key={`${fact.a}+${fact.b}`}
                type="button"
                onClick={() => chooseFact(fact)}
                disabled={Boolean(round.feedback)}
                whileHover={{ scale: 1.06, y: -2 }}
                whileTap={{ scale: 0.9 }}
                transition={SPRING.tap}
                aria-label={ta("aPlusB", { a: fact.a, b: fact.b })}
                className={themeSystem.button("secondary", "choice", "min-w-[6.5rem]")}
              >
                {fact.a} + {fact.b}
              </motion.button>
            ))}
          </div>
        )}

        {question.answerShape === "members" && (
          <div className="flex justify-center">
            <motion.button
              type="button"
              onClick={checkMembers}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              transition={SPRING.tap}
              className={themeSystem.button("primary", "lg")}
            >
              {ta("check")}
            </motion.button>
          </div>
        )}

        {question.answerShape === "number" && !picking && (
          answerInput === "choices" ? (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              {choicesFor(question.sum, question.id).map((n) => (
                <motion.button
                  key={n}
                  type="button"
                  onClick={() => submitNumber(n)}
                  disabled={Boolean(round.feedback)}
                  whileHover={{ scale: 1.08, y: -2 }}
                  whileTap={{ scale: 0.88 }}
                  transition={SPRING.tap}
                  className={themeSystem.button("secondary", "choice")}
                >
                  {n}
                </motion.button>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-center gap-3">
                <span
                  className={`min-w-[5rem] h-14 px-4 rounded-2xl border-2 border-dashed ${CHANGE.border} flex items-center justify-center text-3xl font-black tabular-nums text-ink`}
                  aria-label={entry ? ta("answerIs", { value: entry }) : ta("answerEmpty")}
                >
                  {entry || <span className="text-ink/25">?</span>}
                </span>
              </div>
              <NumberPad
                onDigit={(d) => setEntry((v) => `${v}${d}`.slice(0, 3))}
                onDelete={() => setEntry((v) => v.slice(0, -1))}
                disabled={Boolean(round.feedback)}
              />
              <div className="flex justify-center">
                <motion.button
                  type="button"
                  onClick={() => (entry === "" ? nudge.refuse(ta("typeFirst")) : submitNumber(Number(entry)))}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.94 }}
                  transition={SPRING.tap}
                  className={themeSystem.button("primary", "lg")}
                >
                  {ta("check")}
                </motion.button>
              </div>
            </div>
          )
        )}
      </div>
      </>}
    </SkillRound>
  );
};
