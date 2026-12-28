import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { PreferencesAPI } from "../lib/preferences";
import type { Suggestion } from "../skills/kit/world3d/brain/suggest";

const day = vi.hoisted(() => ({ done: 0 }));
vi.mock("./panels/PlanPanel", () => ({ useWorldPlanSummary: () => ({ done: day.done, total: 3, minutesLeft: 5 }) }));
import { IdeaBubble } from "./IdeaBubble";

const show = (idea: Partial<Suggestion>) => {
  const on = { onYes: vi.fn(), onNotNow: vi.fn(), onThanks: vi.fn(), onPlan: vi.fn() };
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
  expect(screen.getByRole("button", { name: "Thanks, Koda!" })).toBeTruthy();
});
it("shows a picture for every idea", () => {
  for (const offer of ["plan", "focus", "play", "bed", "library", "wardrobe", "characters", "outside"]) {
    const { container, unmount } = show({ need: "fun", offer });
    expect(container.querySelector("section [aria-hidden]")?.childElementCount, offer).toBe(1);
    unmount();
  }
});
