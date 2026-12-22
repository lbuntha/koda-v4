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
import { ADDEND_A, ADDEND_B, CHANGE } from "../internal/data/additionPalette";
import { SCENE } from "../internal/data/additionLayout";
import { useNudge } from "../internal/ui/useNudge";
import { speechRate, tagLabelsFrom } from "../internal/data/additionChrome";
import { isPractice, modeAt, type PracticeSetup } from "../../kit";
import {
  carriesIn,
  digitsOf,
  drawPair,
  pairKey,
  withoutRepeat,
  type PairSpec,
  type Place,
} from "../internal/data/additionNumbers";
import { ta } from "../internal/i18n";
import { useT } from "../../../lib/i18n";

/**
 * The vertical algorithm, with the carry written down.
 *
 * This is the compact form of everything before it: the exchange from the block
 * yard, the columns from the chart, the partials from written strategies — all
 * of it folded into one procedure where the only thing kept on paper is a small
 * digit above the next column.
 *
 * Which is exactly why that digit is not optional here. A child who adds the
 * ones, gets fifteen, writes the five and *remembers* the ten has done the
 * arithmetic and skipped the algorithm; the next column is where it costs them.
 * So a column is not accepted until its carry is written, and leaving it out is
 * refused rather than marked wrong — the sum in their head was right.
 */

export type ColumnMode = "standard" | "cascade";

/** Columns, widest first. Only ever as many as the numbers need. */
const ORDER: Place[] = ["hundreds", "tens", "ones"];
/** "H", "T", "O" — the column letters, in the language on screen. */
const heading = (p: Place): string => ta(`place.${p}Short`);
/** "tens", in a sentence. */
const placeName = (p: Place): string => ta(`place.${p}`);
/** Where a carry out of this column lands. */
const CARRIES_INTO: Partial<Record<Place, Place>> = { ones: "tens", tens: "hundreds" };

export interface ColumnSetup extends PracticeSetup {
  mode?: ColumnMode;
  addendRange?: [number, number];
  aRange?: [number, number];
  bRange?: [number, number];
  sumMax?: number;
  questionsPerRound?: number;
}

export interface ColumnPadParams extends ColumnSetup {
  question?: ColumnSetup;
}

export interface ColumnQuestion extends RoundQuestion {
  mode: ColumnMode;
  a: number;
  b: number;
  sum: number;
  /** Columns on screen, widest first. */
  places: Place[];
  /** The answer digit for each column, in `places` order. */
  answerDigits: number[];
  /** Columns that receive a carry, and must have it written above them. */
  carryInto: Place[];
}

const DEFAULT_SPEC: Record<ColumnMode, PairSpec> = {
  /*
   * Exactly one carry. `regroup: "ones"` guarantees the ones column carries;
   * the sum ceiling is what stops the tens carrying as well — two-digit addends
   * whose total stays under a hundred cannot carry out of the tens, so the
   * ceiling does the work without a second constraint to keep in step.
   */
  standard: { addendRange: [15, 89], regroup: "ones", sumMax: 99 },
  /*
   * Two carries, one feeding the next. The ceiling again: three-digit addends
   * totalling under a thousand cannot carry out of the hundreds, so the board
   * never needs a fourth column.
   */
  cascade: { addendRange: [111, 889], regroup: "both", sumMax: 999 },
};

const declared = (setup: ColumnSetup): PairSpec => {
  const out: PairSpec = {};
  if (setup.addendRange) out.addendRange = setup.addendRange;
  if (setup.aRange) out.aRange = setup.aRange;
  if (setup.bRange) out.bRange = setup.bRange;
  if (setup.sumMax !== undefined) out.sumMax = setup.sumMax;
  return out;
};

export const specFor = (mode: ColumnMode, setup: ColumnSetup): PairSpec => {
  const spec: PairSpec = { ...DEFAULT_SPEC[mode], ...declared(setup) };
  // What the mode is. A lesson may narrow the numbers, not remove the carries.
  spec.regroup = DEFAULT_SPEC[mode].regroup;
  spec.sumMax = Math.min(spec.sumMax ?? Infinity, DEFAULT_SPEC[mode].sumMax!);
  return spec;
};

/** The smallest number that reaches into each column. */
const REACHES: Record<Place, number> = { ones: 0, tens: 10, hundreds: 100 };

/**
 * The digit a number shows in one column, or nothing where it does not reach.
 *
 * 47 written under 265 has an empty hundreds column, not a nought — a nought
 * there is a different number, and a child reading the sum has to see the
 * shorter one as shorter.
 */
const digitIn = (n: number, p: Place): string => (n >= REACHES[p] ? String(digitsOf(n)[p]) : "");

/**
 * The columns these numbers occupy, widest first.
 *
 * Decided by magnitude, not by which digits happen to be non-zero. Reading it
 * off the digits dropped a column whenever one of them was a nought — a sum of
 * 420 came out with no ones column at all, so there was nowhere to write the
 * last digit and nothing on screen said why.
 */
const placesFor = (widest: number): Place[] => ORDER.filter((p) => widest >= REACHES[p]);

export const buildQuestion = (
  setup: ColumnSetup,
  index: number,
  seen: Set<string>,
): ColumnQuestion => {
  const mode = modeAt<ColumnMode>(setup, index, "standard");
  const { a, b, sum } = withoutRepeat(() => drawPair(specFor(mode, setup)), pairKey, seen);
  const places = placesFor(Math.max(a, b, sum));
  const d = digitsOf(sum);

  return {
    id: `q${index}-${Date.now().toString(36)}`,
    taskKind: `column_${mode}`,
    mode,
    a,
    b,
    sum,
    places,
    answerDigits: places.map((p) => d[p]),
    // A carry out of the ones lands on the tens, and so on. Only the columns
    // that receive one need it written.
    carryInto: carriesIn(a, b)
      .map((from) => CARRIES_INTO[from])
      .filter((p): p is Place => Boolean(p) && places.includes(p!)),
    expected: String(sum),
    itemCount: sum,
  };
};

export const promptFor = (q: ColumnQuestion, template?: string): string => {
  const filled = template
    ?.replaceAll("{a}", String(q.a))
    .replaceAll("{b}", String(q.b))
    .replaceAll("{sum}", String(q.sum));
  if (filled) return filled;
  return q.mode === "cascade"
    ? ta("column.promptCascade", { a: q.a, b: q.b })
    : ta("column.prompt", { a: q.a, b: q.b });
};


/**
 * On paper.
 *
 * The written method is the one technique that is *already* a worksheet: the
 * round draws a carry box because paper has one. Printed as the sum, laid out
 * by the child.
 */
export const printedFor = (q: ColumnQuestion): PrintedQuestion => ({
  text:
    q.mode === "cascade"
      ? ta("column.printedCascade", { a: q.a, b: q.b })
      : ta("column.printed", { a: q.a, b: q.b }),
  answer: String(q.sum),
});

export function columnHints(
  q: ColumnQuestion,
  state: { digits: Record<string, string>; carries: Record<string, string>; kidTip?: string },
): string[] {
  const da = digitsOf(q.a);
  const db = digitsOf(q.b);
  const onesSum = da.ones + db.ones;
  const missingCarry = q.carryInto.find((p) => (state.carries[p] ?? "") === "");
  const filled = q.places.filter((p) => (state.digits[p] ?? "") !== "").length;
  /*
   * A carry that lands on a column which is itself about to carry.
   *
   * This is the whole of what `cascade` teaches and what `standard` does not,
   * and both lessons used to be given the same middle rung. A child meeting
   * their first chain of carries was told "write the 2 underneath and carry the
   * one" — the plain algorithm, which they already had — and nothing at all
   * about the thing that was new.
   */
  const chains = q.carryInto.length > 1;

  return composeHints(
    state.kidTip ?? ta("column.hintTip"),
    filled === 0
      ? onesSum >= 10
        ? ta("column.hintOnesCarry", { a: da.ones, b: db.ones, sum: onesSum, write: onesSum % 10 })
        : ta("column.hintOnes", { a: da.ones, b: db.ones, sum: onesSum })
      : missingCarry
        ? ta("column.hintMissingCarry", { place: placeName(missingCarry) })
        : chains
          ? ta("column.hintLeftChain")
          : ta("column.hintLeft"),
    chains ? ta("column.hintChain") : ta("column.hintReads", { sum: q.sum }),
  );
}

/** One small box. A box nobody can type in is not rendered as one. */
const Cell: React.FC<{
  value: string;
  onChange(v: string): void;
  label: string;
  disabled: boolean;
  carry?: boolean;
  /** The one the coach is pointing at. */
  lit?: boolean;
}> = ({ value, onChange, label, disabled, carry, lit = false }) => (
  <input
    inputMode="numeric"
    pattern="[0-9]*"
    value={value}
    onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, "").slice(0, 1))}
    disabled={disabled}
    aria-label={lit ? ta("column.cellNext", { label }) : label}
    className={themeSystem.field(
      carry ? "sm" : "lg",
      `${
        carry
          ? `w-9 h-9 text-center text-base font-black tabular-nums ${CHANGE.text}`
          : "w-12 sm:w-14 text-center text-3xl font-black tabular-nums"
      }${lit ? " ring-4 ring-indigo-500" : ""}`,
    )}
  />
);

export const ColumnPad: React.FC<ActivityProps<ColumnPadParams>> = ({
  params,
  koda,
  onComplete,
  lesson,
}) => {
  // Re-render when the language changes: every line below reads the catalog.
  useT();
  const setup = usePracticeSetup<ColumnSetup>({ ...params, ...params.question });
  const totalQuestions = setup.questionsPerRound ?? 5;
  const copy = playCopy(params);
  /** Practice takes the scaffolding away: no hints, no explanation, no voice. */
  const practising = isPractice(setup);
  const seen = useRef(new Set<string>());
  const nudge = useNudge(koda);

  const [digits, setDigits] = useState<Record<string, string>>({});
  const [carries, setCarries] = useState<Record<string, string>>({});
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

  const question = round.question as ColumnQuestion;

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
    setDigits({});
    setCarries({});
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
    setDigits({});
    setCarries({});
    nudge.clear();
  };


  const scaffold = koda.config.isEnabled("strategy_scaffold", true);


  const check = () => {
    if (round.feedback) return;

    const emptyDigit = question.places.find((p) => (digits[p] ?? "") === "");
    if (emptyDigit) {
      guide.stumbled();
      nudge.refuse(ta("column.refuseEmpty"));
      return;
    }

    /*
     * The carry is part of the method, not decoration.
     *
     * A child who added the ones correctly and kept the ten in their head has
     * the right sum and has skipped the step this lesson is about — so they are
     * asked for it rather than marked wrong for a total that was never taken.
     */
    const emptyCarry = question.carryInto.find((p) => (carries[p] ?? "") === "");
    if (emptyCarry) {
      guide.stumbled();
      nudge.refuse(
        ta("column.refuseCarry", { place: placeName(emptyCarry) }),
      );
      return;
    }

    const given = question.places.map((p) => digits[p] ?? "").join("");
    const wanted = question.answerDigits.join("");
    const carriesRight = question.carryInto.every((p) => carries[p] === "1");
    const correct = given === wanted && carriesRight;

    playChrome(koda, correct ? "success" : "error");
    correct ? koda.haptics.success() : koda.haptics.tap();

    // Right digits in the wrong columns is the mistake this layout exists to
    // expose, so it is reported as one rather than as a generic miss.
    const shuffledDigits =
      given !== wanted && given.split("").sort().join("") === wanted.split("").sort().join("");

    submit({
      correct,
      given,
      // A right digit in the wrong column is the mistake this layout exists to
      // expose; everything else here is a miscount, carry included.
      errorKind: correct ? undefined : shuffledDigits ? "place_value" : "off_by_more",
      title: correct ? ta("column.rightTitle") : ta("column.wrongTitle"),
      message: correct
        ? ta("aAndBIs", { a: question.a, b: question.b, sum: question.sum })
        : shuffledDigits
          ? ta("column.shuffled")
          : !carriesRight
            ? ta("column.carryWrong")
            : ta("aAndBIs", { a: question.a, b: question.b, sum: question.sum }),
    });
  };

  const prompt = promptFor(question, copy.prompts?.default);
  const cols = question.places;

  /*
   * The coach: the same ladder, offered rather than waited for.
   *
   * `hints` is built once and handed to both — the Hint button shows it and
   * the coach raises it — so a child meets one set of words however the help
   * arrived, rather than two systems with two vocabularies.
   */
  const hints = practising ? [] : columnHints(question, { digits, carries, kidTip: copy.kidTip });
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
     * The box to write in: an owed carry first, then the next answer digit.
     *
     * The carry wins because it is the move the column is waiting on — a child
     * adding the next column without it is adding the wrong two numbers.
     */
    target: (() => {
      const owed = question.carryInto.find((p) => (carries[p] ?? "") === "");
      if (owed) return question.places.indexOf(owed) + question.places.length;
      return question.places.findIndex((p) => (digits[p] ?? "") === "");
    })(),
    progress: Object.values(digits).filter(Boolean).length + Object.values(carries).filter(Boolean).length,
    done: false,
    paused: Boolean(round.feedback || round.score || teaching.walkthrough),
    useSupport: round.useSupport,
  });

  return (
    <SkillRound
      koda={koda}
      lesson={lesson}
      fallbackTitle={ta("column.title")}
      round={round}
      totalQuestions={totalQuestions}
      prompt={prompt}
      iconName="layers"
      iconTone="indigo"
      tagLabels={tagLabelsFrom(koda)}
      nudge={nudge.message}
      hints={hints}
      guide={practising ? undefined : guide}
      guideExample={teaching.example}
      retryVisual={teaching.retryVisual}
      together={teaching.together}
      guideMethod={copy.stepByStep}
      onStartOver={
        !round.feedback && (Object.values(digits).some((v) => v !== "") || Object.values(carries).some((v) => v !== "")) ? restart : undefined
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
        <div className={`${SCENE} p-5 sm:p-7 flex justify-center overflow-x-auto`}>
          <div
            className="grid gap-x-1.5 sm:gap-x-2.5 gap-y-1 items-center"
            style={{ gridTemplateColumns: `2rem repeat(${cols.length}, auto)` }}
          >
            {/* Carry row. Only the columns that receive one get a box. */}
            <span />
            {cols.map((p) => (
              <div key={`carry-${p}`} className="flex justify-center h-10">
                {question.carryInto.includes(p) ? (
                  <Cell
                    carry
                    value={carries[p] ?? ""}
                    onChange={(v) => setCarries((prev) => ({ ...prev, [p]: v }))}
                    label={ta("column.carryInto", { place: placeName(p) })}
                    lit={guide.target === question.places.indexOf(p) + question.places.length}
                    disabled={Boolean(round.feedback)}
                  />
                ) : null}
              </div>
            ))}

            <span className="text-sm font-bold uppercase tracking-wide text-ink/40 text-right pr-1">
              {cols.map(heading).join("")}
            </span>
            {cols.map((p) => (
              <span key={`head-${p}`} className="text-center text-xs font-black uppercase text-ink/40">
                {heading(p)}
              </span>
            ))}

            <span />
            {cols.map((p) => (
              <span
                key={`a-${p}`}
                className={`text-center text-3xl font-black tabular-nums ${ADDEND_A.text}`}
              >
                {digitIn(question.a, p)}
              </span>
            ))}

            <span className="text-3xl font-black text-ink/40 text-right pr-1">+</span>
            {cols.map((p) => (
              <span
                key={`b-${p}`}
                className={`text-center text-3xl font-black tabular-nums ${ADDEND_B.text}`}
              >
                {digitIn(question.b, p)}
              </span>
            ))}

            <span
              className="border-t-4 border-ink/30 my-1"
              style={{ gridColumn: `1 / span ${cols.length + 1}` }}
            />

            <span />
            {cols.map((p) => (
              <div key={`ans-${p}`} className="flex justify-center">
                <Cell
                  value={digits[p] ?? ""}
                  onChange={(v) => setDigits((prev) => ({ ...prev, [p]: v }))}
                  label={ta("column.answerIn", { place: placeName(p) })}
                  lit={guide.target === question.places.indexOf(p)}
                  disabled={Boolean(round.feedback)}
                />
              </div>
            ))}
          </div>
        </div>

        {scaffold && (
          <p className="text-center text-xs font-semibold text-ink/50">
            {ta("column.help")}
          </p>
        )}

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

/**
 * How this technique goes, for a sheet that has to teach it.
 *
 * Written for paper: no control is named, nothing is tapped, and each line is
 * something a child could do with a pencil or in their head. See `method` on
 * `WorksheetSource` for why this is not the lesson's own `stepByStep`.
 */
export const methodFor = (q: ColumnQuestion): string[] => q.mode === "cascade"
  ? [ta("column.methodCascade1"), ta("column.methodCascade2")]
  : [ta("column.method1"), ta("column.method2"), ta("column.method3")];


/**
 * The column, drawn for a pencil.
 *
 * This technique *is* a paper layout — the round draws a carry box because
 * paper has one — so printing it as "38 + 24, write the carry" and leaving the
 * child to set it out themselves loses the part being taught. The digits are
 * placed, the rule is ruled, and the carry boxes and the answer row are left
 * empty.
 */
export const figureFor = (q: ColumnQuestion): React.ReactNode => {
  const width = Math.max(String(q.a).length, String(q.b).length, String(q.sum).length);
  const cells = (n?: number) => {
    const digits = n === undefined ? [] : String(n).split("");
    return Array.from({ length: width }, (_, i) => digits[digits.length - width + i] ?? "");
  };

  const row = (label: string, values: string[], opts: { rule?: boolean; boxed?: boolean } = {}) => (
    <span className={`flex justify-end ${opts.rule ? "border-t-2 border-slate-900 pt-0.5" : ""}`}>
      <span className="w-5 text-[13px]">{label}</span>
      {values.map((v, i) => (
        <span
          key={i}
          className={`inline-flex h-7 w-7 items-center justify-center text-[15px] font-bold tabular-nums ${
            opts.boxed ? "border border-dashed border-slate-400" : ""
          }`}
        >
          {v}
        </span>
      ))}
    </span>
  );

  return (
    <span className="inline-flex flex-col">
      {/* Where the carries go. Dashed, so they read as somewhere to write
          rather than as part of the sum. */}
      {row("", Array.from({ length: width }, () => ""), { boxed: true })}
      {row("", cells(q.a))}
      {row("+", cells(q.b))}
      {row("", Array.from({ length: width }, () => ""), { rule: true })}
    </span>
  );
};
