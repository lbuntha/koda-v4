import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { RewardsView } from "../../lib/rewards";
import { RewardsTab } from "./RewardsTab";

const view = (over: Partial<RewardsView> = {}): RewardsView => ({
  enabled: true,
  day: "2026-12-09",
  goals: [
    { id: "plan", met: false, done: 2, total: 4, percent: 70 },
    { id: "time", met: false, minutes: 9, cap: 15 },
    { id: "careful", met: false, answers: 12, mistakes: 1, minAnswers: 20, maxMistakes: 5, dayOver: false },
    { id: "days", met: false, run: 3, need: 5 },
  ],
  rewards: [],
  wins: [],
  ...over,
});

describe("the child's goals", () => {
  it("shows each goal with how far along the child is", () => {
    render(<RewardsTab view={view()} />);
    expect(screen.getByTestId("goal-plan").textContent).toContain("Finish 70% of today's plan");
    expect(screen.getByTestId("goal-plan").textContent).toContain("2 of 4 steps");
    expect(screen.getByTestId("goal-time").textContent).toContain("9 of 15 minutes");
    expect(screen.getByTestId("goal-careful").textContent).toContain("Mistakes: 1 · answers: 12 of 20 · Checked when the day is over");
    expect(screen.getByTestId("goal-days").textContent).toContain("3 of 5 days");
  });

  it("a goal met today says the parent knows", () => {
    const wins = [{ id: "w1", goal: "plan" as const, day: "2026-12-09", status: "waiting" as const, reward: null, coins: 20, at: "", answeredAt: null }];
    render(<RewardsTab view={view({ wins })} />);
    expect(screen.getByTestId("goal-plan").textContent).toContain("Done! Your parent knows.");
    expect(screen.getByTestId("goal-time").textContent).not.toContain("Done!");
  });

  it("shows what the parent gave, until the child closes it", () => {
    const wins = [
      { id: "w1", goal: "days" as const, day: "2026-12-08", status: "given" as const, reward: { id: "story", name: { en: "Bedtime story", km: "និទានរឿងមុនគេង" } }, coins: 50, at: "", answeredAt: "" },
      { id: "w2", goal: "time" as const, day: "2026-12-07", status: "notNow" as const, reward: null, coins: 20, at: "", answeredAt: "" },
    ];
    render(<RewardsTab view={view({ wins })} />);
    const gift = screen.getByTestId("reward-answer-w1");
    expect(gift.textContent).toContain("Your parent gave you Bedtime story!");
    expect(gift.textContent).toContain("For: Learn 5 days in a row");
    expect(screen.getByTestId("reward-answer-w2").textContent).toContain("Your parent said not this time");
    fireEvent.click(within(gift).getByRole("button", { name: "OK" }));
    expect(screen.queryByTestId("reward-answer-w1")).toBeNull();
  });

  it("says when there is no plan yet, and when offline", () => {
    const { rerender } = render(<RewardsTab view={view({ goals: [{ id: "plan", met: false, done: 0, total: 0, percent: 70 }] })} />);
    expect(screen.getByTestId("goal-plan").textContent).toContain("Open Home to get today's plan");
    rerender(<RewardsTab view="offline" />);
    expect(screen.getByText("Rewards need the internet. Try again when you're online.")).toBeTruthy();
  });
});
