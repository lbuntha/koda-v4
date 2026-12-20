import { expect, it } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { createFakeKoda } from "../testing/fakeKoda";
import { useSkillRound } from "./useSkillRound";

/** The pace each next question was asked for, after three clean answers. */
function pacesAsked(features?: Record<string, boolean>) {
  const asked: (number | undefined)[] = [];
  const fake = createFakeKoda({ features });
  const { result } = renderHook(() =>
    useSkillRound({
      koda: fake.sdk,
      totalQuestions: 5,
      levelNumber: 1,
      nextQuestion: (n: number, pace?: number) => {
        if (n > 1) asked.push(pace);
        return { id: `q${n}`, taskKind: "test" };
      },
    }),
  );
  for (let i = 0; i < 3; i += 1) {
    act(() => result.current.submit({ correct: true, title: "Yes" }));
    act(() => result.current.advance());
  }
  return asked;
}

it("asks for harder questions after two clean answers", () => {
  expect(pacesAsked().at(-1)).toBe(1);
});

it("keeps the lesson's whole range when \"Adjust to the child\" is off", () => {
  expect(pacesAsked({ adaptive_questions: false }).every((p) => p === 0)).toBe(true);
});
