import React from "react";
import type { ActivityProps } from "../../types";
import { composeHints, modeAt, openWith } from "../../kit";
import {
  buildEstimateQuestion,
  friendliestTotal,
  type EstimateMode,
  type EstimateQuestion,
  type EstimateSetup,
} from "../internal/data/divisionEstimate";
import { td } from "../internal/i18n";
import { Answers } from "../internal/ui/Answers";
import { RangeLine, SumBoxes } from "../internal/ui/printed";
import { useDivisionRound } from "../internal/useDivisionRound";

/**
 * Estimating, judging, and checking.
 *
 * The whole engine turns on one thing: division rounds to numbers that *divide*,
 * not to the nearest ten. `347 ÷ 6` is about `360 ÷ 6`, and 350 — the nearer
 * number — is the wrong choice. So the divisor is never touched and the total
 * moves to whichever neighbouring multiple is friendlier, which is a judgement
 * rather than a rule and is offered as a choice between two.
 */

interface EstimateParams {
  question?: EstimateSetup;
  mode?: EstimateMode;
  questionsPerRound?: number;
}

export function buildQuestion(params: EstimateParams, index: number, seen?: Set<string>): EstimateQuestion {
  const setup: EstimateSetup = { ...params, ...params.question };
  const mode = modeAt<EstimateMode>(setup, index + 1, "compatible");
  return buildEstimateQuestion(setup, mode, index, seen);
}

export const promptFor = (question: EstimateQuestion): string => question.prompt;

/**
 * The ladder, opening with the lesson's own words.
 *
 * All fifty-six division lessons author a `kidTip` and, until this, not one
 * was read: these ladders took the question and nothing else. `openWith`
 * puts it back as rung one without costing the worked step — see the kit.
 */
export function estimateHints(question: EstimateQuestion, kidTip?: string): string[] {
  return openWith(kidTip, estimateHintsRungs(question));
}

function estimateHintsRungs(question: EstimateQuestion): string[] {
  switch (question.mode) {
    case "compatible":
      return composeHints(
        td("estimate.hint.compatible1", { d: question.divisor }),
        td("estimate.hint.compatible2", { n: question.dividend, d: question.divisor }),
        td("estimate.hint.compatible3"),
      );
    case "reasonable":
      return composeHints(
        td("estimate.hint.reasonable1"),
        td("estimate.hint.reasonable2", { n: question.dividend, d: question.divisor }),
        td("estimate.hint.reasonable3"),
      );
    default:
      return composeHints(
        td("estimate.hint.check1"),
        td("estimate.hint.check2"),
        td("estimate.hint.check3"),
      );
  }
}

const FAULTS = {
  right: "estimate.fault.right",
  "ten-times-too-big": "estimate.fault.tooBig",
  "ten-times-too-small": "estimate.fault.tooSmall",
  "lost-a-zero": "estimate.fault.droppedZero",
} as const;

export const EstimateDial: React.FC<ActivityProps<EstimateParams>> = (props) => {
  const play = useDivisionRound<EstimateSetup, EstimateQuestion>(props, {
    build: buildQuestion,
    hints: estimateHints,
    title: td("estimate.title"),
    icon: { iconName: "Gauge", iconTone: "cyan" },
    reset: () => undefined,
  });
  const { question, busy } = play;
  const { dividend, divisor } = question;
  const best = friendliestTotal(dividend, divisor);

  return play.frame(<>
    {question.totals && <>
      <p className="text-center text-lg text-muted">{td("estimate.whichTotal", { d: divisor })}</p>
      <Answers values={question.totals} disabled={busy}
        onPick={(total) => play.judge(total === best, total === best ? question.expected : `${total} ÷ ${divisor}`,
          td("estimate.aboutRight", { total, d: divisor, q: total / divisor }))} />
    </>}
    {question.fault && (
      <Answers values={["yes", "no"] as const} disabled={busy}
        label={(said) => td(said === "yes" ? "estimate.couldBe" : "estimate.noChance")}
        onPick={(said) => play.judge((said === "yes") === (question.fault === "right"), said, td(FAULTS[question.fault!]))} />
    )}
    {question.rebuilds && (
      <Answers values={question.rebuilds} disabled={busy}
        onPick={(text) => play.judge(text === question.expected, text, td("estimate.rebuilds"))} />
    )}
  </>);
};

/* -------------------------------------------------------------------------- */
/* On paper                                                                    */
/* -------------------------------------------------------------------------- */

export function printedFor(question: EstimateQuestion): { text: string; answer: string } | null {
  switch (question.mode) {
    case "compatible":
      return {
        text: td("estimate.prompt.compatible", { n: question.dividend, d: question.divisor }),
        answer: question.expected,
      };
    case "reasonable":
      return {
        text: td("estimate.printedClaim", { n: question.dividend, d: question.divisor, claim: question.claim ?? "" }),
        answer: question.expected,
      };
    default:
      return {
        text: td(question.remainder ? "estimate.printedCheckRemainder" : "estimate.printedCheck", {
          n: question.dividend,
          d: question.divisor,
          q: question.quotient,
          r: question.remainder,
        }),
        answer: question.expected,
      };
  }
}

export function methodFor(): string[] {
  return [
    td("estimate.method1"),
    td("estimate.method2"),
    td("estimate.method3"),
  ];
}

/** Where ten and a hundred groups land, or an easier sum to write. */
export const figureFor = (question: EstimateQuestion): React.ReactNode =>
  question.mode === "reasonable"
    ? <RangeLine low={question.divisor * 10} high={question.divisor * 100} label={td("figure.line")} />
    : <SumBoxes sums={[question.mode === "compatible" ? `? ÷ ${question.divisor}` : `? × ${question.divisor}`]} label={td("figure.boxes")} />;
