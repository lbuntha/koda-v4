import { usePracticeSetup } from "../internal/practice";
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
import { BLOCK_FLAT, BLOCK_ROD, BLOCK_UNIT, SCENE } from "../internal/data/additionLayout";
import { useNudge } from "../internal/ui/useNudge";
import { speechRate, tagLabelsFrom } from "../internal/data/additionChrome";
import { isPractice, modeAt, type PracticeSetup } from "../../kit";
import {
  digitsOf,
  drawPair,
  pairKey,
  withoutRepeat,
  type PairSpec,
} from "../internal/data/additionNumbers";
import { ta } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

/**
 * Flats, rods and units — the size of a number, made of things you can move.
 *
 * The blocks are in proportion to each other rather than to the screen: a rod
 * is visibly ten units and a flat is visibly ten rods, because a picture whose
 * pieces are not in that ratio is a diagram of place value rather than a model
 * of it, and a child can only *see* the exchange if the ten really is ten.
 *
 * Five modes on one yard. Two of them are about building a number; two are
 * about the tens and hundreds you can build with one kind of block alone; and
 * two are the exchange itself — the moment ten of one thing becomes one of the
 * next, which is the whole of regrouping and the reason the column algorithm
 * later works at all.
 */

export type BlockMode =
  | "build_add"
  | "multiples_ten"
  | "multiples_hundred"
  | "trade_ones"
  | "trade_tens";

export type Place = "hundreds" | "tens" | "ones";

export interface Built {
  hundreds: number;
  tens: number;
  ones: number;
}

export interface BlockSetup extends PracticeSetup {
  mode?: BlockMode;
  addendRange?: [number, number];
  aRange?: [number, number];
  bRange?: [number, number];
  sumMax?: number;
  questionsPerRound?: number;
}

export interface BlockYardParams extends BlockSetup {
  question?: BlockSetup;
}

export interface BlockQuestion extends RoundQuestion {
  mode: BlockMode;
  a: number;
  b: number;
  sum: number;
  /** Which blocks the tray offers. A tens lesson offers only rods. */
  offers: Place[];
  /** What the yard starts with. Empty when the child builds it themselves. */
  start: Built;
  /** Whether the yard arrives holding ten of something that must be exchanged. */
  trades: boolean;
}

const VALUE: Record<Place, number> = { hundreds: 100, tens: 10, ones: 1 };
const valueOf = (b: Built): number => b.hundreds * 100 + b.tens * 10 + b.ones;
const EMPTY: Built = { hundreds: 0, tens: 0, ones: 0 };

const DEFAULT_SPEC: Record<BlockMode, PairSpec> = {
  build_add: { addendRange: [11, 88], regroup: "never" },
  multiples_ten: { addendRange: [10, 90], multipleOf: 10, sumMax: 100 },
  multiples_hundred: { addendRange: [100, 900], multipleOf: 100, sumMax: 1000 },
  trade_ones: { addendRange: [15, 89], regroup: "ones" },
  trade_tens: { addendRange: [150, 890], regroup: "tens" },
};

const OFFERS: Record<BlockMode, Place[]> = {
  build_add: ["tens", "ones"],
  multiples_ten: ["tens"],
  multiples_hundred: ["hundreds"],
  trade_ones: ["tens", "ones"],
  trade_tens: ["hundreds", "tens"],
};

const declared = (setup: BlockSetup): PairSpec => {
  const out: PairSpec = {};
  if (setup.addendRange) out.addendRange = setup.addendRange;
  if (setup.aRange) out.aRange = setup.aRange;
  if (setup.bRange) out.bRange = setup.bRange;
  if (setup.sumMax !== undefined) out.sumMax = setup.sumMax;
  return out;
};

export const specFor = (mode: BlockMode, setup: BlockSetup): PairSpec => {
  const spec: PairSpec = { ...DEFAULT_SPEC[mode], ...declared(setup) };
  // What each mode *is*. A lesson may narrow the numbers; it may not remove the
  // exchange from an exchange lesson, or put one into a lesson without it.
  if (mode === "build_add") spec.regroup = "never";
  if (mode === "trade_ones") spec.regroup = "ones";
  if (mode === "trade_tens") spec.regroup = "tens";
  if (mode === "multiples_ten") spec.multipleOf = 10;
  if (mode === "multiples_hundred") spec.multipleOf = 100;
  return spec;
};

export const buildQuestion = (
  setup: BlockSetup,
  index: number,
  seen: Set<string>,
): BlockQuestion => {
  const mode = modeAt<BlockMode>(setup, index, "build_add");
  const { a, b, sum } = withoutRepeat(() => drawPair(specFor(mode, setup)), pairKey, seen);
  const trades = mode === "trade_ones" || mode === "trade_tens";
  const da = digitsOf(a);
  const db = digitsOf(b);

  return {
    id: `q${index}-${Date.now().toString(36)}`,
    taskKind: `blocks_${mode}`,
    mode,
    a,
    b,
    sum,
    offers: OFFERS[mode],
    /*
     * An exchange lesson starts with both numbers already tipped into the yard,
     * column by column and deliberately un-carried — twelve ones sitting in the
     * ones column is the thing the lesson is about. A building lesson starts
     * empty, because there the work is making the number at all.
     */
    start: trades
      ? { hundreds: da.hundreds + db.hundreds, tens: da.tens + db.tens, ones: da.ones + db.ones }
      : EMPTY,
    trades,
    expected: String(sum),
    itemCount: sum,
  };
};

export const promptFor = (q: BlockQuestion, template?: string): string => {
  const filled = template
    ?.replaceAll("{a}", String(q.a))
    .replaceAll("{b}", String(q.b))
    .replaceAll("{sum}", String(q.sum));
  if (filled) return filled;

  switch (q.mode) {
    case "trade_ones":
      return ta("blocks.promptTradeOnes", { a: q.a, b: q.b });
    case "trade_tens":
      return ta("blocks.promptTradeTens", { a: q.a, b: q.b });
    case "multiples_ten":
      return ta("blocks.promptTens", { a: q.a, b: q.b });
    case "multiples_hundred":
      return ta("blocks.promptHundreds", { a: q.a, b: q.b });
    default:
      return ta("blocks.prompt", { a: q.a, b: q.b });
  }
};


/**
 * On paper.
 *
 * Every mode already names both numbers; what changes is the instruction about
 * how to build the answer, which is the technique and so is kept.
 */
export const printedFor = (q: BlockQuestion): PrintedQuestion => {
  const answer = String(q.sum);
  switch (q.mode) {
    case "trade_ones":
      return { text: ta("blocks.printedTradeOnes", { a: q.a, b: q.b }), answer };
    case "trade_tens":
      return { text: ta("blocks.printedTradeTens", { a: q.a, b: q.b }), answer };
    case "multiples_ten":
      return { text: ta("blocks.printedTens", { a: q.a, b: q.b }), answer };
    case "multiples_hundred":
      return { text: ta("blocks.printedHundreds", { a: q.a, b: q.b }), answer };
    default:
      return { text: `${q.a} + ${q.b} =`, answer };
  }
};

/**
 * How this technique goes, for a sheet that has to teach it.
 *
 * Written for paper: no control is named, nothing is tapped, and each line is
 * something a child could do with a pencil or in their head. See `method` on
 * `WorksheetSource` for why this is not the lesson's own `stepByStep`.
 */
export const methodFor = (q: BlockQuestion): string[] => {
  switch (q.mode) {
    case "trade_ones":
      return [ta("blocks.methodTradeOnes1"), ta("blocks.methodTradeOnes2")];
    case "trade_tens":
      return [ta("blocks.methodTradeTens1"), ta("blocks.methodTradeTens2")];
    case "multiples_ten":
      return [ta("blocks.methodTens1"), ta("blocks.methodTens2")];
    case "multiples_hundred":
      return [ta("blocks.methodHundreds1"), ta("blocks.methodHundreds2")];
    default:
      return [ta("blocks.method1"), ta("blocks.method2")];
  }
};


/**
 * The blocks, drawn for a pencil.
 *
 * Tens as rods and ones as squares, which is the whole argument of the lesson:
 * ten ones and one ten are the same amount and look different. The child rings
 * the ten they make, so the blocks are printed and nothing is filled in.
 *
 * `null` above two digits. Three hundred and ninety as thirty-nine rods is a
 * page of ink and nothing a child can count — the modes that reach that far are
 * taught with the written method by then, and their sheets say so in words.
 */
export const figureFor = (q: BlockQuestion): React.ReactNode | null => {
  if (q.a > 99 || q.b > 99) return null;

  const pile = (n: number, key: string) => {
    const tens = Math.floor(n / 10);
    const ones = n % 10;
    return (
      <span key={key} className="inline-flex items-end gap-1">
        {Array.from({ length: tens }, (_, i) => (
          <span key={`t${i}`} className="inline-block h-9 w-2.5 border border-slate-900" />
        ))}
        {ones > 0 && (
          <span className="inline-grid grid-flow-col grid-rows-5 gap-0.5">
            {Array.from({ length: ones }, (_, i) => (
              <span key={`o${i}`} className="inline-block h-1.5 w-1.5 border border-slate-900" />
            ))}
          </span>
        )}
      </span>
    );
  };

  return (
    <span className="inline-flex items-end gap-3">
      {pile(q.a, "a")}
      <span className="text-[15px] font-bold">+</span>
      {pile(q.b, "b")}
    </span>
  );
};

/** Ten of something waiting to become one of the next thing up. */
export const readyToBundle = (built: Built): Place | null => {
  if (built.ones >= 10) return "ones";
  if (built.tens >= 10) return "tens";
  return null;
};

export function blockHints(
  q: BlockQuestion,
  state: { built: Built; kidTip?: string },
): string[] {
  const bundle = readyToBundle(state.built);
  const have = valueOf(state.built);

  if (q.trades) {
    return composeHints(
      state.kidTip ?? ta("blocks.hintTradeTip"),
      bundle === "ones"
        ? ta("blocks.hintBundleOnes", { ones: state.built.ones })
        : bundle === "tens"
          ? ta("blocks.hintBundleTens", { tens: state.built.tens })
          : ta("blocks.hintNothing"),
      // The trade is the technique, so the last rung is the trade — not the
      // total, which these lessons reach by tidying rather than by adding.
      ta("blocks.hintTraded", { a: q.a, b: q.b, sum: q.sum }),
    );
  }

  /* Whole tens and whole hundreds are added *as units* — four tens and three
     tens is seven tens — which is a different move from building a number out
     of mixed blocks, and used to be given the same words. */
  const asUnits = q.mode === "multiples_ten" || q.mode === "multiples_hundred";
  const unit = q.mode === "multiples_hundred" ? 100 : 10;

  return composeHints(
    state.kidTip ?? ta("blocks.hintTip"),
    have === 0
      ? asUnits
        ? ta(unit === 100 ? "blocks.hintDropHundreds" : "blocks.hintDropTens", { a: q.a / unit, b: q.b / unit })
        : ta("blocks.hintStart", { a: q.a })
      : have < q.sum
        ? ta("blocks.hintNeedMore", { have, more: q.sum - have })
        : have > q.sum
          ? ta("blocks.hintTooMany", { have, over: have - q.sum })
          : ta("blocks.hintThatIs", { sum: q.sum }),
    asUnits
      ? ta("blocks.hintUnits", { a: q.a / unit, b: q.b / unit, units: q.sum / unit, sum: q.sum })
      // Read off the blocks, place by place: that is what building them was for.
      : ta("blocks.hintReads", { sum: q.sum }),
  );
}

/* -------------------------------------------------------------------------- */
/* Blocks                                                                      */
/* -------------------------------------------------------------------------- */

const BLOCK_CLASS: Record<Place, string> = {
  hundreds: BLOCK_FLAT,
  tens: BLOCK_ROD,
  ones: BLOCK_UNIT,
};

/** "Hundred flat", in the language on screen. */
const blockName = (p: Place): string => ta(`blocks.name.${p}`);

/**
 * One block, drawn so its value can be counted rather than taken on trust.
 *
 * A rod shows its ten segments and a flat shows its ten rods. Without that a
 * child is told the rod is ten; with it, they can check.
 */
const Block: React.FC<{
  place: Place;
  tone: string;
  onTap?: () => void;
  label: string;
  /** The block the coach is pointing at. */
  lit?: boolean;
}> = ({ place, tone, onTap, label, lit = false }) => (
  <motion.button
    type="button"
    onClick={onTap}
    disabled={!onTap}
    whileHover={onTap ? { scale: 1.06 } : undefined}
    whileTap={onTap ? { scale: 0.9 } : undefined}
    initial={{ opacity: 0, scale: 0.6 }}
    animate={{ opacity: 1, scale: 1 }}
    transition={SPRING.enter}
    aria-label={lit ? ta("blocks.addNext", { label }) : label}
    className={`${BLOCK_CLASS[place]} rounded-md border-2 ${tone} relative overflow-hidden shrink-0${
      lit ? " ring-4 ring-indigo-500 animate-pulse" : ""
    }`}
  >
    {place === "tens" &&
      Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className="absolute left-0 right-0 border-t border-white/40"
          style={{ top: `${((i + 1) / 10) * 100}%` }}
        />
      ))}
    {place === "hundreds" &&
      Array.from({ length: 9 }, (_, i) => (
        <span
          key={i}
          className="absolute top-0 bottom-0 border-l border-white/40"
          style={{ left: `${((i + 1) / 10) * 100}%` }}
        />
      ))}
  </motion.button>
);

export const BlockYard: React.FC<ActivityProps<BlockYardParams>> = ({
  params,
  koda,
  onComplete,
  lesson,
}) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup = usePracticeSetup<BlockSetup>({ ...params, ...params.question });
  const totalQuestions = setup.questionsPerRound ?? 5;
  const copy = playCopy(params);
  /** Practice takes the scaffolding away: no hints, no explanation, no voice. */
  const practising = isPractice(setup);
  const seen = useRef(new Set<string>());

  const [built, setBuilt] = useState<Built>(EMPTY);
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
      (index: number, pace?: Pace) => pacedQuestion(setup, pace, seen.current,
        used => buildQuestion(setup, index, used)),
      [params, setup],
    ),
    onComplete: (result) => {
      void koda.progress.nextStep().then((r) => setNextStep(r ?? undefined));
      onComplete(result);
    },
  });

  const question = round.question as BlockQuestion;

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
    setBuilt(question.start);
    nudge.clear();
  }, [question.id, question.start]);

  /*
   * Put the work back the way this question started.
   *
   * The same lines the effect above runs when a new question arrives, called
   * from a button instead. A wrong answer keeps the child on the same question,
   * and without this the board they got wrong is still in front of them with no
   * way back except undoing every move by hand.
   */
  const restart = (): void => {
    setBuilt(question.start);
    nudge.clear();
  };



  // Practice says nothing at all, on top of the family's own voice switch.
  const speaks = !practising && koda.config.isEnabled("audio_speech", true);
  const showsTotal = koda.config.isEnabled("running_total_badge", true);
  const scaffold = koda.config.isEnabled("strategy_scaffold", true);


  const place = (p: Place) => {
    if (round.feedback) return;
    setBuilt((prev) => ({ ...prev, [p]: prev[p] + 1 }));
    koda.haptics.tap();
    playChrome(koda, "clink");
  };

  const takeBack = (p: Place) => {
    if (round.feedback) return;
    setBuilt((prev) => ({ ...prev, [p]: Math.max(0, prev[p] - 1) }));
    playChrome(koda, "pop");
  };

  const bundle = () => {
    const ready = readyToBundle(built);
    if (!ready || round.feedback) return;
    setBuilt((prev) =>
      ready === "ones"
        ? { ...prev, ones: prev.ones - 10, tens: prev.tens + 1 }
        : { ...prev, tens: prev.tens - 10, hundreds: prev.hundreds + 1 },
    );
    playChrome(koda, "success");
    koda.haptics.success();
    if (speaks) {
      void koda.speech.say(
        ta(ready === "ones" ? "blocks.saidOnes" : "blocks.saidTens"),
        speechRate(koda),
      );
    }
  };

  const check = () => {
    if (round.feedback) return;
    const ready = readyToBundle(built);
    if (ready) {
      /*
       * Refused rather than marked wrong. The value in the yard is already the
       * right number — twelve ones *is* twelve — but the child has not finished
       * the thing the lesson is about, and scoring it would say they got the
       * arithmetic wrong when they got the exchange unfinished.
       */
      guide.stumbled();
      nudge.refuse(
        ready === "ones"
          ? ta("blocks.refuseOnes", { ones: built.ones })
          : ta("blocks.refuseTens", { tens: built.tens }),
      );
      return;
    }

    const have = valueOf(built);
    if (have === 0) {
      guide.stumbled();
      nudge.refuse(ta("blocks.refuseEmpty"));
      return;
    }

    const correct = have === question.sum;
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();
    submit({
      correct,
      given: String(have),
      errorKind: correct
        ? undefined
        : Math.abs(have - question.sum) % 10 === 0
          ? "place_value"
          : "off_by_more",
      title: correct ? ta("blocks.rightTitle") : ta("notQuite"),
      message: correct
        ? ta("aAndBIs", { a: question.a, b: question.b, sum: question.sum })
        : ta("blocks.wrong", { have, a: question.a, b: question.b, sum: question.sum }),
    });
  };

  const prompt = promptFor(question, copy.prompts?.default);
  const ready = readyToBundle(built);
  const columns: Place[] = ["hundreds", "tens", "ones"];

  /*
   * The coach: the same ladder, offered rather than waited for.
   *
   * `hints` is built once and handed to both — the Hint button shows it and
   * the coach raises it — so a child meets one set of words however the help
   * arrived, rather than two systems with two vocabularies.
   */
  const hints = practising ? [] : blockHints(question, { built, kidTip: copy.kidTip });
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
    /*
     * The block to reach for next: the biggest place still short of the target.
     *
     * Biggest first, because that is the technique — a number is built out of
     * its hundreds, then its tens, then its ones, and a child who starts with
     * units is counting rather than building.
     */
    target: (() => {
      const want = digitsOf(question.sum);
      const short = (["hundreds", "tens", "ones"] as const).find(
        (place) => built[place] < want[place],
      );
      return short ? question.offers.indexOf(short) : -1;
    })(),
    /*
     * Blocks the learner moved, measured against what the question seeded.
     *
     * The yard opens holding `question.start`, so counting the blocks in it
     * told the coach a child who had touched nothing was already mid-flow —
     * and it stepped in at five seconds instead of seven. Progress means
     * effort, everywhere; see FrameFill, which had the same trap.
     */
    progress:
      Math.abs(built.hundreds - question.start.hundreds) +
      Math.abs(built.tens - question.start.tens) +
      Math.abs(built.ones - question.start.ones),
    done: false,
    paused: Boolean(round.feedback || round.score || teaching.walkthrough),
    useSupport: round.useSupport,
  });

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={ta("blocks.title")}
      round={round}
      totalQuestions={totalQuestions}
      prompt={prompt}
      iconName="boxes"
      iconTone="purple"
      tagLabels={tagLabelsFrom(koda)}
      nudge={nudge.message}
      hints={hints}
      guide={practising ? undefined : guide}
      guideExample={teaching.example}
      retryVisual={teaching.retryVisual}
      together={teaching.together}
      guideMethod={copy.stepByStep}
      onStartOver={
        !round.feedback && (JSON.stringify(built) !== JSON.stringify(question.start)) ? restart : undefined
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
        {scaffold && !question.trades && (
          <p className="text-center text-sm font-bold text-ink/60 tabular-nums">
            <span className={ADDEND_A.text}>{question.a}</span> and{" "}
            <span className={ADDEND_B.text}>{question.b}</span>
          </p>
        )}

        <div className={`${SCENE} p-4 sm:p-6 space-y-4`}>
          {/* The yard: one column per place, so a block can only ever sit where
              its value belongs. */}
          {/* Three columns of blocks, and a hundred-flat is 104px wide on its
              own — on a 360px screen that is the whole width once the scene's
              padding is counted. The yard scrolls sideways rather than the
              page, which is the rule for any content this wide. */}
          <div className="overflow-x-auto -mx-1 px-1">
            <div className="grid grid-cols-3 gap-2 sm:gap-4 min-h-[150px] min-w-[19rem]">
            {columns.map((p) => (
              <div key={p} className="flex flex-col items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-ink/45">
                  {p}
                </span>
                <div className="flex flex-wrap items-end justify-center gap-1 min-h-[120px] content-end">
                  {Array.from({ length: built[p] }, (_, i) => (
                    <Block
                      key={i}
                      place={p}
                      tone={
                        p === "hundreds"
                          ? "bg-violet-500 border-violet-300"
                          : p === "tens"
                            ? "bg-sky-500 border-sky-300"
                            : "bg-emerald-500 border-emerald-300"
                      }
                      label={ta("blocks.inYard", { block: blockName(p), n: i + 1 })}
                      onTap={round.feedback ? undefined : () => takeBack(p)}
                    />
                  ))}
                </div>
                <span className={`text-lg font-black tabular-nums ${TOTAL.text}`}>{built[p]}</span>
                </div>
              ))}
            </div>
          </div>

          {showsTotal && (
            <motion.p
              key={valueOf(built)}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING.celebrate}
              aria-live="polite"
              className={`text-center text-4xl font-black tabular-nums ${TOTAL.text}`}
            >
              {valueOf(built)}
            </motion.p>
          )}
        </div>

        {/* The tray. An exchange lesson has nothing to add — its blocks are
            already in the yard, and the work is turning ten into one. */}
        {!question.trades && (
          <div className="flex flex-wrap items-end justify-center gap-4">
            {question.offers.map((p) => (
              <div key={p} className="flex flex-col items-center gap-1">
                <Block
                  place={p}
                  tone={
                    p === "hundreds"
                      ? "bg-violet-400 border-violet-200"
                      : p === "tens"
                        ? "bg-sky-400 border-sky-200"
                        : "bg-emerald-400 border-emerald-200"
                  }
                  label={ta(`blocks.add.${p}`)}
                  lit={guide.target === question.offers.indexOf(p)}
                  onTap={round.feedback ? undefined : () => place(p)}
                />
                <span className="text-xs font-bold text-ink/50 tabular-nums">+{VALUE[p]}</span>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-3">
          {ready && (
            <motion.button
              type="button"
              onClick={bundle}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.94 }}
              transition={SPRING.tap}
              aria-label={ta(ready === "ones" ? "blocks.bundleOnes" : "blocks.bundleTens")}
              className={themeSystem.button("success", "lg", CHANGE.border)}
            >
              {ta(ready === "ones" ? "blocks.bundleOnes" : "blocks.bundleTens")}
            </motion.button>
          )}
          <motion.button
            type="button"
            onClick={check}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.94 }}
            transition={SPRING.tap}
            className={themeSystem.button("primary", "lg")}
          >
            {ta("check")}
          </motion.button>
        </div>
      </div>
      </>}
    </SkillRound>
  );
};
