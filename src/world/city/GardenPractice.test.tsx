import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CoinLedger } from "../../lib/coinLedger";
import { XpLedger } from "../../lib/xpLedger";
import { gardenQuestions, seededRandom } from "../../skills/kit/world3d/objects/gardenPractice";
import { GardenPractice } from "./GardenPractice";

afterEach(() => vi.useRealTimers());

it("lets a child try again after a wrong answer, then finishes three questions with nothing paid", () => {
  vi.useFakeTimers();
  const learner = "garden-child";
  const coins = CoinLedger.balance(learner), xp = XpLedger.total(learner);
  const onClose = vi.fn();
  const questions = gardenQuestions(seededRandom(7));
  render(<GardenPractice onClose={onClose} random={seededRandom(7)} />);
  expect(screen.getByRole("heading", { name: "How many flowers?" })).toBeTruthy();
  expect(screen.getByText("1 of 3")).toBeTruthy();
  const [first] = questions;
  const miss = first.choices.find((n) => n !== first.answer)!;
  fireEvent.click(screen.getByRole("button", { name: String(miss) }));
  expect(screen.getByRole("status").textContent).toBe("Not quite. Count again.");
  expect((screen.getByRole("button", { name: String(miss) }) as HTMLButtonElement).disabled).toBe(true);
  for (const q of questions) {
    fireEvent.click(screen.getByRole("button", { name: String(q.answer) }));
    expect(screen.getByRole("status").textContent).toBe("Yes!");
    act(() => { vi.advanceTimersByTime(1000); });
  }
  expect(screen.getByText("Well done! Come back to practise any time.")).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: "Done" }).at(-1)!);
  expect(onClose).toHaveBeenCalled();
  expect(CoinLedger.balance(learner)).toBe(coins);
  expect(XpLedger.total(learner)).toBe(xp);
});
