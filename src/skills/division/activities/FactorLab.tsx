import React, { useState } from "react";
import type { ActivityProps } from "../../types";
import { composeHints, modeAt, openWith } from "../../kit";
import {
  buildFactorQuestion,
  isPrime,
  splitChoices,
  type FactorMode,
  type FactorQuestion,
  type FactorSetup,
} from "../internal/data/divisionFactors";
import { td } from "../internal/i18n";
import { Answers } from "../internal/ui/Answers";
import { DigitBoxes, NumberBoxes } from "../internal/ui/printed";
import { useDivisionRound } from "../internal/useDivisionRound";
import { themeSystem } from "../../../lib/themeSystem";

/**
 * Does it go? — division answering a yes-or-no question.
 *
 * Six techniques and one idea: a division you do not have to finish still tells
 * you something. The tests come with their evidence on screen — the last digit,
 * the digit sum — because a rule taught without its reason is a rule applied to
 * the wrong number a year later.
 *
 * The factor tree at level 45 is built by the child rather than revealed. Every
 * composite leaf offers the ways it can be split; a prime has none and is
 * marked done. When nothing is left to split, the tree is the answer.
 */

interface FactorParams {
  question?: FactorSetup;
  mode?: FactorMode;
  questionsPerRound?: number;
}

export function buildQuestion(params: FactorParams, index: number, seen?: Set<string>): FactorQuestion {
  const setup: FactorSetup = { ...params, ...params.question };
  const mode = modeAt<FactorMode>(setup, index + 1, "last_digit");
  return buildFactorQuestion(setup, mode, index, seen);
}

export const promptFor = (question: FactorQuestion): string => question.prompt;

/**
 * The ladder, opening with the lesson's own words.
 *
 * All fifty-six division lessons author a `kidTip` and, until this, not one
 * was read: these ladders took the question and nothing else. `openWith`
 * puts it back as rung one without costing the worked step — see the kit.
 */
export function factorHints(question: FactorQuestion, kidTip?: string): string[] {
  return openWith(kidTip, factorHintsRungs(question));
}

function factorHintsRungs(question: FactorQuestion): string[] {
  switch (question.mode) {
    case "last_digit":
      return composeHints(
        td("factors.hint.last1"),
        question.tester === 2
          ? td("factors.hint.last2")
          : question.tester === 5
            ? td("factors.hint.last5")
            : td("factors.hint.last10"),
      );
    case "digit_sum":
      return composeHints(
        td("factors.hint.sum1"),
        question.tester === 3
          ? td("factors.hint.sum3")
          : td("factors.hint.sum9"),
      );
    case "combined_test":
      return composeHints(
        question.tester === 4 ? td("factors.hint.four1") : td("factors.hint.six1"),
        question.tester === 4
          ? td("factors.hint.four2")
          : td("factors.hint.six2"),
      );
    case "factor_pairs":
      return composeHints(
        td("factors.hint.pairs1"),
        td("factors.hint.pairs2"),
        td("factors.hint.pairs3", { stop: question.stopAt ?? 0 }),
      );
    case "common_factors":
      return composeHints(
        td("factors.hint.common1"),
        td("factors.hint.common2"),
      );
    default:
      return composeHints(
        td("factors.hint.prime1"),
        td("factors.hint.prime2"),
        td("factors.hint.prime3"),
      );
  }
}

export const FactorLab: React.FC<ActivityProps<FactorParams>> = (props) => {
  const scaffold = props.koda.config.isEnabled("inverse_scaffold", true);
  const [picked, setPicked] = useState<number[]>([]);
  /** The numbers the tree has been split into, and the one being split. */
  const [leaves, setLeaves] = useState<number[]>([]);
  const [splitting, setSplitting] = useState<number | null>(null);
  const play = useDivisionRound<FactorSetup, FactorQuestion>(props, {
    build: buildQuestion,
    hints: factorHints,
    title: td("factors.title"),
    icon: { iconName: "Sigma", iconTone: "emerald" },
    reset: (question) => {
      setPicked([]);
      setLeaves([question.value]);
      setSplitting(null);
    },
    // Right picks stay, so what is left to do is easy to see.
    clear: (question) => {
      setPicked((current) => current.filter((n) => question.wanted.includes(n)));
      setSplitting(null);
    },
  });
  const { question, busy, practising } = play;
  const { wanted, value } = question;
  const chip = (on: boolean) => themeSystem.button(on ? "primary" : "secondary", "choice", "min-w-14 px-3");
  const check = (label: string, onClick: () => void, ready: boolean) => (
    <button type="button" onClick={onClick} disabled={!ready || busy}
      className={themeSystem.button("primary", "lg", "mx-auto min-h-12")}>{label}</button>
  );

  if (question.divides !== undefined) return play.frame(
    <Answers values={["yes", "no"] as const} disabled={busy}
      label={(said) => td(said === "yes" ? "factors.yesButton" : "factors.noButton")}
      onPick={(said) => play.judge((said === "yes") === question.divides, said,
        td(question.divides ? "factors.soItDoes" : "factors.soItDoesNot", { evidence: question.evidence ?? "" }))} />,
  );

  if (question.mode === "prime_factors") return play.frame(<>
    <div className="flex flex-wrap items-center justify-center gap-2" data-testid="tree">
      {leaves.map((leaf, i) => (
        <React.Fragment key={`${leaf}-${i}`}>
          {i > 0 && <span className="text-xl text-muted">×</span>}
          {/* Every part looks the same: which ones are finished is for the child to see. */}
          <button type="button" disabled={busy} aria-label={td("factors.splitLabel", { value: leaf })}
            onClick={() => {
              if (isPrime(leaf)) return play.refuse();
              play.move();
              setSplitting(leaf);
            }} className={chip(splitting === leaf)}>{leaf}</button>
        </React.Fragment>
      ))}
    </div>
    {splitting !== null && (
      <Answers values={splitChoices(splitting).map(([a, b]) => `${a} × ${b}`)} disabled={busy}
        onPick={(text) => {
          const [a, b] = text.split(" × ").map(Number);
          if (a * b !== splitting) return play.judge(false, text, "");
          play.move();
          const at = leaves.indexOf(splitting);
          setLeaves([...leaves.slice(0, at), a, b, ...leaves.slice(at + 1)]);
          setSplitting(null);
        }} />
    )}
    {check(td("factors.allPrimes"), () => {
      play.judge(leaves.every(isPrime), [...leaves].sort((a, b) => a - b).join(" × "), td("factors.allPrimesDone"));
    }, leaves.length > 1)}
  </>, leaves.length > 1 || splitting !== null);

  return play.frame(<>
    {question.stopAt && scaffold && !practising && (
      <p className="text-center text-base text-muted">{td("factors.nothingNewPast", { stop: question.stopAt })}</p>
    )}
    <div className="flex flex-wrap justify-center gap-2" aria-label={String(value)}>
      {question.candidates.map((n) => (
        <button key={n} type="button" disabled={busy} aria-pressed={picked.includes(n)} className={chip(picked.includes(n))}
          onClick={() => {
            play.move();
            setPicked((current) => (current.includes(n) ? current.filter((one) => one !== n) : [...current, n]));
          }}>{n}</button>
      ))}
    </div>
    {check(td("chunk.allOfThem"), () => play.judge(
      wanted.length === picked.length && wanted.every((n) => picked.includes(n)),
      [...picked].sort((a, b) => a - b).join(", "), td("factors.allOfThem", { values: wanted.join(", ") }),
    ), picked.length > 0)}
  </>, picked.length > 0);
};

/* -------------------------------------------------------------------------- */
/* On paper                                                                    */
/* -------------------------------------------------------------------------- */

export function printedFor(question: FactorQuestion): { text: string; answer: string } | null {
  switch (question.mode) {
    case "factor_pairs":
      return { text: td("factors.printed.pairs", { value: question.value }), answer: question.wanted.join(", ") };
    case "common_factors":
      return {
        text: td("factors.printed.common", { value: question.value, other: question.other ?? 0 }),
        answer: question.wanted.join(", "),
      };
    case "prime_factors":
      return { text: td("factors.printed.prime", { value: question.value }), answer: question.expected };
    default:
      return {
        text: td("factors.printed.divides", { tester: question.tester ?? 0, value: question.value }),
        answer: question.expected,
      };
  }
}

export function methodFor(question: FactorQuestion): string[] {
  switch (question.mode) {
    case "last_digit":
      return [td("factors.method.last1"), td("factors.method.last2")];
    case "digit_sum":
      return [td("factors.method.sum1"), td("factors.method.sum2")];
    case "combined_test":
      return [td("factors.method.combined1"), td("factors.method.combined2")];
    case "factor_pairs":
      return [
        td("factors.method.pairs1"),
        td("factors.method.pairs2"),
        td("factors.method.pairs3"),
      ];
    case "common_factors":
      return [td("factors.method.common1"), td("factors.method.common2")];
    default:
      return [td("factors.method.prime1"), td("factors.method.prime2")];
  }
}

/** The digits set apart for a test, or the numbers to ring. */
export const figureFor = (question: FactorQuestion): React.ReactNode =>
  question.candidates.length > 0
    ? <NumberBoxes values={question.candidates} label={td("figure.boxes")} />
    : <DigitBoxes value={question.value} label={td("figure.boxes")} />;
