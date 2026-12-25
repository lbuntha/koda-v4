/**
 * Estimating a quotient, judging one, and checking one.
 *
 * Division does not round the way the other operations do. Addition rounds both
 * numbers to the nearest ten and adds; division has to round to numbers that
 * *divide* — `347 ÷ 6` estimates well as `360 ÷ 6 = 60` and badly as
 * `350 ÷ 6 = 58.3`, and 350 is the nearer number. So the divisor is left alone
 * and the dividend is moved to the closest multiple of it. That is a different
 * skill from `rounding-estimator`, which is why it gets its own concept key.
 */

import { td } from "../i18n";
import { digitsOf, pick, shuffle, withoutRepeat, type Quotient } from "./divisionNumbers";

export type EstimateMode =
  /** Move the total to a number the divisor goes into. */
  | "compatible"
  /** Is this claimed answer sensible? */
  | "reasonable"
  /** Multiply back and see if you get the total. */
  | "check_back";

export interface EstimateSetup {
  mode?: EstimateMode;
  modes?: string[];
  practice?: boolean;
  questionsPerRound?: number;
  divisorRange?: [number, number];
  totalMax?: number;
}

interface ModeDefaults {
  divisorRange: [number, number];
  totalMin: number;
  totalMax: number;
}

const DEFAULTS: Record<EstimateMode, ModeDefaults> = {
  compatible: { divisorRange: [3, 9], totalMin: 120, totalMax: 4000 },
  reasonable: { divisorRange: [3, 12], totalMin: 120, totalMax: 4000 },
  check_back: { divisorRange: [3, 12], totalMin: 60, totalMax: 900 },
};

/** The easy total near this one: a whole number of tens in every group. */
export const friendliestTotal = (dividend: number, divisor: number): number =>
  Math.max(1, Math.round(dividend / divisor / 10)) * 10 * divisor;

/**
 * The easy total, and two round ones that look easier and do not divide.
 *
 * Only one of them divides exactly, so the choice is made by dividing: "the
 * nearest" and "the roundest" are the two habits this has to break.
 */
export function totalsToChoose(dividend: number, divisor: number): number[] {
  const best = friendliestTotal(dividend, divisor);
  const tens = Math.round(dividend / 10) * 10;
  const near = [tens, tens + 10, tens - 10, tens + 20, tens - 20, tens + 30, tens - 30,
    // Every ten divides by 5 and by 10, so those need totals that are not tens.
    tens + 5, tens - 5, dividend + 1, dividend - 1, dividend + 2, dividend - 2]
    .filter((n) => n > 0 && n !== best && n % divisor !== 0);
  return [best, ...[...new Set(near)].slice(0, 2)];
}

/** How wrong a claim is, in the ways a child actually goes wrong. */
export type ClaimFault = "right" | "ten-times-too-big" | "ten-times-too-small" | "lost-a-zero";

export interface EstimateQuestion {
  id: string;
  taskKind: string;
  prompt: string;
  expected: string;
  itemCount: number;
  mode: EstimateMode;
  dividend: number;
  divisor: number;
  quotient: number;
  remainder: number;
  /** The totals offered, for `compatible`. */
  totals?: number[];
  /** The claim being judged, for `reasonable`. */
  claim?: number;
  fault?: ClaimFault;
  /** The rebuild offered, for `check_back`. */
  rebuilds?: string[];
}

/**
 * A claim that is wrong by a place, never by one.
 *
 * `736 ÷ 8 = 92` against `= 91` is a question about arithmetic. Against `= 920`
 * it is a question about size, which is what an estimate is for, and it is the
 * mistake that actually happens — a dropped zero in a written division, or a
 * digit written one column out.
 */
export function faultyClaim(value: Quotient): { claim: number; fault: ClaimFault } {
  const faults: ClaimFault[] = ["ten-times-too-big", "ten-times-too-small", "lost-a-zero"];
  const fault = pick(faults.filter((f) => f !== "lost-a-zero" || digitsOf(value.quotient).includes(0)));
  switch (fault) {
    case "ten-times-too-big":
      return { claim: value.quotient * 10, fault };
    case "ten-times-too-small":
      return { claim: Math.max(1, Math.floor(value.quotient / 10)), fault };
    default:
      return { claim: Number(String(value.quotient).replace("0", "")), fault };
  }
}

export const buildEstimateQuestion = (
  setup: EstimateSetup,
  mode: EstimateMode,
  index: number,
  seen?: Set<string>,
): EstimateQuestion => {
  const draw = () => drawEstimate(setup, mode, index);
  return seen ? withoutRepeat(draw, (question) => `${question.dividend}/${question.divisor}`, seen) : draw();
};

function drawEstimate(setup: EstimateSetup, mode: EstimateMode, index: number): EstimateQuestion {
  const fallback = DEFAULTS[mode];
  const [lo, hi] = setup.divisorRange ?? fallback.divisorRange;
  const divisor = lo + Math.floor(Math.random() * (hi - lo + 1));
  const totalMax = setup.totalMax ?? fallback.totalMax;

  if (mode === "compatible") {
    // Built from the easy total outwards, so there always is one close by.
    const most = Math.floor(totalMax / divisor / 10);
    const easy = divisor * 10 * (3 + Math.floor(Math.random() * Math.max(1, most - 2)));
    const off = 1 + Math.floor(Math.random() * (divisor * 3));
    const moved = easy + (Math.random() < 0.5 ? off : -off);
    const dividend = moved % divisor === 0 ? moved + 1 : moved;
    return {
      id: `division-compatible-${index}-${dividend}-${divisor}`,
      taskKind: "division_compatible",
      prompt: td("estimate.prompt.compatible", { n: dividend, d: divisor }),
      expected: String(friendliestTotal(dividend, divisor) / divisor),
      itemCount: 3,
      mode,
      dividend,
      divisor,
      quotient: Math.floor(dividend / divisor),
      remainder: dividend % divisor,
      totals: shuffle(totalsToChoose(dividend, divisor)),
    };
  }

  if (mode === "reasonable") {
    const quotient = 12 + Math.floor(Math.random() * 90);
    const dividend = quotient * divisor;
    const honest = Math.random() < 0.4;
    const value: Quotient = { dividend, divisor, quotient, remainder: 0, meaning: "group" };
    const { claim, fault } = honest ? { claim: quotient, fault: "right" as ClaimFault } : faultyClaim(value);
    return {
      id: `division-reasonable-${index}-${dividend}-${divisor}`,
      taskKind: "division_reasonable",
      prompt: td("estimate.prompt.reasonable", { n: dividend, d: divisor, claim }),
      expected: fault === "right" ? "yes" : "no",
      itemCount: 1,
      mode,
      dividend,
      divisor,
      quotient,
      remainder: 0,
      claim,
      fault,
    };
  }

  // check_back
  const quotient = 5 + Math.floor(Math.random() * 40);
  const remainder = Math.random() < 0.5 ? 0 : 1 + Math.floor(Math.random() * (divisor - 1));
  const dividend = quotient * divisor + remainder;
  const truth = remainder === 0
    ? `${quotient} × ${divisor} = ${dividend}`
    : `${quotient} × ${divisor} + ${remainder} = ${dividend}`;
  const wrong = [
    `${quotient} × ${divisor} = ${quotient * divisor + divisor}`,
    remainder === 0
      ? `${quotient} + ${divisor} = ${quotient + divisor}`
      : `${quotient} × ${divisor} = ${dividend}`,
    `${dividend} × ${divisor} = ${dividend * divisor}`,
  ];
  return {
    id: `division-check_back-${index}-${dividend}-${divisor}`,
    taskKind: "division_check_back",
    prompt:
      remainder === 0
        ? td("estimate.prompt.checkBack", { n: dividend, d: divisor, q: quotient })
        : td("estimate.prompt.checkBackRemainder", { n: dividend, d: divisor, q: quotient, r: remainder }),
    expected: truth,
    itemCount: 1,
    mode,
    dividend,
    divisor,
    quotient,
    remainder,
    rebuilds: shuffle([truth, ...wrong]),
  };
}
