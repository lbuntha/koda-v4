import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/sync", async (original) => ({
  ...(await original<object>()),
  useSession: () => ({ learnerId: "l_dara", learnerName: "Dara" }),
}));

import { ChildSettingsAPI } from "../../lib/childSettings";
import type { TodayPlan } from "../../lib/todayPlan";
import { StudyCall } from "./StudyCall";

const plan = { day: "2026-12-30", steps: [{ kind: "new", ref: "m/a" }, { kind: "read", bookId: "b", title: "The Market" }] } as unknown as TodayPlan;
const draw = (onStart = vi.fn(), done = [false, false]) => {
  render(<StudyCall learner="l_dara" plan={plan} done={done} titleOf={(step) => step.title ?? "Make a new ten"} onStart={onStart} />);
  return onStart;
};

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ now: new Date(2026, 11, 30, 17, 1) });
  ChildSettingsAPI.set("l_dara", { reminderHour: 17 });
});
afterEach(() => { vi.useRealTimers(); });

describe("Study time on the child's device", () => {
  it("names the child, shows today's things and starts the first, once", () => {
    const onStart = draw();
    expect(screen.getByRole("dialog", { name: "Study time, Dara!" })).toBeTruthy();
    expect(screen.getByText("2 things today")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(onStart).toHaveBeenCalledWith(plan.steps[0]);
    act(() => { vi.advanceTimersByTime(60 * 60_000); });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("comes back ten minutes later", () => {
    draw();
    fireEvent.click(screen.getByRole("button", { name: "In 10 minutes" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => { vi.advanceTimersByTime(11 * 60_000); });
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("stays away when something is done today", () => {
    draw(vi.fn(), [true, false]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
