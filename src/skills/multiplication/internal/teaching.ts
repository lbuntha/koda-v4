import type { KodaSDK } from "../../types";
import { pacedDraw, usePracticeForAge, useTeaching, type TeachingOptions } from "../../kit/learn";
import type { Pace, PracticeSetup, RoundQuestion } from "../../kit";
import type { Adjust } from "./data/helperFacts";
import { ruleById, type PatternRuleId } from "./data/tablePatterns";
import { exampleKey, liveExpression, multiplicationExample, teachingLessons, type Asked } from "./examples";
import { numberWord } from "./data/multiplicationNumbers";
import { tm } from "./i18n";
import { walkFor } from "./walk";

/** Everything any activity's question may carry; each has only its own. */
type Drawn = RoundQuestion & { mode: string } & Partial<{
  groups: number; size: number; bins: number[];
  rows: number | unknown[]; cols: number; shown: number;
  step: number; hops: number; landing: number; value: number;
  a: number; b: number; c: number; product: number;
  helpers: Asked["helpers"]; adjust: Adjust; rule: PatternRuleId;
  values: number[]; steps: unknown[]; claim: number; total: number; itemCount: number;
}>;

/** A question from any of the twelve activities, as the numbers it states. */
export function askedBy(question: RoundQuestion & { mode: string }): Asked {
  const q = question as Drawn;
  const { mode } = q;
  if (mode === "equal_or_not") return { mode, values: q.bins! };
  if (mode === "missing_dimension") return { mode, values: [q.total!, q.shown!] };
  if (mode === "missing_hop") return { mode, values: [q.landing!, q.step!] };
  if (mode === "count_multiples") return { mode, values: [q.value!, q.step!] };
  if (mode === "associative") return { mode, values: [q.a!, q.b!, q.c!] };
  if (mode === "factor_pairs" || mode === "prime_composite") return { mode, values: [q.value!] };
  if (mode === "pattern_hunt") return { mode, values: [q.a!], fits: ruleById(q.rule!).holds };
  if (mode === "multi_step") return { mode, values: q.values!, subtracts: (q.steps as { operation: string }[])[1].operation !== "add" };
  if (q.values) return { mode, values: q.values };
  if (q.groups !== undefined) return { mode, values: [q.groups, q.size!] };
  if (q.cols !== undefined) return { mode, values: [q.rows as number, q.cols] };
  if (q.hops !== undefined) return { mode, values: [q.hops, q.step!] };
  return { mode, values: [q.a!, q.b!], helpers: q.helpers, adjust: q.adjust, claim: q.claim };
}

type Options = Pick<TeachingOptions, "practising" | "useSupport" | "kidTip" | "onReturn"> & {
  koda: KodaSDK;
  question: RoundQuestion & { mode: string };
};

export function useMultiplicationTeaching({ question, ...rest }: Options) {
  const asked = askedBy(question);
  return useTeaching({
    ...rest,
    words: tm,
    questionId: question.id,
    numberWord,
    example: multiplicationExample(exampleKey(asked), undefined, asked),
    walk: walkFor(asked),
    expression: liveExpression(asked),
  });
}

/** What makes one draw more work than another: the size of what it counts. */
export const difficulty = (question: RoundQuestion): number => {
  const { product, total, landing, value, itemCount } = question as Drawn;
  return product ?? total ?? landing ?? value ?? itemCount ?? 0;
};

export const pacedQuestion = <Q extends RoundQuestion>(
  setup: object, pace: Pace | undefined, seen: Set<string>, draw: (seen: Set<string>) => Q,
): Q => pacedDraw(setup, pace, seen, draw, difficulty);

export const taughtFrom: ReadonlyMap<string, number> = new Map(
  [...teachingLessons].reverse().map((lesson) => [lesson.params.question.mode ?? "compare_paths", lesson.ageBand[0]]),
);

export const usePracticeSetup = <T extends PracticeSetup>(setup: T): T => usePracticeForAge(setup, taughtFrom);
