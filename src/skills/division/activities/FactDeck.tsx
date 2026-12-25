import React, { useState } from "react";
import type { ActivityProps } from "../../types";
import { composeHints, modeAt, openWith } from "../../kit";
import { buildFactQuestion, type FactMode, type FactQuestion, type FactSetup } from "../internal/data/divisionFacts";
import { td } from "../internal/i18n";
import { Answers } from "../internal/ui/Answers";
import { SumBoxes } from "../internal/ui/printed";
import { useDivisionRound } from "../internal/useDivisionRound";
import { themeSystem } from "../../../lib/themeSystem";

/**
 * The fact deck — division answered from a multiplication already known.
 *
 * A card carries the division; a helper carries the multiplication that answers
 * it. Seven techniques, one idea: a child who cannot recall `56 ÷ 7` almost
 * always *can* recall `7 × 8`, and the whole of this engine is teaching them
 * that those are the same piece of knowledge asked from opposite ends.
 *
 * The helper is written as a question — `7 × ? = 56` — and never as its own
 * answer. A helper card reading `7 × 8 = 56` beside `56 ÷ 7 = ?` is not a
 * scaffold, it is the answer with an extra step.
 */

interface FactParams {
  question?: FactSetup;
  mode?: FactMode;
  questionsPerRound?: number;
}

export function buildQuestion(params: FactParams, index: number, seen?: Set<string>): FactQuestion {
  const setup: FactSetup = { ...params, ...params.question };
  const mode = modeAt<FactMode>(setup, index + 1, "easy_divisors");
  return buildFactQuestion(setup, mode, index, seen);
}

export const promptFor = (question: FactQuestion): string => question.prompt;

/**
 * The ladder, opening with the lesson's own words.
 *
 * All fifty-six division lessons author a `kidTip` and, until this, not one
 * was read: these ladders took the question and nothing else. `openWith`
 * puts it back as rung one without costing the worked step — see the kit.
 */
export function factHints(question: FactQuestion, kidTip?: string): string[] {
  return openWith(kidTip, factHintsRungs(question));
}

function factHintsRungs(question: FactQuestion): string[] {
  const { divisor, dividend } = question;
  switch (question.mode) {
    case "family":
      return composeHints(
        td("facts.hint.family1"),
        td("facts.hint.family2", { n: dividend }),
      );
    case "table_divide":
      return composeHints(
        td("facts.hint.table1", { n: dividend, d: divisor }),
        td("facts.hint.table2"),
      );
    case "missing_factor":
      return composeHints(
        td("facts.hint.missing1"),
        td("facts.hint.missing2", { n: dividend, d: divisor }),
      );
    case "repeated_halving":
      return composeHints(
        divisor === 4 ? td("facts.hint.halve4") : td("facts.hint.halve8"),
        td("facts.hint.halve2"),
      );
    case "known_fact":
      return composeHints(
        td("facts.hint.known1"),
        td("facts.hint.known2", { n: dividend, d: divisor }),
      );
    default:
      /*
       * The third rung used to read "it takes more than six 5s to get there",
       * which is true, vague, and occasionally trivial — for 6 ÷ 3 it said
       * "fewer than six 3s", which rules out almost nothing. Bracketing against
       * ten is the nudge a child can actually use: ten of anything is the one
       * multiple they never have to work out.
       */
      return composeHints(
        td("facts.hint.ask1", { n: dividend, d: divisor }),
        td("facts.hint.ask2", { n: dividend, d: divisor }),
        td(divisor * 10 > dividend ? "facts.hint.underTen" : "facts.hint.overTen", { d: divisor, ten: divisor * 10 }),
      );
  }
}

export const FactDeck: React.FC<ActivityProps<FactParams>> = (props) => {
  const scaffold = props.koda.config.isEnabled("inverse_scaffold", true);
  const [ticked, setTicked] = useState<string[]>([]);
  const [helper, setHelper] = useState<string | null>(null);
  const [found, setFound] = useState(false);
  const play = useDivisionRound<FactSetup, FactQuestion>(props, {
    build: buildQuestion,
    hints: factHints,
    title: td("facts.title"),
    icon: { iconName: "Layers", iconTone: "purple" },
    reset: () => {
      setTicked([]);
      setHelper(null);
      setFound(false);
    },
  });
  const { question, busy, practising } = play;
  const answerWith = (value: number): void => {
    // The total has to be found in the row, and the fact chosen, before it can be used.
    if ((question.row && !found) || (question.helperChoices && !helper)) return play.refuse();
    play.judge(value === question.answer, String(value),
      td("facts.soRight", { d: question.divisor, q: question.quotient, n: question.dividend }));
  };

  if (question.equations) {
    const wanted = question.trueEquations ?? [];
    return play.frame(<>
      <div className="flex flex-col gap-2">
        {question.equations.map((text) => (
          <button key={text} type="button" disabled={busy} aria-pressed={ticked.includes(text)}
            onClick={() => {
              play.move();
              setTicked((current) => (current.includes(text) ? current.filter((one) => one !== text) : [...current, text]));
            }}
            className={themeSystem.button(ticked.includes(text) ? "primary" : "secondary", "lg", "min-h-12")}>
            {text}
          </button>
        ))}
      </div>
      <button type="button" disabled={ticked.length === 0 || busy} className={themeSystem.button("primary", "lg", "min-h-12")}
        onClick={() => play.judge(wanted.length === ticked.length && wanted.every((one) => ticked.includes(one)),
          ticked.join(" | "), td("facts.allFour"))}>
        {ticked.length === 0 ? td("facts.checkThese") : td("facts.checkTheseCount", { count: ticked.length })}
      </button>
    </>, ticked.length > 0);
  }

  return play.frame(<>
    <p className="text-center text-3xl font-bold tracking-wide text-ink">{question.dividend} ÷ {question.divisor}</p>
    {question.row && (
      <div className="grid grid-cols-6 gap-1.5 rounded-2xl bg-surface p-3">
        {question.row.map((value, i) => (
          <div key={value} className="flex flex-col items-center gap-0.5">
            <span className="text-sm text-muted">{i + 1}</span>
            <button type="button" disabled={busy} aria-label={td("facts.columnLabel", { column: i + 1, value })}
              onClick={() => {
                if (value !== question.dividend) return play.refuse();
                play.move();
                setFound(true);
              }}
              className={`min-h-12 w-full rounded-lg text-base font-semibold ${
                found && value === question.dividend ? "bg-emerald-600 text-white" : "bg-surface-muted text-ink"}`}>
              {value}
            </button>
          </div>
        ))}
      </div>
    )}
    {scaffold && !practising && !question.row && !question.chain && !question.helperChoices && (
      <p className="text-center text-lg text-muted">{question.helper}</p>
    )}
    {/* Each halving starts from the one before, so only the first can be written out. */}
    {question.chain && scaffold && !practising && (
      <p className="whitespace-pre-line text-center text-lg text-muted">
        {question.chain.map((line, i) => (i === 0 ? `${line.split(" = ")[0]} = ?` : "? ÷ 2 = ?")).join("\n")}
      </p>
    )}
    {question.helperChoices && <>
      <p className="text-center text-base text-muted">{td(helper ? "facts.nowUse" : "facts.whichHelps")}</p>
      {helper
        ? <p className="text-center text-xl font-bold text-ink">{helper}</p>
        : <Answers values={question.helperChoices} disabled={busy} onPick={(text) => {
          if (text !== question.helperAnswer) {
            play.refuse();
            play.guide.stumbled();
            return;
          }
          play.move();
          setHelper(text);
        }} />}
    </>}
    <Answers values={question.choices} onPick={answerWith}
      disabled={busy || (question.helperChoices !== undefined && helper === null)} />
  </>, found || helper !== null);
};

/* -------------------------------------------------------------------------- */
/* On paper                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The fact deck prints, because its questions are already written ones.
 *
 * `family` and `table_divide` do not: one needs seven tick-boxes and the other a
 * grid, and both would print as a caption beside an empty space. They fall back
 * to `prompt`, which states the whole question, and the sheet is honest about
 * what it is asking.
 */
export function printedFor(question: FactQuestion): { text: string; answer: string } | null {
  /*
   * These two used to report themselves unprintable, and both were wrong about
   * it. "Write the four facts" is a better question on paper than on screen —
   * four blank lines instead of seven tick boxes — and the table row prints as
   * a figure. A lesson that cannot print is a real answer; a lesson that has
   * not been thought about is not.
   */
  if (question.mode === "family") {
    return {
      text: td("facts.printed.family", { d: question.divisor, q: question.quotient, n: question.dividend }),
      answer: (question.trueEquations ?? []).join(",  "),
    };
  }
  if (question.mode === "table_divide") {
    return {
      text: td("facts.printed.table", { n: question.dividend, d: question.divisor }),
      answer: String(question.quotient),
    };
  }
  return { text: `${question.dividend} ÷ ${question.divisor} =`, answer: String(question.quotient) };
}

/** Only the table lesson draws anything; the rest are written questions. */
export const figureFor = (question: FactQuestion): React.ReactNode | null => {
  const { dividend, divisor } = question;
  if (!question.row) {
    const sums = question.equations
      ? ["? × ?", "? × ?", "? ÷ ?", "? ÷ ?"]
      : question.chain ? question.chain.map((_, i) => (i === 0 ? `${dividend} ÷ 2` : "? ÷ 2")) : [`${dividend} ÷ ${divisor}`];
    return <SumBoxes sums={sums} label={td("figure.boxes")} />;
  }
  const cell = 26;
  const w = question.row.length * cell + 8;
  return (
    <svg
      viewBox={`0 0 ${w} 44`}
      width={w}
      height={44}
      role="img"
      aria-label={td("facts.rowLabel", { d: question.divisor })}
      className="text-slate-900"
    >
      {question.row.map((value, i) => (
        <g key={value}>
          <text x={4 + i * cell + cell / 2} y={12} fontSize="8" textAnchor="middle" fill="currentColor">
            {i + 1}
          </text>
          <rect
            x={4 + i * cell}
            y={16}
            width={cell - 3}
            height={20}
            rx={3}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.1"
          />
          <text x={4 + i * cell + (cell - 3) / 2} y={30} fontSize="10" textAnchor="middle" fill="currentColor">
            {value}
          </text>
        </g>
      ))}
    </svg>
  );
};

export function methodFor(question: FactQuestion): string[] {
  if (question.mode === "family") {
    return [
      td("facts.method.family1"),
      td("facts.method.family2"),
      td("facts.method.family3"),
    ];
  }
  if (question.mode === "table_divide") {
    return [td("facts.method.table1"), td("facts.method.table2")];
  }
  return question.mode === "repeated_halving"
    ? [td("facts.method.halve1"), td("facts.method.halve2")]
    : [
        td("facts.method.fact1"),
        td("facts.method.fact2"),
      ];
}
