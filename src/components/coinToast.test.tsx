import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { CoinAward } from "../lib/coinEarner";

const told = vi.hoisted(() => ({ fn: null as ((a: unknown) => void) | null }));
vi.mock("../lib/coinEarner", () => ({ onCoinAward: (fn: (a: unknown) => void) => { told.fn = fn; return () => {}; } }));
import { CoinToast } from "./CoinToast";

const pay = (coins: number) => act(() => told.fn!({ learner: "mia", coins, base: coins, capped: false } as CoinAward));
beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("adds a second payment to the one on screen, and starts again after it has gone", () => {
  render(<CoinToast />);
  pay(12);
  pay(20);
  expect(screen.getByTestId("coin-toast").textContent).toContain("32");
  act(() => void vi.advanceTimersByTime(3000));
  expect(screen.queryByTestId("coin-toast")).toBeNull();
  pay(5);
  expect(screen.getByTestId("coin-toast").textContent).toMatch(/\b5\b/);
});
