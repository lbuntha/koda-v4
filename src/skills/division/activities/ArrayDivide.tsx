import React, { useMemo, useState } from "react";
import type { ActivityProps } from "../../types";
import { answerChoices, composeHints, modeAt, openWith } from "../../kit";
import {
  arrayBlockedBecause,
  buildArrayQuestion,
  rowsOf,
  type ArrayMode,
  type ArrayQuestion,
  type ArraySetup,
} from "../internal/data/divisionArray";
import { TONE_CLASS } from "../internal/data/divisionTray";
import { td } from "../internal/i18n";
import { Answers } from "../internal/ui/Answers";
import { useDivisionRound } from "../internal/useDivisionRound";
import { themeSystem } from "../../../lib/themeSystem";

/**
 * The array, read as a division.
 *
 * Multiplication builds an array from two sides and asks for the total. This
 * starts from the total and asks for a side, which is the same picture answering
 * the opposite question — and the reason a child who can multiply confidently
 * can still be stuck on division. The grid has to be *made* before it will take
 * an answer: reading a side off a shape you built is the technique, and
 * answering from the prompt alone bypasses it.
 *
 *   total_and_side   the row count is given; find the width of a row
 *   two_divisions    one array, both of the sentences it shows
 *   partial_row      rows of a fixed width; the short last row is the remainder
 */

interface ArrayParams {
  question?: ArraySetup;
  mode?: ArrayMode;
  questionsPerRound?: number;
}

export function buildQuestion(
  params: ArrayParams,
  index: number,
  seen?: Set<string>,
): ArrayQuestion {
  const setup: ArraySetup = { ...params, ...params.question };
  const mode = modeAt<ArrayMode>(setup, index + 1, "total_and_side");
  return buildArrayQuestion(setup, mode, index, seen);
}

export const promptFor = (question: ArrayQuestion): string => question.prompt;

/**
 * The ladder, opening with the lesson's own words.
 *
 * All fifty-six division lessons author a `kidTip` and, until this, not one
 * was read: these ladders took the question and nothing else. `openWith`
 * puts it back as rung one without costing the worked step — see the kit.
 */
export function arrayHints(question: ArrayQuestion, kidTip?: string): string[] {
  return openWith(kidTip, arrayHintsRungs(question));
}

function arrayHintsRungs(question: ArrayQuestion): string[] {
  switch (question.mode) {
    case "total_and_side":
      return composeHints(
        td("array.hint.side1", { d: question.divisor }),
        td("array.hint.side2"),
        td("array.hint.side3"),
      );
    case "two_divisions":
      return composeHints(
        td("array.hint.pair1"),
        td("array.hint.pair2"),
        td("array.hint.pair3"),
      );
    case "partial_row":
      return composeHints(
        td("array.hint.partial1", { d: question.divisor }),
        td("array.onlyFull"),
        td("array.hint.partial3"),
      );
    default:
      return composeHints(td("array.hint.look"));
  }
}

export const ArrayDivide: React.FC<ActivityProps<ArrayParams>> = (props) => {
  const badges = props.koda.config.isEnabled("counting_badges", true);
  const [rows, setRows] = useState(0);
  const [placed, setPlaced] = useState(0);

  const play = useDivisionRound<ArraySetup, ArrayQuestion>(props, {
    build: buildQuestion,
    hints: arrayHints,
    title: td("array.title"),
    icon: { iconName: "Grid3x3", iconTone: "indigo" },
    reset: () => {
      setRows(0);
      setPlaced(0);
    },
  });
  const { question, busy } = play;
  const fixedWidth = question.rowWidth !== undefined;
  const left = question.dividend - placed;
  const small = question.dividend > 40;
  const layout: number[] = fixedWidth
    ? rowsOf(placed, question.rowWidth as number)
    : Array.from({ length: rows }, (_, i) => Math.floor(placed / rows) + (i < placed % rows ? 1 : 0));

  const changeRows = (by: 1 | -1): void => {
    play.move();
    setRows(rows + by);
    // With no row left there is nowhere for the squares to be.
    if (rows + by === 0) setPlaced(0);
  };
  const place = (count: number): void => {
    if (!fixedWidth && rows === 0) return play.refuse();
    play.move();
    setPlaced(count);
  };
  const answerWith = (value: number): void => {
    if (arrayBlockedBecause(question, rows, placed)) {
      play.refuse();
      play.guide.stumbled();
      return;
    }
    play.judge(value === question.answer, String(value), question.mode === "partial_row"
      ? td("array.fullRows", { q: question.quotient, r: question.remainder })
      : td("array.eachRow", { q: question.quotient }));
  };
  const choices = useMemo(() => answerChoices(question.answer, question.id, { min: 1 }), [question]);
  const square = (size: string, key: number) => <span key={key} className={`rounded ${size} ${TONE_CLASS[question.tone]}`} />;
  const action = (label: string, words: string, onClick: () => void, off: boolean) => (
    <button type="button" onClick={onClick} disabled={off || busy} aria-label={label}
      className={themeSystem.button("secondary", "md", "min-h-12")}>{words}</button>
  );

  if (question.pairs) return play.frame(<>
    <div data-testid="array" aria-label={td("array.rowsOfLabel", { d: question.divisor, q: question.quotient })}
      className="mx-auto flex flex-col items-center gap-1 rounded-2xl bg-surface p-3">
      {Array.from({ length: question.divisor }, (_, r) => (
        <div key={r} className="flex gap-1">{Array.from({ length: question.quotient }, (_, c) => square("h-5 w-5", c))}</div>
      ))}
    </div>
    <Answers values={question.pairs} disabled={busy}
      onPick={(value) => play.judge(value === question.expected, value, td("array.bothTrue"))} />
  </>);

  return play.frame(<>
    <p className="text-center text-base text-muted">
      {td("array.stillToPlace", { left })}
      {!fixedWidth && ` · ${td("array.rows", { count: rows })}`}
    </p>
    <div data-testid="array" aria-label={td("array.arrayLabel", { rows, placed })}
      className="mx-auto flex min-h-20 flex-col items-start justify-center gap-1 rounded-2xl bg-surface p-3">
      {layout.map((count, r) => (
        <div key={r} className="flex min-h-4 items-center gap-1">
          {Array.from({ length: count }, (_, c) => square(small ? "h-4 w-4" : "h-5 w-5", c))}
          {/* Counting along a row is the last step, so the number goes once all are placed. */}
          {badges && count > 0 && left > 0 && <span className="pl-2 text-sm text-muted">{count}</span>}
        </div>
      ))}
      {layout.length === 0 && <span className="text-base text-muted">{td("array.nothingPlaced")}</span>}
    </div>
    <div className="flex flex-wrap justify-center gap-2">
      {!fixedWidth && action(td("array.addRow"), td("array.plusRow"), () => changeRows(1), rows >= 12)}
      {!fixedWidth && action(td("array.removeRow"), td("array.minusRow"), () => changeRows(-1), rows === 0)}
      {action(td("array.placeOne"), td("array.placeOne"), () => place(placed + 1), left <= 0)}
      {action(td("array.placeRest"), td("array.placeRest"), () => place(question.dividend), left <= 0)}
    </div>
    <Answers values={choices} onPick={answerWith} disabled={busy} />
  </>, rows > 0 || placed > 0);
};

/* -------------------------------------------------------------------------- */
/* On paper                                                                    */
/* -------------------------------------------------------------------------- */

export function printedFor(question: ArrayQuestion): { text: string; answer: string } | null {
  switch (question.mode) {
    case "two_divisions":
      return {
        text: td("array.printed.pair", { d: question.divisor, q: question.quotient }),
        answer: `${question.dividend} ÷ ${question.divisor} = ${question.quotient} ${td("array.and")} ${question.dividend} ÷ ${question.quotient} = ${question.divisor}`,
      };
    case "partial_row":
      return {
        text: td("array.printed.partial", { n: question.dividend, d: question.divisor }),
        answer: td("array.printed.partialAnswer", { q: question.quotient, r: question.remainder }),
      };
    default:
      return {
        text: td("array.prompt.total_and_side", { n: question.dividend, d: question.divisor }),
        answer: String(question.quotient),
      };
  }
}

/**
 * The grid, drawn empty — except where the question is to *read* one.
 *
 * `two_divisions` prints the array filled, because there the array is given and
 * the sentences are the work. The other two print loose counters and an empty
 * frame, because there the arranging is the work and a filled grid would do it
 * for them.
 */
export const figureFor = (question: ArrayQuestion): React.ReactNode | null => {
  if (question.mode === "two_divisions") {
    const cell = 14;
    const w = question.quotient * cell + 8;
    const h = question.divisor * cell + 8;
    return (
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width={w}
        height={h}
        role="img"
        aria-label={td("array.rowsOfLabel", { d: question.divisor, q: question.quotient })}
        className="text-slate-900"
      >
        {Array.from({ length: question.divisor }, (_, r) =>
          Array.from({ length: question.quotient }, (_, c) => (
            <rect
              key={`${r}-${c}`}
              x={4 + c * cell}
              y={4 + r * cell}
              width={cell - 3}
              height={cell - 3}
              rx={2}
              fill="currentColor"
              opacity={0.75}
            />
          )),
        )}
      </svg>
    );
  }

  const perRow = 10;
  const rows = Math.ceil(question.dividend / perRow);
  const pile = rows * 18;
  const height = pile + 74;
  return (
    <svg
      viewBox={`0 0 220 ${height}`}
      width={220}
      height={height}
      role="img"
      aria-label={td("array.countersLabel", { n: question.dividend })}
      className="text-slate-900"
    >
      {Array.from({ length: question.dividend }, (_, i) => (
        <rect
          key={i}
          x={6 + (i % perRow) * 18}
          y={6 + Math.floor(i / perRow) * 18}
          width={12}
          height={12}
          rx={2}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.3"
        />
      ))}
      <rect
        x={6}
        y={pile + 16}
        width={200}
        height={50}
        rx={6}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeDasharray="5 4"
      />
      <text x={12} y={pile + 36} fontSize="10" fill="currentColor">
        {question.mode === "partial_row"
          ? td("array.rowsOf", { d: question.divisor })
          : td("array.equalRows", { d: question.divisor })}
      </text>
    </svg>
  );
};

export function methodFor(question: ArrayQuestion): string[] {
  return question.mode === "partial_row"
    ? [
        td("array.method.partial1"),
        td("array.onlyFull"),
        td("array.method.partial3"),
      ]
    : [
        td("array.method.side1"),
        td("array.method.side2"),
        td("array.method.side3"),
      ];
}
