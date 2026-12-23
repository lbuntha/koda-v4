import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CoinLedger } from "../../lib/coinLedger";
import { FocusPanel } from "./FocusPanel";

beforeEach(() => {
  sessionStorage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(0);
});
afterEach(() => vi.useRealTimers());

const hide = (hidden: boolean) => {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
};

it("studies with Koda, waits while the child is away, and pays no coins", () => {
  const earn = vi.spyOn(CoinLedger, "earn");
  const onStudy = vi.fn();
  render(<FocusPanel learner="mia" onStudy={onStudy} />);
  fireEvent.click(screen.getByRole("button", { name: "5 min" }));
  expect(onStudy).toHaveBeenLastCalledWith(true);
  act(() => vi.advanceTimersByTime(60_000));
  expect(screen.getByText("4:00")).toBeTruthy();
  hide(true);
  act(() => vi.advanceTimersByTime(600_000));
  hide(false);
  act(() => vi.advanceTimersByTime(1_000));
  expect(screen.getByText("3:59")).toBeTruthy();
  act(() => vi.advanceTimersByTime(240_000));
  expect(screen.getByRole("status").textContent).toContain("You focused for 5 minutes");
  expect(onStudy).toHaveBeenLastCalledWith(false);
  expect(earn).not.toHaveBeenCalled();
});

it("keeps the timer when the panel closes and opens again", () => {
  const first = render(<FocusPanel learner="mia" onStudy={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "10 min" }));
  act(() => vi.advanceTimersByTime(30_000));
  first.unmount();
  render(<FocusPanel learner="mia" onStudy={vi.fn()} />);
  expect(screen.getByText("9:30")).toBeTruthy();
});

it("keeps each child's timer apart", () => {
  render(<FocusPanel learner="mia" onStudy={vi.fn()} />);
  fireEvent.click(screen.getByRole("button", { name: "10 min" }));
  render(<FocusPanel learner="leo" onStudy={vi.fn()} />);
  expect(screen.getAllByRole("button", { name: "5 min" })).toHaveLength(1);
});

it("offers a book too, but not while a timer is running", () => {
  const onRead = vi.fn();
  render(<FocusPanel learner="mia" onStudy={vi.fn()} onRead={onRead} />);
  fireEvent.click(screen.getByRole("button", { name: "Read a book" }));
  expect(onRead).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "5 min" }));
  expect(screen.queryByRole("button", { name: "Read a book" })).toBeNull();
});
