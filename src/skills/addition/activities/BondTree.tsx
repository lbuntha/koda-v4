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
import { SCENE } from "../internal/data/additionLayout";
import { useNudge } from "../internal/ui/useNudge";
import { speechRate, tagLabelsFrom } from "../internal/data/additionChrome";
import { isPractice, modeAt, type PracticeSetup } from "../../kit";
import { NumberPad } from "../internal/ui/NumberPad";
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
 * A whole above its parts.
 *
 * The one picture that carries every decomposition this skill teaches: what a
 * number is made of, which part is missing, and how an addend can be broken so
 * it reaches a ten. Four modes, all the same diagram with a different box left
 * blank — which is the point. A child who learns to read the picture once can
 * answer all four.
 *
 * Every mode submits **once**, on Check, however many boxes it has. One submit
 * per box would file four answers for one question and wreck first-try accuracy.
 */

export type BondMode = "whole_unknown" | "split_one" | "split_both" | "part_unknown";

export interface BondSetup extends PracticeSetup {
  mode?: BondMode;
  addendRange?: [number, number];
  aRange?: [number, number];
  bRange?: [number, number];
  sumMax?: number;
  questionsPerRound?: number;
}

export interface BondTreeParams extends BondSetup {
  question?: BondSetup;
}

/** One box in the diagram: a number the child can read, or one they must give. */
export interface Slot {
  /** Set when the number is given. */
  value?: number;
  /** Set when the child fills it. Unique within a question. */
  blank?: string;
}

export interface BondSpec {
  whole: Slot;
  parts: [Slot, Slot];
  /** Shown above the bond when there is more than one. */
  caption?: string;
}

export interface BondQuestion extends RoundQuestion {
  mode: BondMode;
  a: number;
  b: number;
  sum: number;
  bonds: BondSpec[];
  /** Blank ids, in the order they are read and answered. */
  blanks: string[];
  /** What each blank should hold, in the same order. */
  answers: number[];
}

const DEFAULT_SPEC: Record<BondMode, PairSpec> = {
  whole_unknown: { addendRange: [1, 9], sumMax: 10 },
  // Bridging: a below ten, and the two together crossing it. That shape is what
  // makes "break the second one apart to reach ten" the sensible move.
  split_one: { aRange: [6, 9], bRange: [3, 9], bridging: true },
  split_both: { addendRange: [11, 88], regroup: "never" },
  part_unknown: { addendRange: [1, 9], sumMax: 20 },
};

const declared = (setup: BondSetup): PairSpec => {
  const out: PairSpec = {};
  if (setup.addendRange) out.addendRange = setup.addendRange;
  if (setup.aRange) out.aRange = setup.aRange;
  if (setup.bRange) out.bRange = setup.bRange;
  if (setup.sumMax !== undefined) out.sumMax = setup.sumMax;
  return out;
};

export const specFor = (mode: BondMode, setup: BondSetup): PairSpec => {
  const spec: PairSpec = { ...DEFAULT_SPEC[mode], ...declared(setup) };
  // What the mode *is*, which no lesson may relax: without the bridge there is
  // nothing to break apart, and with a carry the tens-and-ones split is wrong.
  if (mode === "split_one") spec.bridging = true;
  if (mode === "split_both") spec.regroup = "never";
  return spec;
};

export const buildQuestion = (
  setup: BondSetup,
  index: number,
  seen: Set<string>,
): BondQuestion => {
  const mode = modeAt<BondMode>(setup, index, "whole_unknown");
  const { a, b, sum } = withoutRepeat(() => drawPair(specFor(mode, setup)), pairKey, seen);
  const base = { id: `q${index}-${Date.now().toString(36)}`, taskKind: `bond_${mode}`, mode, a, b, sum };

  if (mode === "split_one") {
    // b is broken into what completes the ten, and the remainder.
    const toTen = 10 - a;
    const rest = b - toTen;
    return {
      ...base,
      bonds: [{ whole: { value: b }, parts: [{ blank: "p1" }, { blank: "p2" }] }],
      blanks: ["p1", "p2"],
      answers: [toTen, rest],
      expected: `${toTen},${rest}`,
      itemCount: sum,
    };
  }

  if (mode === "split_both") {
    const da = digitsOf(a);
    const db = digitsOf(b);
    return {
      ...base,
      bonds: [
        { whole: { value: a }, parts: [{ blank: "a-tens" }, { blank: "a-ones" }], get caption() { return ta("firstNumber"); } },
        { whole: { value: b }, parts: [{ blank: "b-tens" }, { blank: "b-ones" }], get caption() { return ta("secondNumber"); } },
      ],
      blanks: ["a-tens", "a-ones", "b-tens", "b-ones"],
      answers: [da.tens * 10, da.ones, db.tens * 10, db.ones],
      expected: `${da.tens * 10},${da.ones},${db.tens * 10},${db.ones}`,
      itemCount: sum,
    };
  }

  if (mode === "part_unknown") {
    // Either part may be the missing one, so a child cannot learn a position.
    const hideLeft = Math.random() < 0.5;
    return {
      ...base,
      bonds: [
        {
          whole: { value: sum },
          parts: hideLeft ? [{ blank: "p" }, { value: b }] : [{ value: a }, { blank: "p" }],
        },
      ],
      blanks: ["p"],
      answers: [hideLeft ? a : b],
      expected: String(hideLeft ? a : b),
      itemCount: sum,
    };
  }

  return {
    ...base,
    bonds: [{ whole: { blank: "w" }, parts: [{ value: a }, { value: b }] }],
    blanks: ["w"],
    answers: [sum],
    expected: String(sum),
    itemCount: sum,
  };
};

export const promptFor = (q: BondQuestion, template?: string): string => {
  const filled = template
    ?.replaceAll("{a}", String(q.a))
    .replaceAll("{b}", String(q.b))
    .replaceAll("{sum}", String(q.sum));
  if (filled) return filled;

  switch (q.mode) {
    case "split_one":
      return ta("bond.promptSplitOne", { a: q.a, b: q.b });
    case "split_both":
      return ta("bond.promptSplitBoth");
    case "part_unknown":
      return ta("bond.promptPartUnknown", { sum: q.sum });
    default:
      return ta("bond.prompt", { a: q.a, b: q.b });
  }
};


/**
 * On paper.
 *
 * Each mode hides something different, and the printed line has to say which —
 * "What is the missing part?" is unanswerable without the part that is *not*
 * missing, which the round shows in the bond diagram and paper cannot.
 */
export const printedFor = (q: BondQuestion): PrintedQuestion => {
  switch (q.mode) {
    case "split_one": {
      const toTen = 10 - q.a;
      return {
        text: ta("bond.printedSplitOne", { a: q.a, b: q.b, toTen }),
        answer: `${toTen},${q.b - toTen}`,
      };
    }
    case "split_both":
      return {
        text: ta("bond.printedSplitBoth", { a: q.a, b: q.b }),
        answer: q.expected ?? "",
      };
    case "part_unknown": {
      // Either part may be the hidden one; the visible one is what is left.
      const hidden = Number(q.expected);
      return {
        text: ta("bond.printedPartUnknown", { sum: q.sum, part: q.sum - hidden }),
        answer: String(hidden),
      };
    }
    default:
      return { text: `${q.a} + ${q.b} =`, answer: String(q.sum) };
  }
};

/**
 * How this technique goes, for a sheet that has to teach it.
 *
 * Written for paper: no control is named, nothing is tapped, and each line is
 * something a child could do with a pencil or in their head. See `method` on
 * `WorksheetSource` for why this is not the lesson's own `stepByStep`.
 */
export const methodFor = (q: BondQuestion): string[] => {
  switch (q.mode) {
    case "split_one":
      return [ta("bond.methodSplitOne1"), ta("bond.methodSplitOne2"), ta("bond.methodSplitOne3")];
    case "split_both":
      return [ta("bond.promptSplitBoth"), ta("bond.methodSplitBoth2")];
    case "part_unknown":
      return [ta("bond.methodPart1"), ta("bond.methodPart2")];
    default:
      return [ta("bond.method1"), ta("bond.method2")];
  }
};


/**
 * The bond, drawn for a pencil.
 *
 * Rendered straight from `bonds`, so every mode gets the diagram it actually
 * asks about: the whole above, its two parts below, and whichever of the three
 * the lesson hides left as an empty box. Splitting both numbers draws two bonds
 * side by side, exactly as the round does.
 *
 * A bond is the technique. Printed as "13 is the whole, one part is 5" it is a
 * subtraction in disguise; printed as a bond it is the picture a child is being
 * taught to see.
 */
export const figureFor = (q: BondQuestion): React.ReactNode => {
  const box = (slot: Slot, key: string) => (
    <span
      key={key}
      className="inline-flex h-8 w-12 items-center justify-center border-2 border-slate-900 text-[15px] font-bold"
    >
      {"value" in slot && slot.value !== undefined ? slot.value : ""}
    </span>
  );

  return (
    <span className="inline-flex flex-wrap items-start gap-8">
      {q.bonds.map((bond, i) => (
        <span key={i} className="inline-flex flex-col items-center gap-1">
          {bond.caption && <span className="text-[10px] text-slate-500">{bond.caption}</span>}
          {box(bond.whole, `w${i}`)}
          {/* The two arms of the bond. Drawn as a bracket rather than two
              diagonal rules: a printer at 300dpi renders a hairline diagonal
              as a staircase, and this reads the same. */}
          <span className="h-3 w-16 border-l-2 border-r-2 border-t-2 border-slate-900" />
          <span className="inline-flex gap-2">
            {bond.parts.map((part, j) => box(part, `p${i}-${j}`))}
          </span>
        </span>
      ))}
    </span>
  );
};

export function bondHints(
  q: BondQuestion,
  state: { entries: Record<string, string>; kidTip?: string },
): string[] {
  const done = q.blanks.filter((id) => (state.entries[id] ?? "") !== "").length;
  const left = q.blanks.length - done;

  switch (q.mode) {
    case "split_one": {
      const toTen = 10 - q.a;
      return composeHints(
        state.kidTip ?? ta("bond.hintSplitOneTip"),
        ta("bond.hintNeeds", { a: q.a, toTen, b: q.b }),
        ta("bond.hintSplits", { b: q.b, toTen, rest: q.b - toTen }),
      );
    }
    case "split_both":
      return composeHints(
        state.kidTip ?? ta("bond.hintSplitBothTip"),
        left === 0 ? ta("bond.hintAllFilled") : ta("bond.hintStillEmpty", { left }),
        ta("bond.hintBothParts", {
          a: q.a,
          aTens: digitsOf(q.a).tens * 10,
          aOnes: digitsOf(q.a).ones,
          b: q.b,
          bTens: digitsOf(q.b).tens * 10,
          bOnes: digitsOf(q.b).ones,
        }),
      );
    case "part_unknown":
      return composeHints(
        state.kidTip ?? ta("bond.hintPartTip"),
        ta("bond.hintCountOn", { sum: q.sum }),
        // Stops short: counting on is how the child produces this answer.
        ta("bond.hintAsk", { sum: q.sum }),
      );
    default:
      return composeHints(
        state.kidTip ?? ta("bond.hintTip"),
        ta("bond.hintTogether", { a: q.a, b: q.b }),
        ta("bond.hintFill", { a: q.a, b: q.b, sum: q.sum }),
      );
  }
}

/** One box in the diagram. A box nobody can type in is not a button. */
const Box: React.FC<{
  slot: Slot;
  entry?: string;
  active?: boolean;
  tone: "whole" | "left" | "right";
  onSelect?: () => void;
  /** The one the coach is pointing at. */
  lit?: boolean;
}> = ({ slot, entry, active, tone, onSelect , lit = false}) => {
  const role = tone === "whole" ? TOTAL : tone === "left" ? ADDEND_A : ADDEND_B;
  const shell = `w-20 h-16 sm:w-24 sm:h-20 rounded-2xl flex items-center justify-center text-3xl sm:text-4xl font-black tabular-nums ${role.soft} ${role.text}`;

  if (slot.blank === undefined) {
    return (
      <div className={shell} role="img" aria-label={`${tone === "whole" ? "Whole" : "Part"} ${slot.value}`}>
        {slot.value}
      </div>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={onSelect}
      whileTap={{ scale: 0.95 }}
      transition={SPRING.tap}
      aria-label={ta(
        entry ? (lit ? "bond.boxHoldingNext" : "bond.boxHolding") : lit ? "bond.boxEmptyNext" : "bond.boxEmpty",
        { box: slot.blank, value: entry ?? "" },
      )}
      aria-pressed={Boolean(active)}
      /* Being selected is about now; the coach's light is about next, so the
         selection ring wins where both apply. */
      className={`${shell} border-2 border-dashed ${
        active
          ? `${CHANGE.border} ring-4 ring-rose-400/40 border-solid`
          : lit
            ? "ring-4 ring-indigo-500 border-solid"
            : "border-line"
      }`}
    >
      {entry || <span className="text-ink/25">?</span>}
    </motion.button>
  );
};

/** The diagram: a whole, two strokes, two parts. */
const Bond: React.FC<{
  spec: BondSpec;
  entries: Record<string, string>;
  active: string | null;
  /** The blank the coach is pointing at, if it is in this diagram. */
  lit?: string;
  onSelect(id: string): void;
}> = ({ spec, entries, active, lit, onSelect }) => (
  <div className="flex flex-col items-center gap-1">
    {spec.caption && (
      <span className="text-[11px] font-bold uppercase tracking-wide text-ink/45">
        {spec.caption}
      </span>
    )}
    <Box
      slot={spec.whole}
      tone="whole"
      entry={spec.whole.blank ? entries[spec.whole.blank] : undefined}
      active={Boolean(spec.whole.blank && active === spec.whole.blank)}
      lit={Boolean(spec.whole.blank && lit === spec.whole.blank)}
      onSelect={spec.whole.blank ? () => onSelect(spec.whole.blank!) : undefined}
    />
    {/* The two strokes. Drawn rather than implied: the join is what makes this a
        bond and not two numbers stacked above two others. */}
    <svg width="120" height="26" viewBox="0 0 120 26" aria-hidden="true" className="text-line">
      <path d="M 60 2 L 18 24 M 60 2 L 102 24" stroke="currentColor" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
    <div className="flex items-center gap-3 sm:gap-5">
      {spec.parts.map((part, i) => (
        <Box
          key={i}
          slot={part}
          tone={i === 0 ? "left" : "right"}
          entry={part.blank ? entries[part.blank] : undefined}
          active={Boolean(part.blank && active === part.blank)}
          lit={Boolean(part.blank && lit === part.blank)}
          onSelect={part.blank ? () => onSelect(part.blank!) : undefined}
        />
      ))}
    </div>
  </div>
);

export const BondTree: React.FC<ActivityProps<BondTreeParams>> = ({
  params,
  koda,
  onComplete,
  lesson,
}) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup = usePracticeSetup<BondSetup>({ ...params, ...params.question });
  const totalQuestions = setup.questionsPerRound ?? 5;
  const copy = playCopy(params);
  /** Practice takes the scaffolding away: no hints, no explanation, no voice. */
  const practising = isPractice(setup);
  const seen = useRef(new Set<string>());

  const [entries, setEntries] = useState<Record<string, string>>({});
  const [active, setActive] = useState<string | null>(null);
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

  const question = round.question as BondQuestion;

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

  // A new question starts blank, with its first box already chosen so the pad
  // has somewhere to type without a child having to discover that it needs one.
  useEffect(() => {
    setEntries({});
    setActive(question.blanks[0] ?? null);
    nudge.clear();
  }, [question.id, question.blanks]);

  /*
   * Put the work back the way this question started.
   *
   * The same lines the effect above runs when a new question arrives, called
   * from a button instead. A wrong answer keeps the child on the same question,
   * and without this the board they got wrong is still in front of them with no
   * way back except undoing every move by hand.
   */
  const restart = (): void => {
    setEntries({});
    setActive(question.blanks[0] ?? null);
    nudge.clear();
  };






  const typeDigit = (digit: string) => {
    if (!active || round.feedback) return;
    setEntries((prev) => {
      const next = `${prev[active] ?? ""}${digit}`.slice(0, 3);
      return { ...prev, [active]: next };
    });
    koda.haptics.tap();
    playChrome(koda, "pop");
  };

  const deleteDigit = () => {
    if (!active || round.feedback) return;
    setEntries((prev) => ({ ...prev, [active]: (prev[active] ?? "").slice(0, -1) }));
  };

  const check = () => {
    if (round.feedback) return;
    const missing = question.blanks.filter((id) => (entries[id] ?? "") === "");
    if (missing.length > 0) {
      guide.stumbled();
      nudge.refuse(
        missing.length === question.blanks.length
          ? ta("bond.refuseStart")
          : ta("bond.refuseEmpty", { count: missing.length }),
      );
      return;
    }

    const given = question.blanks.map((id) => entries[id] ?? "");
    // One submit, however many boxes. Reported as the joined string so the log
    // holds what the child actually built, not just whether it was right.
    const correct = given.join(",") === question.answers.join(",");
    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();

    const swapped =
      given.length === 2 && given.slice().reverse().join(",") === question.answers.join(",");

    submit({
      correct,
      given: given.join(","),
      errorKind: correct ? undefined : swapped ? "reversed" : "off_by_more",
      title: correct ? ta("thatIsRight") : ta("notQuite"),
      message: correct
        ? question.mode === "split_one"
          ? ta("bond.rightSplitOne", { b: question.b, p1: question.answers[0], p2: question.answers[1], a: question.a })
          : ta("bond.rightParts", { sum: question.sum })
        : swapped
          ? ta("bond.swapped")
          : ta("bond.answerIs", { answers: question.answers.join(` ${ta("and")} `) }),
    });
  };

  const prompt = promptFor(question, copy.prompts?.default);

  /*
   * The coach: the same ladder, offered rather than waited for.
   *
   * `hints` is built once and handed to both — the Hint button shows it and
   * the coach raises it — so a child meets one set of words however the help
   * arrived, rather than two systems with two vocabularies.
   */
  const hints = practising ? [] : bondHints(question, { entries, kidTip: copy.kidTip });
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
    question.mode === "part_unknown" ? [question.sum - Number(question.expected), question.sum] : [question.a, question.b],
  );
  const guide = useGuide({
    hintPopup: true,
    koda,
    enabled: guided,
    setup: guideCfg,
    questionId: question.id,
    rungs: round.attempt > 1 && teaching.safeHints ? teaching.safeHints : hints,
    /* The next empty box, in the order the diagram reads. */
    target: question.blanks.findIndex((id) => (entries[id] ?? "") === ""),
    progress: Object.values(entries).filter(Boolean).length,
    done: false,
    paused: Boolean(round.feedback || round.score || teaching.walkthrough),
    useSupport: round.useSupport,
  });

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={ta("bond.title")}
      round={round}
      totalQuestions={totalQuestions}
      prompt={prompt}
      iconName="gem"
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
        !round.feedback && (Object.values(entries).some((v) => v !== "")) ? restart : undefined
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
        <div className={`${SCENE} p-5 sm:p-7 flex flex-wrap items-start justify-center gap-8`}>
          {question.bonds.map((spec, i) => (
            <Bond
              key={i}
              spec={spec}
              entries={entries}
              active={active}
              lit={guide.target >= 0 ? question.blanks[guide.target] : undefined}
              onSelect={(id) => {
                setActive(id);
                playChrome(koda, "clink");
              }}
            />
          ))}
        </div>

        <NumberPad onDigit={typeDigit} onDelete={deleteDigit} disabled={!active || Boolean(round.feedback)} />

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
      </>}
    </SkillRound>
  );
};
