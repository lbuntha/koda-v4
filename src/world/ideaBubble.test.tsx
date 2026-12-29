import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { PreferencesAPI } from "../lib/preferences";
import type { Suggestion } from "../skills/kit/world3d/brain/suggest";

const day = vi.hoisted(() => ({ done: 0 }));
vi.mock("./panels/PlanPanel", () => ({ useWorldPlanSummary: () => ({ done: day.done, total: 3, minutesLeft: 5 }) }));
import { IdeaBubble, KIND_WORD_MS } from "./IdeaBubble";

const show = (idea: Partial<Suggestion>) => {
  const on = { onYes: vi.fn(), onNotNow: vi.fn(), onClose: vi.fn(), onPlan: vi.fn() };
  const view = render(<IdeaBubble idea={{ values: {}, ...idea } as Suggestion} text="Hello" learner="mia" leaving={false} {...on} />);
  return { ...on, ...view };
};
const PLAN = "Today's plan";
beforeEach(() => {
  day.done = 0;
  PreferencesAPI.update({ language: "en" });
});

it("leads a kind word on to today's plan, with a picture", () => {
  const { onPlan, container } = show({ need: "encouragement", offer: "encourage", values: { kind: "first" } });
  expect(container.querySelector("[aria-hidden] svg, [aria-hidden] img")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: PLAN }));
  expect(onPlan).toHaveBeenCalledTimes(1);
});
it("offers no lesson when the plan is done, or when the child needs a rest", () => {
  day.done = 3;
  const { unmount } = show({ need: "encouragement", offer: "encourage", values: { kind: "first" } });
  expect(screen.queryByRole("button", { name: PLAN })).toBeNull();
  unmount();
  day.done = 0;
  show({ need: "encouragement", offer: "encourage", values: { kind: "gentle" } });
  expect(screen.queryByRole("button", { name: PLAN })).toBeNull();
});
it("closes a kind word by its X, or by itself when there is nothing to press", () => {
  vi.useFakeTimers();
  try {
    const first = show({ need: "encouragement", offer: "encourage", values: { kind: "gentle" } });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(first.onClose).toHaveBeenCalledTimes(1);
    act(() => void vi.advanceTimersByTime(KIND_WORD_MS));
    expect(first.onClose).toHaveBeenCalledTimes(2);
    first.unmount();
    const withPlan = show({ need: "encouragement", offer: "encourage", values: { kind: "first" } });
    act(() => void vi.advanceTimersByTime(KIND_WORD_MS));
    expect(withPlan.onClose).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});
it("shows a picture for every idea", () => {
  for (const offer of ["plan", "focus", "play", "bed", "library", "wardrobe", "characters", "outside"]) {
    const { container, unmount } = show({ need: "fun", offer });
    expect(container.querySelector("section [aria-hidden]")?.childElementCount, offer).toBe(1);
    unmount();
  }
});
