import type { KodaSDK } from "../../types";
import { pacedDraw, usePracticeForAge, useTeaching, type TeachingOptions } from "../../kit/learn";
import type { Pace, PracticeSetup, RoundQuestion } from "../../kit";
import { numberWord } from "../../kit/number/words";
import { divisionExample, exampleKey, lessonKey, liveExpression, teachingLessons, type Asked } from "./examples";
import { td } from "./i18n";
import { walkFor } from "./walk";

export type DivisionQuestion = RoundQuestion & { mode: string };

/** Everything any activity's question may carry; each has only its own. */
type Drawn = DivisionQuestion & Partial<{
  dividend: number; divisor: number; unknown: "size" | "count";
  value: number; other: number; tester: number;
  stated: number[]; claim: number; wrong: Asked["wrong"]; itemCount: number;
}>;

/** A question from any of the twelve activities, as the numbers it states. */
export function askedBy(question: DivisionQuestion): Asked {
  const q = question as Drawn;
  const { mode } = q;
  if (q.stated) return { mode, values: q.stated };
  if (q.value !== undefined) return { mode, values: [q.value, q.tester ?? q.other].filter((n) => n !== undefined) };
  return { mode, values: [q.dividend!, q.divisor!], counts: q.unknown === "count", claim: q.claim, wrong: q.wrong };
}

type Options = Pick<TeachingOptions, "practising" | "useSupport" | "kidTip" | "onReturn"> & {
  koda: KodaSDK;
  question: DivisionQuestion;
};

export function useDivisionTeaching({ question, ...rest }: Options) {
  const asked = askedBy(question);
  return useTeaching({
    ...rest,
    words: td,
    questionId: question.id,
    numberWord,
    example: divisionExample(exampleKey(asked), undefined, asked),
    walk: walkFor(asked),
    expression: liveExpression(asked),
  });
}

/** What makes one draw more work than another: the size of what is divided. */
const difficulty = (question: RoundQuestion): number => {
  const { dividend, value, stated, itemCount } = question as Drawn;
  return dividend ?? value ?? stated?.[0] ?? itemCount ?? 0;
};

export const pacedQuestion = <Q extends RoundQuestion>(
  setup: object, pace: Pace | undefined, seen: Set<string>, draw: (seen: Set<string>) => Q,
): Q => pacedDraw(setup, pace, seen, draw, difficulty);

export const taughtFrom: ReadonlyMap<string, number> = new Map(
  [...teachingLessons].reverse().map((lesson) => [lessonKey(lesson), lesson.ageBand[0]]),
);

export const usePracticeSetup = <T extends PracticeSetup>(setup: T): T => usePracticeForAge(setup, taughtFrom);
