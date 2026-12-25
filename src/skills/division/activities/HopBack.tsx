import React, { useMemo, useState } from "react";
import { Undo2 } from "lucide-react";
import type { ActivityProps } from "../../types";
import { composeHints, modeAt, openWith } from "../../kit";
import {
  buildLineQuestion,
  lineBlockedBecause,
  lineChoices,
  type LineMode,
  type LineQuestion,
  type LineSetup,
} from "../internal/data/divisionLine";
import { td } from "../internal/i18n";
import { Answers } from "../internal/ui/Answers";
import { useDivisionRound } from "../internal/useDivisionRound";
import { themeSystem } from "../../../lib/themeSystem";

/**
 * Division as repeated subtraction, walked along a line.
 *
 * This is the engine that makes `48 ÷ 6` a thing you *do* rather than a fact you
 * either have or have not got: start at 48, take 6 away, and keep taking 6 away
 * until there is nothing left. The number of times you could do it is the
 * answer, and a child who has done it once has a way back into every division
 * fact they have not learned yet.
 *
 * Every question here is a grouping question, enforced by the type of
 * `drawGroupQuotient`. See `divisionLine.ts` for why that matters.
 */

interface LineParams {
  question?: LineSetup;
  mode?: LineMode;
  questionsPerRound?: number;
}

export function buildQuestion(params: LineParams, index: number, seen?: Set<string>): LineQuestion {
  const setup: LineSetup = { ...params, ...params.question };
  const mode = modeAt<LineMode>(setup, index + 1, "back_to_zero");
  return buildLineQuestion(setup, mode, index, seen);
}

export const promptFor = (question: LineQuestion): string => question.prompt;

/**
 * The ladder, opening with the lesson's own words.
 *
 * All fifty-six division lessons author a `kidTip` and, until this, not one
 * was read: these ladders took the question and nothing else. `openWith`
 * puts it back as rung one without costing the worked step — see the kit.
 */
export function lineHints(question: LineQuestion, kidTip?: string): string[] {
  return openWith(kidTip, lineHintsRungs(question));
}

function lineHintsRungs(question: LineQuestion): string[] {
  switch (question.mode) {
    case "back_to_zero":
      return composeHints(
        td("line.hint.back1", { d: question.divisor }),
        td("line.hint.back2"),
        td("line.hint.back3"),
      );
    case "count_hops":
      return composeHints(
        td("line.hint.count1"),
        td("line.hint.count2"),
      );
    case "forward_to_total":
      return composeHints(
        td("line.hint.forward1", { d: question.divisor, d2: question.divisor * 2, d3: question.divisor * 3 }),
        td("line.landOnTotal"),
        td("line.countedOn"),
      );
    default:
      return composeHints(td("line.hint.look"));
  }
}

/** The line's drawing size; it shrinks to fit a phone. */
const LINE = { width: 360, height: 84, inset: 20, base: 48 };

export const HopBack: React.FC<ActivityProps<LineParams>> = (props) => {
  const badges = props.koda.config.isEnabled("counting_badges", true);
  const [made, setMade] = useState(0);
  const play = useDivisionRound<LineSetup, LineQuestion>(props, {
    build: buildQuestion,
    hints: lineHints,
    title: td("line.title"),
    icon: { iconName: "MoveHorizontal", iconTone: "cyan" },
    reset: (question) => setMade(question.prefilled ? question.quotient : 0),
  });
  const { question, busy } = play;
  const { divisor, quotient } = question;
  const back = question.direction === "back";
  const position = question.start + (back ? -1 : 1) * made * divisor;
  const finished = made === quotient;

  const hop = (by: 1 | -1): void => {
    if (by > 0 && finished) {
      play.refuse();
      play.guide.stumbled();
      return;
    }
    play.move();
    setMade(made + by);
  };
  const answerWith = (value: number): void => {
    if (lineBlockedBecause(question, position)) return play.refuse();
    play.judge(value === question.answer, String(value), td("line.exactly", { n: question.dividend, d: divisor, q: quotient }));
  };
  const choices = useMemo(() => lineChoices(question), [question]);
  const at = (stop: number) => LINE.inset + (stop / quotient) * (LINE.width - LINE.inset * 2);
  /** The stop a hop number starts from, counted from nought. */
  const stopAfter = (hops: number) => (back ? quotient - hops : hops);
  // How many hops it took is the question, so the count stops when they do.
  const count = finished ? "?" : made;

  return play.frame(<>
    <svg data-testid="line" viewBox={`0 0 ${LINE.width} ${LINE.height}`} width="100%" role="img"
      aria-label={td("line.markerLabel", { position, count })} className="text-ink">
      <line x1={at(0)} x2={at(quotient)} y1={LINE.base} y2={LINE.base} stroke="currentColor" strokeWidth="2" />
      {Array.from({ length: made }, (_, i) => {
        const [from, to] = [at(stopAfter(i)), at(stopAfter(i + 1))];
        return <path key={i} d={`M ${from} ${LINE.base - 5} Q ${(from + to) / 2} 4 ${to} ${LINE.base - 5}`}
          fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-indigo-500" />;
      })}
      {Array.from({ length: quotient + 1 }, (_, stop) => {
        const reachedStop = back ? stop >= quotient - made : stop <= made;
        const here = stop === stopAfter(made);
        return <g key={stop}>
          <circle cx={at(stop)} cy={LINE.base} r={here ? 7 : 4} fill="currentColor"
            className={here ? "text-pink-500" : reachedStop ? "text-indigo-500" : "text-muted"} />
          <text x={at(stop)} y={LINE.base + 24} textAnchor="middle" fontSize="13" fontWeight={here ? 800 : 500} fill="currentColor">
            {stop * divisor}
          </text>
        </g>;
      })}
    </svg>
    {badges && !question.prefilled && (
      <p className="text-center text-base text-muted">
        {finished ? `? × ${divisor}` : td("line.hopsOf", { count: made, d: divisor })}
      </p>
    )}
    {!question.prefilled && (
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={() => hop(1)} disabled={busy}
          aria-label={td(back ? "line.hopBack" : "line.hopOn", { d: divisor })}
          className={themeSystem.button("primary", "lg", "min-h-12 min-w-20")}>
          {back ? `− ${divisor}` : `+ ${divisor}`}
        </button>
        <button type="button" onClick={() => hop(-1)} disabled={made === 0 || busy} aria-label={td("line.undoLabel")}
          className={themeSystem.button("secondary", "md", "min-h-12")}>
          <Undo2 aria-hidden="true" />
          {td("undo")}
        </button>
      </div>
    )}
    <Answers values={choices} onPick={answerWith} disabled={busy} />
  </>, !question.prefilled && made > 0);
};

/* -------------------------------------------------------------------------- */
/* On paper                                                                    */
/* -------------------------------------------------------------------------- */

export function printedFor(question: LineQuestion): { text: string; answer: string } | null {
  switch (question.mode) {
    case "count_hops":
      return {
        text: td("line.printed.count", { d: question.divisor }),
        answer: String(question.quotient),
      };
    case "forward_to_total":
      return {
        text: td("line.printed.forward", { n: question.dividend, d: question.divisor }),
        answer: String(question.quotient),
      };
    default:
      return {
        text: td("line.prompt.back_to_zero", { n: question.dividend, d: question.divisor }),
        answer: String(question.quotient),
      };
  }
}

/**
 * The line, with its ticks and neither end filled in.
 *
 * Ticks sit at every multiple of the divisor because that is what a hop lands
 * on — printing a line ruled in ones would be a different, harder task than the
 * one on screen. Only the two ends are labelled; the landings in between are
 * what the child is working out.
 */
export const figureFor = (question: LineQuestion): React.ReactNode | null => {
  const stops = question.quotient;
  const W = 280;
  const at = (i: number) => (i / Math.max(1, stops)) * W;

  return (
    <svg
      viewBox="-16 0 312 40"
      width={312}
      height={40}
      role="img"
      aria-label={td("line.figureLabel", { n: question.dividend, d: question.divisor })}
      className="text-slate-900"
    >
      <line x1={0} y1={16} x2={W} y2={16} stroke="currentColor" strokeWidth="1.5" />
      {Array.from({ length: stops + 1 }, (_, i) => (
        <line
          key={i}
          x1={at(i)}
          y1={i === 0 || i === stops ? 8 : 11}
          x2={at(i)}
          y2={22}
          stroke="currentColor"
          strokeWidth={i === 0 || i === stops ? 2.2 : 1.2}
        />
      ))}
      <text x={at(0)} y={35} fontSize="11" textAnchor="middle" fill="currentColor">
        0
      </text>
      <text x={at(stops)} y={35} fontSize="11" textAnchor="middle" fill="currentColor">
        {question.dividend}
      </text>
    </svg>
  );
};

export function methodFor(question: LineQuestion): string[] {
  /*
   * No number from the question.
   *
   * A sheet prints one method for all twenty questions, taken from the first
   * one drawn — so "jump back 7 each time" is wrong for the nineteen that hop
   * by something else. It said exactly that until somebody printed one.
   */
  return question.direction === "back"
    ? [
        td("line.method.back1"),
        td("line.method.back2"),
        td("line.method.back3"),
      ]
    : [td("line.method.forward1"), td("line.landOnTotal"), td("line.countedOn")];
}
