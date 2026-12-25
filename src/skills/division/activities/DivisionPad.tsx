import React, { useState } from "react";
import type { ActivityProps } from "../../types";
import { composeHints, modeAt, openWith } from "../../kit";
import {
  answerMatches,
  buildColumnQuestion,
  judgeDigit,
  type ColumnMode,
  type ColumnQuestion,
  type ColumnSetup,
} from "../internal/data/divisionColumn";
import { td } from "../internal/i18n";
import { NumberPad } from "../internal/ui/NumberPad";
import { BusStop } from "../internal/ui/printed";
import { useDivisionRound } from "../internal/useDivisionRound";

/**
 * Short division, long division, and the first step past the point.
 *
 * Digits are judged where they are written rather than at the end. That is not
 * strictness — it is the difference between a method and a guess. A child who
 * puts 6 where 7 belongs and carries on spends four more steps on an answer that
 * stopped being recoverable at the first one, and the cross at the bottom tells
 * them nothing about where. Here a wrong digit is marked in its own place and the
 * right ones before it stay.
 *
 * Long division is the same loop with a wider divisor. The estimate stops being
 * free: "how many 23s in 147" is a guess a child checks and revises.
 */

interface ColumnParams {
  question?: ColumnSetup;
  mode?: ColumnMode;
  questionsPerRound?: number;
}

export function buildQuestion(params: ColumnParams, index: number, seen?: Set<string>): ColumnQuestion {
  const setup: ColumnSetup = { ...params, ...params.question };
  const mode = modeAt<ColumnMode>(setup, index + 1, "short_exact");
  return buildColumnQuestion(setup, mode, index, seen);
}

export const promptFor = (question: ColumnQuestion): string => question.prompt;

/**
 * A ladder per mode, because the modes go wrong in different places.
 *
 * These five levels used to share one ladder, and it was the worst writing in
 * the skill: rungs two and three said the same thing twice, and it offered
 * `short_exact` — the mode that never carries — advice about what to do with a
 * carry. A child stuck on level 33 was being told about a step their question
 * does not contain.
 *
 * This is also the place where hint quality matters most. From here on the
 * lessons are the hard ones, and with no prompt read aloud the ladder is the
 * only support left.
 */
/**
 * The ladder, opening with the lesson's own words.
 *
 * All fifty-six division lessons author a `kidTip` and, until this, not one
 * was read: these ladders took the question and nothing else. `openWith`
 * puts it back as rung one without costing the worked step — see the kit.
 */
export function columnHints(question: ColumnQuestion, kidTip?: string): string[] {
  return openWith(kidTip, columnHintsRungs(question));
}

function columnHintsRungs(question: ColumnQuestion): string[] {
  const { divisor, dividend } = question;
  const first = question.dividendDigits[0];

  switch (question.mode) {
    case "short_exact":
      return composeHints(
        td("column.hint.exact1"),
        td("column.hint.exact2", { n: dividend, d: divisor }),
        td("column.hint.exact3"),
      );
    case "short_exchange":
      return composeHints(
        td("column.hint.exchange1", { d: divisor, first }),
        td("column.hint.exchange2"),
        td("column.hint.exchange3"),
      );
    case "short_remainder":
      return composeHints(
        td("column.hint.remainder1"),
        td("column.hint.remainder2"),
        td("column.hint.remainder3"),
      );
    case "zero_digit":
      return composeHints(
        td("column.hint.zero1"),
        td("column.hint.zero2", { d: divisor }),
        td("column.hint.zero3"),
      );
    case "long_exact":
    case "long_remainder":
      return composeHints(
        td("column.hint.long1", { d: divisor }),
        td("column.hint.long2", { d: divisor }),
        question.mode === "long_remainder"
          /* The two long-division lessons share their first two rungs and part
             company here, which is the honest relationship between them: one
             ends on nothing left, the other on what is left. Trimming both to
             the same sentence lost that. */
          ? td("column.hint.longRemainder3")
          : td("column.hint.longExact3"),
      );
    default:
      return composeHints(
        td("column.hint.decimal1"),
        td("column.hint.decimal2"),
        td("column.hint.decimal3"),
      );
  }
}

export const DivisionPad: React.FC<ActivityProps<ColumnParams>> = (props) => {
  const scaffold = props.koda.config.isEnabled("inverse_scaffold", true);
  const notation = props.koda.config.get("remainderNotation", "r");
  const [digits, setDigits] = useState<number[]>([]);
  const [decimals, setDecimals] = useState<number[]>([]);
  const [remainder, setRemainder] = useState("");
  const play = useDivisionRound<ColumnSetup, ColumnQuestion>(props, {
    build: buildQuestion,
    hints: columnHints,
    title: td("column.title"),
    icon: { iconName: "Divide", iconTone: "indigo" },
    reset: () => {
      setDigits([]);
      setDecimals([]);
      setRemainder("");
    },
    // The digits above the line were each right; only what is left was not.
    clear: () => setRemainder(""),
  });
  const { question, busy, practising } = play;
  const { divisor, steps, dividendDigits, decimalDigits } = question;
  // Not `===`: for one frame a new question still has the last one's digits.
  const wholeDone = digits.length >= dividendDigits.length;
  const decimalsDone = !question.hasDecimal || decimals.length === decimalDigits.length;
  const working = wholeDone ? undefined : steps[digits.length].working;

  /*
   * A digit is an answer: each one decides the next column, so a wrong one is
   * marked where it was written and the digits before it stay.
   */
  const digit = (n: number): void => {
    if (wholeDone && decimalsDone) {
      if (question.wantsRemainder) setRemainder((value) => (value.length >= 2 ? value : value + n));
      else play.refuse();
      return;
    }
    const right = working !== undefined ? judgeDigit(working, divisor, n) === "ok" : n === decimalDigits[decimals.length];
    if (!right) return play.judge(false, [...digits, ...decimals, n].join(""), "");
    play.move();
    if (wholeDone) setDecimals([...decimals, n]);
    else setDigits([...digits, n]);
  };
  const backspace = (): void => {
    if (remainder !== "") setRemainder(remainder.slice(0, -1));
    else if (decimals.length > 0) setDecimals(decimals.slice(0, -1));
    else setDigits(digits.slice(0, -1));
  };
  const whole = Number(digits.join(""));
  const given = question.hasDecimal ? `${whole}.${decimals.join("")}` : question.wantsRemainder ? `${whole} ${notation} ${remainder}` : String(whole);
  const cell = "relative inline-block min-w-9 text-center font-bold text-ink";
  const next = (at: boolean) => (at ? "?" : "\u00a0");

  return play.frame(<>
    <div className="mx-auto font-mono text-3xl" data-testid="bus-stop" dir="ltr">
      <div className="flex items-end">
        <span className="invisible pr-2">{divisor}</span>
        <span className="border-b-2 border-ink px-1 pb-1">
          {dividendDigits.map((_, i) => <span key={i} className={cell}>{digits[i] ?? next(i === digits.length)}</span>)}
          {question.hasDecimal && <>
            <span className="font-bold text-ink">.</span>
            {decimalDigits.map((_, i) => (
              <span key={i} className={cell}>{decimals[i] ?? next(wholeDone && i === decimals.length)}</span>
            ))}
          </>}
        </span>
      </div>
      <div className="flex items-start">
        <span className="pr-2 pt-2 text-muted">{divisor}</span>
        <span className="border-l-2 border-ink px-1 pt-2">
          {dividendDigits.map((value, i) => (
            <span key={i} className={cell}>
              {/* What was left, written small in front of the digit it joins. */}
              {i > 0 && digits.length >= i && steps[i - 1].carry > 0 && (
                <sup className="absolute -left-1 -top-1 text-base text-rose-500">{steps[i - 1].carry}</sup>
              )}
              {value}
            </span>
          ))}
          {question.hasDecimal && <span className="text-muted">.{decimalDigits.map(() => "0").join("")}</span>}
        </span>
      </div>
    </div>
    {working !== undefined && scaffold && !practising && (
      <p className="text-center text-lg text-muted" data-testid="working">{td("column.howManyIn", { d: divisor, working })}</p>
    )}
    {question.wantsRemainder && wholeDone && (
      <div className="flex items-center justify-center gap-2 text-lg">
        <span className="text-muted">{td("column.leftOver")}</span>
        <span data-testid="remainder-slot" aria-label={td("remainder.leftLabel", { value: remainder || td("place.empty") })}
          className="min-h-12 min-w-16 rounded-xl border-2 border-rose-500 px-3 py-1 text-center text-2xl font-bold text-ink">
          {remainder || "?"}
        </span>
      </div>
    )}
    <NumberPad onDigit={digit} onBackspace={backspace} disabled={busy}
      canSubmit={wholeDone && decimalsDone && (!question.wantsRemainder || remainder !== "")}
      onSubmit={() => play.judge(answerMatches(question, digits, remainder, decimals), given,
        `${question.dividend} ÷ ${divisor} = ${question.expected}.`)} />
  </>, digits.length > 0);
};

/* -------------------------------------------------------------------------- */
/* On paper                                                                    */
/* -------------------------------------------------------------------------- */

export function printedFor(question: ColumnQuestion): { text: string; answer: string } | null {
  return { text: `${question.divisor} ) ${question.dividend}`, answer: question.expected };
}

export function methodFor(question: ColumnQuestion): string[] {
  /*
   * The mode decides, not the divisor.
   *
   * `decimal_tail` draws divisors either side of ten — 4 and 50 are both in its
   * pool — so branching on `divisor > 9` gave one sheet the long-division
   * method and another the short one, for the same lesson.
   */
  if (question.mode === "decimal_tail") {
    return [
      td("column.method.decimal1"),
      td("column.method.decimal2"),
      td("column.method.decimal3"),
    ];
  }
  return question.mode === "long_exact" || question.mode === "long_remainder"
    ? [
        td("column.method.long1"),
        td("column.method.long2"),
        td("column.method.long3"),
      ]
    : [
        td("column.method.short1"),
        td("column.method.short2"),
        td("column.method.short3"),
      ];
}

/** The method laid out with nothing above the line. */
export const figureFor = (question: ColumnQuestion): React.ReactNode =>
  <BusStop divisor={question.divisor} digits={question.dividendDigits} zeros={question.decimalDigits.length} label={td("figure.written")} />;
