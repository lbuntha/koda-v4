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
import { ADDEND_B, CHANGE } from "../internal/data/additionPalette";
import { SCENE } from "../internal/data/additionLayout";
import { useNudge } from "../internal/ui/useNudge";
import { speechRate, tagLabelsFrom } from "../internal/data/additionChrome";
import { isPractice, modeAt, type PracticeSetup } from "../../kit";
import { NumberPad } from "../internal/ui/NumberPad";
import {
  digitsOf,
  drawPair,
  numberWord,
  pairKey,
  shuffle,
  withoutRepeat,
  type PairSpec,
} from "../internal/data/additionNumbers";
import { ta } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

/**
 * A number line you jump along, and the arcs stay where you put them.
 *
 * **Why this is not `counting/numberline`.** The registry rule says to check for
 * an existing interaction before writing a second one, so here is the answer.
 * `FroggySkip` hops a fixed step towards a target and speaks each pad it lands
 * on: the line is the scenery and the counting is the lesson. This records
 * *jumps of a size the child chooses*, keeps every arc on screen, and asks
 * questions about the arcs — which one reaches the next ten, whether two of
 * them together land on the answer, what happens if you jump too far and come
 * back. The line is the lesson. Sharing one component would mean one of the two
 * carrying a mode it never uses.
 *
 * Six modes on two kinds of line, and which kind decides how a child answers:
 *
 * - **A ticked line** shows the numbers, so the answer is produced by jumping —
 *   arrive at the total, or choose the jump that reaches the next ten.
 * - **An open line** has no numbers to read off, so after the jumps the child
 *   says where they landed. That is the whole skill: on an open line you have
 *   to know, because nothing on screen will tell you.
 */

export type JumpMode =
  | "path"
  | "open"
  | "bridge_ten"
  | "bridge_hundred"
  | "compensate"
  | "jump_tens_ones";

/** How a mode is answered. Follows from the line, not from the mode's name. */
type AnswerKind = "arrival" | "jump" | "landing";

export interface JumpSetup extends PracticeSetup {
  mode?: JumpMode;
  aRange?: [number, number];
  bRange?: [number, number];
  addendRange?: [number, number];
  sumMax?: number;
  questionsPerRound?: number;
}

export interface JumpLineParams extends JumpSetup {
  question?: JumpSetup;
}

export interface JumpQuestion extends RoundQuestion {
  mode: JumpMode;
  a: number;
  b: number;
  sum: number;
  /** Where the marker starts. */
  from: number;
  /** The stretch of line on screen. */
  min: number;
  max: number;
  /** Spacing of labelled ticks. 0 is an open line — no numbers to read off. */
  ticks: number;
  /** The jumps offered, in the order they are shown. Negative jumps go back. */
  offered: number[];
  /** The jumps that must be made, in any order. */
  required: number[];
  answerKind: AnswerKind;
}

const DEFAULT_SPEC: Record<JumpMode, PairSpec> = {
  path: { aRange: [1, 10], bRange: [1, 5], sumMax: 20 },
  open: { aRange: [10, 40], bRange: [2, 9] },
  // Not already on a ten, or there is nothing to reach for.
  bridge_ten: { aRange: [11, 89], bRange: [1, 9] },
  bridge_hundred: { aRange: [110, 890], bRange: [1, 99] },
  compensate: { aRange: [21, 79], bRange: [11, 89], endsIn: [8, 9] },
  jump_tens_ones: { addendRange: [11, 88], regroup: "never" },
};

const declared = (setup: JumpSetup): PairSpec => {
  const out: PairSpec = {};
  if (setup.addendRange) out.addendRange = setup.addendRange;
  if (setup.aRange) out.aRange = setup.aRange;
  if (setup.bRange) out.bRange = setup.bRange;
  if (setup.sumMax !== undefined) out.sumMax = setup.sumMax;
  return out;
};

/** Every multiple of `unit` inside a range, inclusive. */
const multiplesWithin = (lo: number, hi: number, unit: number): number[] => {
  const out: number[] = [];
  for (let v = Math.ceil(lo / unit) * unit; v <= hi; v += unit) out.push(v);
  return out;
};

export const specFor = (mode: JumpMode, setup: JumpSetup): PairSpec => {
  const spec: PairSpec = { ...DEFAULT_SPEC[mode], ...declared(setup) };
  // What each mode *is*, which a lesson may narrow but not remove.
  if (mode === "compensate") spec.endsIn = [8, 9];
  if (mode === "jump_tens_ones") spec.regroup = "never";

  /*
   * A bridging question cannot start on the round number it is reaching for —
   * there would be nothing to reach, and the right jump would be zero.
   *
   * Declared as an exclusion rather than retried after the fact. The retry that
   * was here drew again from the same range, which can land on another multiple
   * of ten just as easily; it passed for a while and then produced 80. A
   * constraint the generator is told about is checked on every draw, which is
   * the whole reason `PairSpec` exists.
   */
  if (mode === "bridge_ten" || mode === "bridge_hundred") {
    const unit = mode === "bridge_ten" ? 10 : 100;
    const [lo, hi] = spec.aRange ?? DEFAULT_SPEC[mode].aRange!;
    spec.exclude = multiplesWithin(lo, hi, unit);
  }
  return spec;
};

/** Round up to the next whole unit above `n`, never `n` itself. */
const nextMultiple = (n: number, unit: number): number => (Math.floor(n / unit) + 1) * unit;

export const buildQuestion = (
  setup: JumpSetup,
  index: number,
  seen: Set<string>,
): JumpQuestion => {
  const mode = modeAt<JumpMode>(setup, index, "path");
  const spec = specFor(mode, setup);
  const pair = withoutRepeat(() => drawPair(spec), pairKey, seen);
  const { a, b, sum } = pair;
  const base = { id: `q${index}-${Date.now().toString(36)}`, taskKind: `line_${mode}`, mode, a, b, sum };

  if (mode === "bridge_ten" || mode === "bridge_hundred") {
    const unit = mode === "bridge_ten" ? 10 : 100;
    const target = nextMultiple(a, unit);
    const needed = target - a;
    const step = unit === 10 ? 1 : 10;
    // Two near misses beside the right jump: overshooting and undershooting are
    // the two things that actually go wrong, so those are the choices offered.
    const choices = shuffle(
      [needed, Math.max(step, needed - step), needed + step].filter(
        (v, i, all) => v > 0 && all.indexOf(v) === i,
      ),
    );
    return {
      ...base,
      b: needed,
      sum: target,
      from: a,
      min: Math.max(0, a - (a % unit) - unit),
      max: target + unit,
      ticks: unit,
      offered: choices,
      required: [needed],
      answerKind: "jump",
      expected: String(needed),
      itemCount: target,
    };
  }

  if (mode === "compensate") {
    const rounded = nextMultiple(b, 10);
    const given = rounded - b;
    return {
      ...base,
      from: a,
      min: a - 5,
      max: a + rounded + 5,
      ticks: 0,
      offered: [rounded, -given],
      required: [rounded, -given],
      answerKind: "landing",
      expected: String(sum),
      itemCount: sum,
    };
  }

  if (mode === "jump_tens_ones") {
    const { tens, ones } = digitsOf(b);
    const parts = [tens * 10, ones].filter((v) => v > 0);
    return {
      ...base,
      from: a,
      min: a - 5,
      max: sum + 10,
      ticks: 0,
      offered: shuffle(parts),
      required: parts,
      answerKind: "landing",
      expected: String(sum),
      itemCount: sum,
    };
  }

  if (mode === "open") {
    return {
      ...base,
      from: a,
      min: a - 5,
      max: sum + 6,
      ticks: 0,
      offered: [b],
      required: [b],
      answerKind: "landing",
      expected: String(sum),
      itemCount: sum,
    };
  }

  return {
    ...base,
    from: a,
    min: 0,
    max: Math.max(20, sum + 2),
    ticks: 1,
    offered: [1],
    // One square at a time, b times. The answer is arriving.
    required: Array.from({ length: b }, () => 1),
    answerKind: "arrival",
    expected: String(sum),
    itemCount: sum,
  };
};

export const promptFor = (q: JumpQuestion, template?: string): string => {
  const filled = template
    ?.replaceAll("{a}", String(q.a))
    .replaceAll("{b}", String(q.b))
    .replaceAll("{sum}", String(q.sum));
  if (filled) return filled;

  switch (q.mode) {
    case "open":
      return ta("jump.promptOpen", { a: q.a, b: q.b });
    case "bridge_ten":
      return ta("jump.promptBridgeTen", { a: q.a });
    case "bridge_hundred":
      return ta("jump.promptBridgeHundred", { a: q.a });
    case "compensate":
      return ta("jump.promptCompensate", { a: q.a, b: q.b });
    case "jump_tens_ones":
      return ta("jump.promptTensOnes", { a: q.a, b: q.b });
    default:
      return ta("jump.prompt", { a: q.a, b: q.b });
  }
};


/**
 * On paper.
 *
 * The line itself is the round's; what a pencil needs is the pair of numbers and
 * what to do with them. The bridging modes ask for the *jump* rather than the
 * total, so their answer is the size of the hop and not the sum.
 */
export const printedFor = (q: JumpQuestion): PrintedQuestion => {
  switch (q.mode) {
    case "bridge_ten":
      return { text: ta("jump.printedBridgeTen", { a: q.a }), answer: q.expected ?? "" };
    case "bridge_hundred":
      return { text: ta("jump.printedBridgeHundred", { a: q.a }), answer: q.expected ?? "" };
    case "compensate":
      return { text: ta("jump.printedCompensate", { a: q.a, b: q.b }), answer: String(q.sum) };
    case "jump_tens_ones":
      return { text: ta("jump.printedTensOnes", { a: q.a, b: q.b }), answer: String(q.sum) };
    default:
      return { text: ta("jump.promptOpen", { a: q.a, b: q.b }), answer: String(q.sum) };
  }
};

/**
 * How this technique goes, for a sheet that has to teach it.
 *
 * Written for paper: no control is named, nothing is tapped, and each line is
 * something a child could do with a pencil or in their head. See `method` on
 * `WorksheetSource` for why this is not the lesson's own `stepByStep`.
 */
export const methodFor = (q: JumpQuestion): string[] => {
  switch (q.mode) {
    case "bridge_ten":
      return [ta("jump.methodTen1"), ta("jump.methodTen2")];
    case "bridge_hundred":
      return [ta("jump.methodHundred1"), ta("jump.methodHundred2")];
    case "compensate":
      return [ta("jump.methodCompensate1"), ta("jump.methodCompensate2"), ta("jump.methodCompensate3")];
    case "jump_tens_ones":
      return [ta("jump.methodTensOnes1"), ta("jump.methodTensOnes2"), ta("jump.methodTensOnes3")];
    default:
      return [ta("jump.method1"), ta("jump.method2"), ta("jump.method3")];
  }
};


/**
 * The line, drawn for a pencil.
 *
 * A number line is a thing you draw *on* — the jumps are arcs a child makes with
 * a pencil, and that is the technique. So the line is printed with its ticks and
 * its starting number marked, and the jumps are left to them.
 *
 * An open line (`ticks: 0`) prints as a bare rule with only the start marked,
 * exactly as the round shows it: the point of that mode is that there is nothing
 * to read the answer off.
 *
 * The box is widened by half a label at each end, because the first and last
 * ticks sit *on* the ends of the line and their numbers are centred under them.
 * A fixed padding was enough for two digits and clipped everything above: the
 * hundreds lessons printed "700" as "\'00" and "1000" as "100", which is not a
 * cosmetic fault — it is a worksheet asking a child to read a number that is not
 * there.
 */
export const figureFor = (q: JumpQuestion): React.ReactNode => {
  const W = 320;
  const LABEL = 10;
  const span = Math.max(1, q.max - q.min);
  const at = (value: number) => ((value - q.min) / span) * W;
  const marks = q.ticks > 0
    ? Array.from(
        { length: Math.floor(span / q.ticks) + 1 },
        (_, i) => q.min + i * q.ticks,
      ).filter((v) => v <= q.max)
    : [q.from];

  /* Half the widest label, from its digit count: SVG text cannot be measured
     before it is laid out, and a digit at this size is a little over half its
     font size wide. Rounded up rather than down — an over-wide box costs a few
     millimetres of margin, and a narrow one costs the number. */
  const pad = Math.max(12, Math.max(...marks.map((m) => String(m).length)) * LABEL * 0.36);

  return (
    <svg
      viewBox={`${-pad} 0 ${W + pad * 2} 34`}
      width={W + pad * 2}
      height={34}
      role="img"
      aria-label={ta("jump.lineLabel", { min: q.min, max: q.max, from: q.from })}
      className="text-slate-900"
    >
      <line x1={0} y1={12} x2={W} y2={12} stroke="currentColor" strokeWidth="1.5" />
      {marks.map((value) => (
        <g key={value}>
          <line
            x1={at(value)}
            y1={value === q.from ? 5 : 8}
            x2={at(value)}
            y2={16}
            stroke="currentColor"
            strokeWidth={value === q.from ? 2.5 : 1.5}
          />
          <text
            x={at(value)}
            y={28}
            textAnchor="middle"
            fontSize={LABEL}
            fontWeight={value === q.from ? 700 : 400}
            fill="currentColor"
          >
            {value}
          </text>
        </g>
      ))}
    </svg>
  );
};

export function jumpHints(
  q: JumpQuestion,
  state: { at: number; made: number[]; entry: string; kidTip?: string },
): string[] {
  const left = q.required.length - state.made.length;

  switch (q.mode) {
    case "bridge_ten":
    case "bridge_hundred": {
      const unit = q.mode === "bridge_ten" ? 10 : 100;
      const target = nextMultiple(q.a, unit);
      return composeHints(
        state.kidTip ?? ta("jump.hintBridgeTip"),
        ta("jump.hintBetween", { a: q.a, low: target - unit, target }),
        // Stops one step short: the child is choosing between jumps.
        ta("jump.hintCountTo", { a: q.a, target }),
      );
    }
    case "compensate": {
      const rounded = nextMultiple(q.b, 10);
      return composeHints(
        state.kidTip ?? ta("jump.hintCompensateTip"),
        state.made.length === 0
          ? ta("jump.hintNearly", { b: q.b, rounded })
          : left > 0
            ? ta("jump.hintTooFar", { rounded, back: rounded - q.b })
            : ta("jump.hintSayIt", { at: state.at }),
        ta("jump.hintGiveBack", { a: q.a, rounded, total: q.a + rounded, back: rounded - q.b, sum: q.sum }),
      );
    }
    case "jump_tens_ones": {
      const { tens, ones } = digitsOf(q.b);
      return composeHints(
        state.kidTip ?? ta("jump.hintTensOnesTip"),
        state.made.length === 0
          ? ta("jump.hintSplit", { b: q.b, tens: tens * 10, ones })
          : left > 0
            ? ta("jump.hintJumpsLeft", { at: state.at, count: left })
            : ta("jump.hintLanded", { at: state.at }),
        ta("jump.hintTensOnesAll", { a: q.a, tens: tens * 10, total: q.a + tens * 10, ones, sum: q.sum }),
      );
    }
    case "open":
      return composeHints(
        state.kidTip ?? ta("jump.hintOpenTip"),
        state.made.length === 0
          ? ta("jump.hintTakeJump", { a: q.a, b: q.b })
          : ta("jump.hintJumped", { a: q.a, b: q.b }),
        ta("jump.hintStartAt", { a: q.a, b: q.b }),
      );
    default: {
      const remaining = q.sum - state.at;
      return composeHints(
        state.kidTip ?? ta("jump.hintHopTip"),
        remaining <= 0
          ? ta("jump.hintArrived", { sum: q.sum })
          : ta("jump.hintHopsLeft", { at: state.at, count: remaining, next: numberWord(state.at + 1) }),
        ta("jump.hintHopRun", { a: q.a, b: q.b, run: Array.from({ length: q.b }, (_, i) => q.a + i + 1).join(", ") }),
      );
    }
  }
}

/* -------------------------------------------------------------------------- */
/* The line                                                                    */
/* -------------------------------------------------------------------------- */

const W = 1000;
const H = 150;
const BASE = 112;

/** One arc, kept on screen. The record of the jumps is the working. */
const Arc: React.FC<{ x1: number; x2: number; label: number }> = ({ x1, x2, label }) => {
  const back = x2 < x1;
  const mid = (x1 + x2) / 2;
  const lift = Math.min(58, Math.max(26, Math.abs(x2 - x1) * 0.45));
  return (
    <g>
      <motion.path
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.45 }}
        d={`M ${x1} ${BASE} Q ${mid} ${BASE - lift} ${x2} ${BASE}`}
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        className={back ? "text-rose-500" : "text-sky-500"}
      />
      <text
        x={mid}
        y={BASE - lift * 0.72}
        textAnchor="middle"
        className={`text-[26px] font-black ${back ? "fill-rose-500" : "fill-sky-500"}`}
      >
        {back ? "−" : "+"}
        {Math.abs(label)}
      </text>
    </g>
  );
};

export const JumpLine: React.FC<ActivityProps<JumpLineParams>> = ({
  params,
  koda,
  onComplete,
  lesson,
}) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup = usePracticeSetup<JumpSetup>({ ...params, ...params.question });
  const totalQuestions = setup.questionsPerRound ?? 5;
  const copy = playCopy(params);
  /** Practice takes the scaffolding away: no hints, no explanation, no voice. */
  const practising = isPractice(setup);
  const seen = useRef(new Set<string>());

  const [at, setAt] = useState(0);
  const [made, setMade] = useState<number[]>([]);
  const [entry, setEntry] = useState("");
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

  const question = round.question as JumpQuestion;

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
    setAt(question.from);
    setMade([]);
    setEntry("");
    nudge.clear();
  }, [question.id, question.from]);

  /*
   * Put the work back the way this question started.
   *
   * The same lines the effect above runs when a new question arrives, called
   * from a button instead. A wrong answer keeps the child on the same question,
   * and without this the board they got wrong is still in front of them with no
   * way back except undoing every move by hand.
   */
  const restart = (): void => {
    setAt(question.from);
    setMade([]);
    setEntry("");
    nudge.clear();
  };



  // Practice says nothing at all, on top of the family's own voice switch.
  const speaks = !practising && koda.config.isEnabled("audio_speech", true);
  const scaffold = koda.config.isEnabled("strategy_scaffold", true);


  const x = (value: number) =>
    ((value - question.min) / Math.max(1, question.max - question.min)) * W;

  const submitTotal = (given: number) => {
    const correct = given === question.sum;
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();
    submit({
      correct,
      given: String(given),
      errorKind: correct ? undefined : Math.abs(given - question.sum) === 1 ? "off_by_one" : "off_by_more",
      title: correct ? ta("jump.landTitle") : ta("notQuite"),
      message: correct
        ? ta("jump.lands", { a: question.a, b: question.b, sum: question.sum })
        : ta("jump.countAgain", { a: question.a, sum: question.sum }),
    });
  };

  const jump = (size: number) => {
    if (round.feedback) return;

    // Choosing the jump *is* the answer on a ticked line, so it is scored
    // rather than performed and then judged.
    if (question.answerKind === "jump") {
      const correct = size === question.required[0];
      setAt(question.from + size);
      setMade([size]);
      playChrome(koda, correct ? "success" : "error");
      correct ? koda.haptics.success() : koda.haptics.tap();
      const unit = question.mode === "bridge_ten" ? 10 : 100;
      const target = nextMultiple(question.a, unit);
      submit({
        correct,
        given: String(size),
        errorKind: correct ? undefined : "off_by_more",
        title: correct ? ta("jump.ontoTen") : ta("jump.misses"),
        message: correct
          ? ta("jump.exactly", { a: question.a, size, target })
          : ta("jump.missedBy", { a: question.a, size, landed: question.a + size, target }),
      });
      return;
    }

    const next = at + size;
    setAt(next);
    setMade((prev) => [...prev, size]);
    koda.haptics.tap();
    playChrome(koda, size < 0 ? "clink" : "pop");
    // A ticked line names where you land; an open one deliberately does not.
    if (speaks && question.ticks > 0) {
      void koda.speech.say(numberWord(next), speechRate(koda));
    }

    if (question.answerKind === "arrival" && next === question.sum) {
      playChrome(koda, "success");
      koda.haptics.success();
      submit({
        correct: true,
        given: String(next),
        title: ta("jump.landedTitle"),
        message: ta("jump.hopsLand", { a: question.a, b: question.b, sum: question.sum }),
      });
    }
  };

  const undo = () => {
    if (round.feedback || made.length === 0) return;
    const last = made[made.length - 1];
    setAt((v) => v - last);
    setMade((prev) => prev.slice(0, -1));
    playChrome(koda, "clink");
  };

  const check = () => {
    if (round.feedback) return;
    if (made.length < question.required.length) {
      guide.stumbled();
      nudge.refuse(
        made.length === 0
          ? ta("jump.refuseJumpFirst")
          : ta("jump.refuseOneMore"),
      );
      return;
    }
    if (entry === "") {
      guide.stumbled();
      nudge.refuse(ta("jump.refuseType"));
      return;
    }
    submitTotal(Number(entry));
  };

  const prompt = promptFor(question, copy.prompts?.default);
  const tickValues =
    question.ticks > 0
      ? Array.from(
          { length: Math.floor((question.max - question.min) / question.ticks) + 1 },
          (_, i) => question.min + i * question.ticks,
        )
      : [];

  let travelled = question.from;

  /*
   * The coach: the same ladder, offered rather than waited for.
   *
   * `hints` is built once and handed to both — the Hint button shows it and
   * the coach raises it — so a child meets one set of words however the help
   * arrived, rather than two systems with two vocabularies.
   */
  const hints = practising ? [] : jumpHints(question, { at, made, entry, kidTip: copy.kidTip });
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
    question.mode.startsWith("bridge_") ? [question.a, question.sum] : [question.a, question.b],
  );
  const guide = useGuide({
    hintPopup: true,
    koda,
    enabled: guided,
    setup: guideCfg,
    questionId: question.id,
    rungs: round.attempt > 1 && teaching.safeHints ? teaching.safeHints : hints,
    target: -1,
    progress: made.length,
    done: false,
    paused: Boolean(round.feedback || round.score || teaching.walkthrough),
    useSupport: round.useSupport,
  });

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={ta("jump.title")}
      round={round}
      totalQuestions={totalQuestions}
      prompt={prompt}
      iconName="footprints"
      iconTone="cyan"
      tagLabels={tagLabelsFrom(koda)}
      nudge={nudge.message}
      hints={hints}
      guide={practising ? undefined : guide}
      guideExample={teaching.example}
      retryVisual={teaching.retryVisual}
      together={teaching.together}
      guideMethod={copy.stepByStep}
      onStartOver={
        !round.feedback && (made.length > 0 || entry !== "" || at !== question.from) ? restart : undefined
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
        <div className={`${SCENE} p-4 sm:p-6`}>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Number line">
            <line x1="0" y1={BASE} x2={W} y2={BASE} stroke="currentColor" strokeWidth="4" className="text-ink/25" />

            {tickValues.map((value) => (
              <g key={value}>
                <line
                  x1={x(value)}
                  y1={BASE - 9}
                  x2={x(value)}
                  y2={BASE + 9}
                  stroke="currentColor"
                  strokeWidth="3"
                  className="text-ink/30"
                />
                <text x={x(value)} y={BASE + 38} textAnchor="middle" className="text-[24px] font-bold fill-current text-ink/55">
                  {value}
                </text>
              </g>
            ))}

            {/* An open line still shows where you started — you have to have
                somewhere to count on from. It does not show where you are. */}
            {question.ticks === 0 && (
              <g>
                <line x1={x(question.from)} y1={BASE - 9} x2={x(question.from)} y2={BASE + 9} stroke="currentColor" strokeWidth="3" className="text-ink/40" />
                <text x={x(question.from)} y={BASE + 38} textAnchor="middle" className="text-[24px] font-bold fill-current text-ink/55">
                  {question.from}
                </text>
              </g>
            )}

            {made.map((size, i) => {
              const start = travelled;
              travelled += size;
              return <Arc key={i} x1={x(start)} x2={x(travelled)} label={size} />;
            })}

            <motion.circle
              initial={false}
              cx={x(question.from)}
              animate={{ cx: x(at) }}
              transition={SPRING.enter}
              cy={BASE}
              r="13"
              className="fill-emerald-500"
            />
          </svg>

          <p aria-live="polite" className="sr-only">
            {question.ticks > 0 ? ta("jump.on", { at }) : ta("jump.taken", { count: made.length })}
          </p>

          {scaffold && question.ticks === 0 && made.length > 0 && (
            <p className="text-center text-sm font-bold text-ink/60 tabular-nums">
              {ta("jump.jumped", {
                list: made
                  .map((m) => (m < 0 ? ta("jump.back", { n: -m }) : ta("jump.onBy", { n: m })))
                  .join(ta("jump.then")),
              })}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2.5">
          {question.offered.map((size, i) => {
            const spent = made.filter((m) => m === size).length;
            const wanted = question.required.filter((m) => m === size).length;
            const done = question.answerKind !== "arrival" && spent >= wanted;
            return (
              <motion.button
                key={`${size}-${i}`}
                type="button"
                onClick={() => jump(size)}
                disabled={done || Boolean(round.feedback)}
                whileHover={done ? undefined : { scale: 1.06, y: -2 }}
                whileTap={done ? undefined : { scale: 0.9 }}
                transition={SPRING.tap}
                aria-label={size < 0 ? ta("jump.jumpBack", { n: -size }) : ta("jump.jumpForward", { n: size })}
                className={themeSystem.button(size < 0 ? "secondary" : "primary", "choice")}
              >
                {size < 0 ? `−${-size}` : `+${size}`}
              </motion.button>
            );
          })}
          {made.length > 0 && question.answerKind !== "jump" && (
            <motion.button
              type="button"
              onClick={undo}
              whileTap={{ scale: 0.92 }}
              transition={SPRING.tap}
              aria-label={ta("jump.undoLabel")}
              className={themeSystem.button("ghost", "sm")}
            >
              {ta("undo")}
            </motion.button>
          )}
        </div>

        {question.answerKind === "landing" && (
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-3">
              <span className="text-sm font-bold uppercase tracking-wide text-ink/50">
                {ta("jump.landedOn")}
              </span>
              <span
                className={`min-w-[5rem] h-14 px-4 rounded-2xl border-2 border-dashed ${CHANGE.border} ${ADDEND_B.soft} flex items-center justify-center text-3xl font-black tabular-nums text-ink`}
                aria-label={ta("jump.landedOnValue", { value: entry || ta("emptyWord") })}
              >
                {entry || <span className="text-ink/25">?</span>}
              </span>
            </div>
            <NumberPad
              onDigit={(d) => setEntry((v) => `${v}${d}`.slice(0, 4))}
              onDelete={() => setEntry((v) => v.slice(0, -1))}
              disabled={Boolean(round.feedback)}
            />
            <div className="flex justify-center">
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
        )}
      </div>
      </>}
    </SkillRound>
  );
};
