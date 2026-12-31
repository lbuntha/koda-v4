import { describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { createFakeKoda } from "../testing/fakeKoda";
import { useSkillRound, type UseSkillRoundOptions } from "./useSkillRound";

/** Play a round of five to its end; `slips` are the questions first answered wrong, `helped` those with a hint. */
function played(options: Partial<UseSkillRoundOptions> = {}, slips: number[] = [], helped: number[] = []) {
  const asked: number[] = [];
  const onComplete = vi.fn();
  const { sdk } = createFakeKoda();
  const { result } = renderHook(() => useSkillRound({
    koda: sdk, totalQuestions: 5, levelNumber: 1, finishEarly: true, onComplete,
    nextQuestion: (n) => { asked.push(n); return { id: `q${n}`, taskKind: "test" }; }, ...options,
  }));
  const answer = (correct: boolean) => { act(() => result.current.submit({ correct, title: "" })); act(() => result.current.advance()); };
  for (let turn = 0; turn < 9 && !result.current.score; turn += 1) {
    const n = Number(result.current.question.id.slice(1));
    if (helped.includes(n)) act(() => result.current.useSupport("hint", 1));
    if (slips.includes(n)) answer(false);
    answer(true);
  }
  return { asked: [...new Set(asked)], total: result.current.total, score: result.current.score, onComplete };
}

describe("finishing early", () => {
  it("leaves out the fourth question after three clean ones, and scores four", () => {
    const { asked, total, score, onComplete } = played();
    expect(asked).toEqual([1, 2, 3, 5]);
    expect(total).toBe(4);
    expect(score).toMatchObject({ total: 4, correctFirstTry: 4, perfect: true });
    expect(onComplete).toHaveBeenCalledWith(expect.objectContaining({ accuracy: 1 }));
  });
  it("still counts a slip on the last question out of four", () => {
    expect(played({}, [5]).score).toMatchObject({ total: 4, correctFirstTry: 3 });
  });
  it.each([
    ["a wrong answer", {}, [2], []],
    ["a hint", {}, [], [3]],
    ["a lesson that did not ask for it", { finishEarly: false }, [], []],
    ["practice", { resumable: true }, [], []],
  ])("asks all five after %s", (_, options, slips, helped) => {
    const { asked, total } = played(options, slips as number[], helped as number[]);
    expect(asked).toEqual([1, 2, 3, 4, 5]);
    expect(total).toBe(5);
  });
});
