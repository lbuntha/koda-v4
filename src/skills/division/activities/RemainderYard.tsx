import React, { useMemo, useState } from "react";
import type { ActivityProps } from "../../types";
import { answerChoices, composeHints, modeAt, openWith } from "../../kit";
import {
  answerFor,
  buildRemainderQuestion,
  pairBlockedBecause,
  type RemainderMode,
  type RemainderQuestion,
  type RemainderSetup,
} from "../internal/data/divisionRemainder";
import { td } from "../internal/i18n";
import { Answers, Slot, Story } from "../internal/ui/Answers";
import { NumberPad } from "../internal/ui/NumberPad";
import { Dots } from "../internal/ui/printed";
import { useDivisionRound } from "../internal/useDivisionRound";

/**
 * The remainder: written down, bounded, and read for what it means.
 *
 * Level 8 let a child *see* a leftover. This is where it gets a notation, a
 * rule, and — the part that decides whether any of it was worth doing — four
 * different right answers depending on what was asked.
 *
 * A remainder that is too big is an unfinished answer rather than a wrong one, so
 * it makes a small sound and is not marked.
 */

interface RemainderParams {
  question?: RemainderSetup;
  mode?: RemainderMode;
  questionsPerRound?: number;
}

export function buildQuestion(
  params: RemainderParams,
  index: number,
  seen?: Set<string>,
): RemainderQuestion {
  const setup: RemainderSetup = { ...params, ...params.question };
  const mode = modeAt<RemainderMode>(setup, index + 1, "record");
  return buildRemainderQuestion(setup, mode, index, seen);
}

export const promptFor = (question: RemainderQuestion): string => question.prompt;

/**
 * The ladder, opening with the lesson's own words.
 *
 * All fifty-six division lessons author a `kidTip` and, until this, not one
 * was read: these ladders took the question and nothing else. `openWith`
 * puts it back as rung one without costing the worked step — see the kit.
 */
export function remainderHints(question: RemainderQuestion, kidTip?: string): string[] {
  return openWith(kidTip, remainderHintsRungs(question));
}

function remainderHintsRungs(question: RemainderQuestion): string[] {
  switch (question.mode) {
    case "record":
      return composeHints(
        td("remainder.hint.record1", { n: question.dividend, d: question.divisor }),
        td("remainder.hint.record2"),
        td("remainder.hint.record3", { d: question.divisor }),
      );
    case "too_big":
      return composeHints(
        td("remainder.hint.tooBig1"),
        td("remainder.hint.tooBig2", { d: question.divisor }),
        td("remainder.hint.tooBig3"),
      );
    case "choose_form":
      return composeHints(
        td("remainder.hint.form1"),
        td("remainder.hint.form2"),
      );
    default:
      return composeHints(
        td("remainder.hint.story1"),
        td("remainder.readAgain"),
      );
  }
}

export const RemainderYard: React.FC<ActivityProps<RemainderParams>> = (props) => {
  const notation = props.koda.config.get("remainderNotation", "r");
  const [quotient, setQuotient] = useState("");
  const [remainder, setRemainder] = useState("");
  const [slot, setSlot] = useState<"quotient" | "remainder">("quotient");
  const empty = () => {
    setQuotient("");
    setRemainder("");
    setSlot("quotient");
  };
  const play = useDivisionRound<RemainderSetup, RemainderQuestion>(props, {
    build: buildQuestion,
    hints: remainderHints,
    title: td("remainder.title"),
    icon: { iconName: "Inbox", iconTone: "pink" },
    spoken: (question) => (question.story ? `${question.story} ${question.prompt}` : question.prompt),
    reset: empty,
    clear: empty,
    light: (question) => (!question.wantsPair ? -1 : quotient === "" ? 0 : remainder === "" ? 1 : -1),
  });
  const { question, busy, guide } = play;
  const write = (change: (value: string) => string) => (slot === "quotient" ? setQuotient : setRemainder)(change);

  const submitPair = (): void => {
    // Not wrong but unfinished: another whole group still fits in what is left.
    if (pairBlockedBecause(question, quotient, remainder)) {
      play.refuse();
      guide.stumbled();
      return;
    }
    play.judge(Number(quotient) === question.quotient && Number(remainder) === question.remainder,
      `${quotient} ${notation} ${remainder}`,
      td("remainder.pairRight", { q: question.quotient, d: question.divisor, r: question.remainder }));
  };
  const choices = useMemo(
    () => answerChoices(answerFor(question, question.reading), question.id, { min: 0 }),
    [question],
  );
  const label = (key: string, value: string, lit: boolean) =>
    `${td(key, { value: value || td("place.empty") })}${lit ? td("place.fillNext") : ""}`;

  return play.frame(<>
    {question.story && <Story>{question.story}</Story>}
    {question.wrong && (
      <p className="rounded-2xl bg-surface px-4 py-3 text-center text-lg text-ink">
        {td("remainder.somebodyWrote")}{" "}
        <span className="font-bold">
          {question.dividend} ÷ {question.divisor} = {question.wrong.quotient} {notation} {question.wrong.remainder}
        </span>
      </p>
    )}
    {question.wantsPair ? <>
      <div className="flex items-center justify-center gap-3">
        <Slot value={quotient} active={slot === "quotient"} lit={guide.target === 0} disabled={busy}
          label={label("remainder.wholeLabel", quotient, guide.target === 0)} onPick={() => setSlot("quotient")} />
        <span className="text-lg text-muted">{notation}</span>
        <Slot value={remainder} active={slot === "remainder"} lit={guide.target === 1} disabled={busy}
          label={label("remainder.leftLabel", remainder, guide.target === 1)} onPick={() => setSlot("remainder")} />
      </div>
      <NumberPad onDigit={(n) => write((value) => (value.length >= (slot === "quotient" ? 3 : 2) ? value : value + n))}
        onBackspace={() => write((value) => value.slice(0, -1))} onSubmit={submitPair} disabled={busy}
        canSubmit={quotient !== "" && remainder !== ""} />
    </> : question.options
      ? <Answers values={question.options} disabled={busy}
        onPick={(text) => play.judge(text === question.expected, text, td("remainder.optionRight"))} />
      : <Answers values={choices} disabled={busy}
        onPick={(value) => play.judge(value === answerFor(question, question.reading), String(value), td("remainder.asked"))} />}
  </>, quotient !== "" || remainder !== "");
};

/* -------------------------------------------------------------------------- */
/* On paper                                                                    */
/* -------------------------------------------------------------------------- */

export function printedFor(question: RemainderQuestion): { text: string; answer: string } | null {
  if (question.story) {
    return {
      text: `${question.story} ${question.prompt}`,
      answer: question.expected,
    };
  }
  if (question.wrong) {
    return {
      text: td("remainder.printedWrong", {
        n: question.dividend,
        d: question.divisor,
        q: question.wrong.quotient,
        r: question.wrong.remainder,
      }),
      answer: question.expected,
    };
  }
  return { text: `${question.dividend} ÷ ${question.divisor} =`, answer: question.expected };
}

export function methodFor(): string[] {
  return [
    td("remainder.method1"),
    td("remainder.method2"),
    td("remainder.method3"),
  ];
}

/** What there is to share out, for ringing into groups. */
export const figureFor = (question: RemainderQuestion): React.ReactNode =>
  <Dots count={question.dividend} label={td("figure.dots", { n: question.dividend })} />;
