import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { UIGiftReveal } from "./UIGiftReveal";

const reduce = vi.hoisted(() => ({ on: false }));
vi.mock("motion/react", async (orig) => ({ ...(await orig<object>()), useReducedMotion: () => reduce.on }));

beforeEach(() => {
  reduce.on = false;
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

const show = (onDone = vi.fn()) => {
  render(<UIGiftReveal isOpen coins={50} title="Lab robots" pictures={[<span key="a">A</span>, <span key="b">B</span>]} onDone={onDone} />);
  return onDone;
};

describe("the gift reveal", () => {
  it("opens on the third tap and counts the coins up", () => {
    show();
    const box = screen.getByRole("button", { name: "Open the gift" });
    fireEvent.click(box);
    expect(screen.getByText("Ooh, something is inside…")).toBeTruthy();
    fireEvent.click(box);
    expect(screen.getByText("Almost! One more tap!")).toBeTruthy();
    expect(screen.queryByText("+50")).toBeNull();
    fireEvent.click(box);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.getByText("+50")).toBeTruthy();
    expect(screen.getByText("2 of 2 collected")).toBeTruthy();
  });

  it("calls back on Great!", () => {
    const done = show();
    const box = screen.getByRole("button", { name: "Open the gift" });
    for (let i = 0; i < 3; i += 1) fireEvent.click(box);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    fireEvent.click(screen.getByRole("button", { name: "Great!" }));
    expect(done).toHaveBeenCalledOnce();
  });

  it("shows everything at once when motion is reduced", () => {
    reduce.on = true;
    show();
    expect(screen.getByText("+50")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Great!" })).toBeTruthy();
  });
});
