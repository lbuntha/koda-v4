import React, { useState } from "react";
import type { ActivityProps } from "../../types";
import { composeHints, modeAt, openWith } from "../../kit";
import { buildPlaceQuestion, type PlaceMode, type PlaceQuestion, type PlaceSetup } from "../internal/data/divisionPlace";
import { placeSplit } from "../internal/data/divisionNumbers";
import { listAnd, td } from "../internal/i18n";
import { Slot } from "../internal/ui/Answers";
import { NumberPad } from "../internal/ui/NumberPad";
import { AreaBoxes, SumBoxes } from "../internal/ui/printed";
import { useDivisionRound } from "../internal/useDivisionRound";

/**
 * Division by place value — the year before the algorithm.
 *
 * The child divides one part at a time and the parts are added up for them. That
 * is deliberate: the technique being taught is *choosing the split*, and making
 * them also add 30 and 2 turns a place-value lesson into an addition lesson at
 * the exact moment they are trying to hold a new idea.
 *
 * Levels 29 and 30 are one screen apart and a year apart in difficulty. 96 ÷ 3
 * splits the way the digits read. 84 ÷ 6 does not, and watching the split refuse
 * to be 80 and 4 is the whole lesson.
 */

interface PlaceParams {
  question?: PlaceSetup;
  mode?: PlaceMode;
  questionsPerRound?: number;
}

export function buildQuestion(params: PlaceParams, index: number, seen?: Set<string>): PlaceQuestion {
  const setup: PlaceSetup = { ...params, ...params.question };
  const mode = modeAt<PlaceMode>(setup, index + 1, "split_exact");
  return buildPlaceQuestion(setup, mode, index, seen);
}

export const promptFor = (question: PlaceQuestion): string => question.prompt;

/**
 * The ladder, opening with the lesson's own words.
 *
 * All fifty-six division lessons author a `kidTip` and, until this, not one
 * was read: these ladders took the question and nothing else. `openWith`
 * puts it back as rung one without costing the worked step — see the kit.
 */
export function placeHints(question: PlaceQuestion, kidTip?: string): string[] {
  return openWith(kidTip, placeHintsRungs(question));
}

function placeHintsRungs(question: PlaceQuestion): string[] {
  switch (question.mode) {
    case "tens_quotient":
      return composeHints(
        td("place.hint.tens1", { n: question.dividend, tens: question.dividend / 10 }),
        td("place.hint.tens2", { tens: question.dividend / 10, d: question.divisor }),
        td("place.hint.tens3"),
      );
    case "scale_down":
      return composeHints(
        td("place.hint.scale1", { d: question.divisor }),
        td("place.hint.scale2"),
        td("place.hint.scale3"),
      );
    case "tens_into_tens":
      return composeHints(
        td("place.hint.tensTens1"),
        td("place.hint.tensTens2", { a: question.dividend / 10, b: question.divisor / 10 }),
        td("place.hint.tensTens3"),
      );
    case "split_exact":
      return composeHints(
        td("place.hint.split1", { n: question.dividend, places: placeSplit(question.dividend).join(" + ") }),
        td("place.hint.split2", { d: question.divisor }),
        td("place.hint.split3"),
      );
    case "area_split":
      return composeHints(td("place.hint.area1"), td("place.hint.area2", { d: question.divisor }), td("place.hint.area3"));
    default:
      return composeHints(
        td("place.hint.exchange1", { n: question.dividend, d: question.divisor }),
        td("place.hint.exchange2", { d: question.divisor }),
        td("place.hint.exchange3", { parts: listAnd(question.parts.map(String)), d: question.divisor }),
      );
  }
}

/** One box for each part, and one for the total where there is more than one. */
const wantedIn = (question: PlaceQuestion): number[] =>
  question.parts.length > 1 ? [...question.partQuotients, question.quotient] : question.partQuotients;

export const PlaceValueDesk: React.FC<ActivityProps<PlaceParams>> = (props) => {
  const scaffold = props.koda.config.isEnabled("inverse_scaffold", true);
  const [entries, setEntries] = useState<string[]>([]);
  const [slot, setSlot] = useState(0);
  const play = useDivisionRound<PlaceSetup, PlaceQuestion>(props, {
    build: buildQuestion,
    hints: placeHints,
    title: td("place.title"),
    icon: { iconName: "Columns3", iconTone: "emerald" },
    reset: (question) => {
      setEntries(wantedIn(question).map(() => ""));
      setSlot(0);
    },
    // The parts that were right stay, so the child looks again at the one that was not.
    clear: (question) => {
      const wanted = wantedIn(question);
      const kept = entries.map((value, i) => (Number(value) === wanted[i] ? value : ""));
      setEntries(kept);
      setSlot(Math.max(0, kept.indexOf("")));
    },
    light: () => entries.indexOf(""),
  });
  const { question, busy, guide, practising } = play;
  const { parts, divisor } = question;
  const wanted = wantedIn(question);
  const area = question.mode === "area_split";
  const write = (change: (value: string) => string) =>
    setEntries((current) => current.map((value, i) => (i === slot ? change(value) : value)));

  const box = (i: number) => {
    const value = entries[i] ?? "";
    const label = i < parts.length
      ? td("place.slotLabel", { part: parts[i], d: divisor, value: value || td("place.empty") })
      : td("place.altogether", { value: value || td("place.empty") });
    return <Slot key={i} value={value} active={slot === i} lit={guide.target === i} disabled={busy}
      label={`${label}${guide.target === i ? td("place.fillNext") : ""}`} onPick={() => setSlot(i)} />;
  };
  const sums = parts.map((part, i) => `${part} ÷ ${divisor} = ${question.partQuotients[i]}`).join(", ");

  return play.frame(<>
    {parts.length > 1 && !area && scaffold && !practising && (
      <p className="text-center text-base text-muted">
        {question.placeSplitWorks ? td("place.eachPlace") : td("place.digitsDoNot", { parts: listAnd(parts.map(String)) })}
      </p>
    )}
    {area ? (
      <div className="flex items-end gap-2" data-testid="parts" dir="ltr">
        <span className="flex h-24 items-center text-2xl font-bold text-ink">{divisor}</span>
        {parts.map((part, i) => (
          <div key={part} className="flex min-w-20 flex-col items-center gap-2" style={{ flexGrow: part }}>
            {box(i)}
            <div className={`flex h-24 w-full items-center justify-center border-2 border-emerald-600 text-2xl font-bold text-ink ${
              i % 2 ? "bg-cyan-500/15" : "bg-emerald-500/15"}`}>{part}</div>
          </div>
        ))}
      </div>
    ) : (
      <div className="flex flex-col gap-2" data-testid="parts">
        {parts.map((part, i) => (
          <div key={part} className="flex items-center justify-center gap-2 text-xl text-ink">
            <span className="min-w-24 text-right font-semibold">{part} ÷ {divisor}</span>
            <span className="text-muted">=</span>
            {box(i)}
          </div>
        ))}
      </div>
    )}
    {parts.length > 1 && (
      <div className="flex items-center justify-center gap-2 text-lg font-semibold text-ink" data-testid="running">
        {td("place.total")}
        {box(parts.length)}
      </div>
    )}
    <NumberPad onDigit={(n) => write((value) => (value.length >= 4 ? value : value + n))}
      onBackspace={() => write((value) => value.slice(0, -1))} disabled={busy}
      canSubmit={entries.length === wanted.length && entries.every(Boolean)}
      onSubmit={() => play.judge(entries.every((value, i) => Number(value) === wanted[i]), entries.join(" + "),
        parts.length > 1 ? td("place.together", { sums, q: question.quotient }) : `${sums}.`)} />
  </>, entries.some(Boolean));
};

/* -------------------------------------------------------------------------- */
/* On paper                                                                    */
/* -------------------------------------------------------------------------- */

export function printedFor(question: PlaceQuestion): { text: string; answer: string } | null {
  if (question.parts.length > 1) {
    return {
      text: `${question.dividend} ÷ ${question.divisor} = (${question.parts.join(" ÷ _ ) + ( ")} ÷ _ ) =`,
      answer: String(question.quotient),
    };
  }
  return { text: `${question.dividend} ÷ ${question.divisor} =`, answer: String(question.quotient) };
}

export function methodFor(question: PlaceQuestion): string[] {
  if (question.mode === "area_split") return [td("place.method.area1"), td("place.method.area2"), td("place.method.area3")];
  /*
   * Branch on the mode, not on the question.
   *
   * A sheet prints one method above all its questions, and this branched on
   * `parts.length` — which varies between draws of the same lesson, so one
   * sheet could describe two different techniques depending on which question
   * happened to be drawn first.
   */
  const splitting = question.mode === "split_exact" || question.mode === "split_exchange";
  return splitting
    ? [
        td("place.method.split1"),
        td("place.method.split2"),
        td("place.method.split3"),
      ]
    : [td("place.method.tens1"), td("place.method.tens2")];
}

/** The rectangle with its parts, or a box for each sum; the tops and answers stay blank. */
export const figureFor = (question: PlaceQuestion): React.ReactNode =>
  question.mode === "area_split"
    ? <AreaBoxes side={question.divisor} parts={question.parts} label={td("figure.rectangle")} />
    : <SumBoxes sums={question.parts.map((part) => `${part} ÷ ${question.divisor}`)} total={question.parts.length > 1} label={td("figure.boxes")} />;
