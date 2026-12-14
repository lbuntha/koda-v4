import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TodayPlanCard, planMessage, shownSteps } from "./TodayPlanCard";
import type { TodayPlan } from "../../lib/todayPlan";

const plan: TodayPlan = {
  day: "2026-11-20",
  createdAt: "2026-11-20T02:00:00Z",
  reviewOn: true,
  steps: [
    { kind: "review", ref: "addition/count-on" },
    { kind: "fix", ref: "addition/doubles" },
    { kind: "read", bookId: "book-1", title: "My Cat" },
  ],
};
const label = (ref: string) => ({ title: ref === "addition/doubles" ? "Doubles" : "Count On", subject: "Addition" });

describe("Today's plan card", () => {
  it("shows the XP earned today, and nothing while it is still 0", () => {
    const { rerender } = render(<TodayPlanCard plan={plan} done={[false, false, false]} lessonLabel={label} onStart={() => {}} />);
    expect(screen.queryByTestId("xp-today")).toBeNull();
    rerender(<TodayPlanCard plan={plan} done={[true, false, false]} lessonLabel={label} onStart={() => {}} xpToday={25} />);
    expect(screen.getByTestId("xp-today").textContent).toBe("+25 XP today");
  });

  it("shows progress and opens the first step not done with one button", () => {
    const onStart = vi.fn();
    render(<TodayPlanCard plan={plan} done={[true, false, false]} lessonLabel={label} onStart={onStart} />);
    expect(screen.getByText("1/3 done")).toBeTruthy();
    expect(screen.getByText("About 7 min to finish")).toBeTruthy();
    expect(screen.getByText("Fix")).toBeTruthy();
    expect(screen.getByText("My Cat")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Keep going/ }));
    expect(onStart).toHaveBeenCalledWith(plan.steps[1]);
  });

  it("draws a picture on every row and keeps it once the step is done", () => {
    const { container } = render(<TodayPlanCard plan={plan} done={[true, false, false]} lessonLabel={label} onStart={() => {}} />);
    const rows = container.querySelectorAll("ol > li");
    expect(rows).toHaveLength(3);
    rows.forEach((row) => expect(row.querySelector("svg, img")).toBeTruthy());
    expect(rows[0].textContent).not.toMatch(/^1/);
  });

  it("says Start today before anything is done, and celebrates when all is done", () => {
    const { rerender } = render(<TodayPlanCard plan={plan} done={[false, false, false]} lessonLabel={label} onStart={() => {}} />);
    expect(screen.getByRole("button", { name: /^Start$/ })).toBeTruthy();
    rerender(<TodayPlanCard plan={plan} done={[true, true, true]} lessonLabel={label} onStart={() => {}} />);
    expect(screen.queryByRole("button", { name: /^Start$|Keep going/ })).toBeNull();
    expect(screen.getByText(/All done/)).toBeTruthy();
  });

  it("welcomes a child back after a break", () => {
    render(<TodayPlanCard plan={{ ...plan, welcomeBack: true }} done={[false, false, false]} lessonLabel={label} onStart={() => {}} />);
    expect(screen.getByText(/Welcome back!/)).toBeTruthy();
  });

  it("picks one cheer line: welcome back, then mistakes waiting, then the streak", () => {
    const daily = { count: 4, cadence: "daily" as const };
    expect(planMessage({ ...plan, welcomeBack: true }, [false, false, false], daily)?.key).toBe("todayPlan.welcomeBack");
    // The welcome-back alert above the card is already saying it: the line moves on.
    expect(planMessage({ ...plan, welcomeBack: true }, [false, false, false], daily, true)?.key).toBe("todayPlan.cheer.oneMistake");
    expect(planMessage(plan, [false, false, false], daily)).toEqual({ key: "todayPlan.cheer.oneMistake" });
    expect(planMessage(plan, [false, true, false], daily)).toEqual({ key: "todayPlan.cheer.streak", values: { n: "4" } });
    expect(planMessage(plan, [false, true, false], { count: 4, cadence: "weekly" })).toBeNull();
    expect(planMessage(plan, [true, true, true], daily)).toEqual({ key: "todayPlan.cheer.doneStreak", values: { n: "4" } });
  });

  it("shows the line on the card", () => {
    render(<TodayPlanCard plan={plan} done={[true, false, false]} lessonLabel={label} onStart={() => {}} streak={{ count: 3, cadence: "daily" }} />);
    expect(screen.getByText("1 mistake to fix.")).toBeTruthy();
  });

  it("shows three steps and folds the rest under More", () => {
    const long: TodayPlan = {
      ...plan,
      steps: [
        ...plan.steps,
        { kind: "write", collectionId: "abc", title: "Letters A–Z" },
        { kind: "puzzle" },
      ],
    };
    render(<TodayPlanCard plan={long} done={[false, false, false, false, false]} lessonLabel={label} onStart={() => {}} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByText("Letters A–Z")).toBeNull();
    const more = screen.getByRole("button", { name: "More (2)" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(more);
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByText("Letters A–Z")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("never folds away the step the big button opens", () => {
    expect(shownSteps(5, 0)).toEqual([0, 1, 2]);
    expect(shownSteps(5, 3)).toEqual([2, 3, 4]); // first three done: show from the next one
    expect(shownSteps(5, 4)).toEqual([2, 3, 4]);
    expect(shownSteps(5, -1)).toEqual([0, 1, 2]); // all done
    expect(shownSteps(2, 0)).toEqual([0, 1]);
  });

  it("has no More button when the plan fits", () => {
    render(<TodayPlanCard plan={plan} done={[false, false, false]} lessonLabel={label} onStart={() => {}} />);
    expect(screen.queryByRole("button", { name: /^More/ })).toBeNull();
  });
});

describe("swapping a step, and more after the plan", () => {
  it("offers Swap on a book not yet read, never on a lesson or a done step", () => {
    const onSwap = vi.fn();
    const { rerender } = render(<TodayPlanCard plan={plan} done={[false, false, false]} lessonLabel={label} onStart={() => {}} onSwap={onSwap} />);
    expect(screen.getAllByRole("button", { name: /^Swap / })).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Swap My Cat for something else" }));
    expect(onSwap).toHaveBeenCalledWith(plan.steps[2]);
    rerender(<TodayPlanCard plan={plan} done={[false, false, true]} lessonLabel={label} onStart={() => {}} onSwap={onSwap} />);
    expect(screen.queryByRole("button", { name: /^Swap / })).toBeNull();
  });

  it("shows no Swap when the host does not offer it", () => {
    render(<TodayPlanCard plan={plan} done={[false, false, false]} lessonLabel={label} onStart={() => {}} />);
    expect(screen.queryByRole("button", { name: /^Swap / })).toBeNull();
  });

  it("offers one extra once everything is done, and only then", () => {
    const onStart = vi.fn();
    const more = { label: { title: "Make Ten", subject: "Addition" }, onStart };
    const { rerender } = render(<TodayPlanCard plan={plan} done={[true, true, false]} lessonLabel={label} onStart={() => {}} more={more} />);
    expect(screen.queryByTestId("plan-more")).toBeNull();
    rerender(<TodayPlanCard plan={plan} done={[true, true, true]} lessonLabel={label} onStart={() => {}} more={more} />);
    expect(screen.getByText("All done. Great work!")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Make Ten/ }));
    expect(onStart).toHaveBeenCalled();
  });
});
