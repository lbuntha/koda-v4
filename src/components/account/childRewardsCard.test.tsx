import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { GOALS_DEFAULTS, Rewards, type RewardSettingsView, type RewardsView } from "../../lib/rewards";
import { ChildRewardsCard } from "./ChildRewardsCard";

const settings = (over: Partial<RewardSettingsView> = {}): RewardSettingsView => ({
  off: false,
  hidden: [],
  own: [],
  goalsOff: [],
  koda: [
    { id: "cartoon", name: { en: "30 min cartoon", km: "" } },
    { id: "icecream", name: { en: "Ice cream", km: "" } },
  ],
  goals: GOALS_DEFAULTS,
  week: { won: 3, given: 1 },
  ...over,
});
const view = (over: Partial<RewardsView> = {}): RewardsView => ({
  enabled: true,
  day: "2026-12-09",
  goals: [],
  rewards: [
    { id: "cartoon", name: { en: "30 min cartoon", km: "" }, own: false },
    { id: "own-swim", name: "Swim", own: true },
  ],
  wins: [],
  ...over,
});
const settle = () => act(async () => new Promise((r) => setTimeout(r, 0)));

let saved: unknown[] = [];
beforeEach(() => {
  saved = [];
  vi.spyOn(Rewards, "settings").mockResolvedValue(settings());
  vi.spyOn(Rewards, "load").mockResolvedValue(view());
  vi.spyOn(Rewards, "saveSettings").mockImplementation(async (_l, s) => {
    saved.push(s);
    return null;
  });
});
afterEach(() => vi.restoreAllMocks());

const open = async () => {
  render(<ChildRewardsCard learnerId="mia" learnerName="Mia" />);
  await settle();
};

describe("a parent's rewards card", () => {
  it("shows the week, the four goals and every Koda reward switched on", async () => {
    await open();
    const card = screen.getByTestId("child-rewards");
    expect(card.textContent).toContain("This week: goals reached 3 · rewards given 1");
    expect(screen.getByTestId("parent-goal-plan").textContent).toContain("Finishes 70% of today's plan");
    expect(screen.getByTestId("parent-goal-careful").textContent).toContain("Fewer than 5 mistakes in a day (at least 20 answers)");
    expect(within(card).getByRole("switch", { name: "30 min cartoon" }).getAttribute("aria-checked")).toBe("true");
  });

  it("gives a chosen reward for a goal reached, or says not now", async () => {
    const wins = [{ id: "w1", goal: "days" as const, day: "2026-12-09", status: "waiting" as const, reward: null, coins: 20, at: "", answeredAt: null }];
    vi.spyOn(Rewards, "load").mockResolvedValue(view({ wins }));
    const answer = vi.spyOn(Rewards, "answer").mockResolvedValue(null);
    await open();
    const win = screen.getByTestId("child-win-w1");
    expect(win.textContent).toContain("Mia reached");
    expect(win.textContent).toContain("Learns 5 days in a row");
    fireEvent.click(within(win).getByRole("button", { name: "Give a reward" }));
    fireEvent.click(within(win).getByRole("button", { name: "Swim" }));
    await settle();
    expect(answer).toHaveBeenCalledWith("mia", "w1", "own-swim");
    vi.spyOn(Rewards, "load").mockResolvedValue(view({ wins }));
    await open();
    fireEvent.click(within(screen.getAllByTestId("child-win-w1").at(-1)!).getByRole("button", { name: "Not now" }));
    await settle();
    expect(answer).toHaveBeenLastCalledWith("mia", "w1", null);
  });

  it("switches a goal off and a reward off", async () => {
    await open();
    fireEvent.click(screen.getByRole("switch", { name: "Learns until the day's time is up" }));
    await settle();
    expect(saved.at(-1)).toMatchObject({ goalsOff: ["time"] });
    fireEvent.click(screen.getByRole("switch", { name: "Ice cream" }));
    await settle();
    expect(saved.at(-1)).toMatchObject({ hidden: ["icecream"] });
  });

  it("hides a goal Koda's admin turned off", async () => {
    vi.spyOn(Rewards, "settings").mockResolvedValue(settings({ goals: { ...GOALS_DEFAULTS, careful: { ...GOALS_DEFAULTS.careful, on: false } } }));
    await open();
    expect(screen.queryByTestId("parent-goal-careful")).toBeNull();
  });

  it("adds the parent's own reward, up to five", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Add your own reward" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Reward" }), { target: { value: "Swim" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await settle();
    expect((saved.at(-1) as { own: { name: string }[] }).own).toEqual([expect.objectContaining({ name: "Swim" })]);
  });

  it("no add button once five are added", async () => {
    const own = Array.from({ length: 5 }, (_, i) => ({ id: `o${i}`, name: `Own ${i}` }));
    vi.spyOn(Rewards, "settings").mockResolvedValue(settings({ own }));
    await open();
    expect(screen.queryByRole("button", { name: "Add your own reward" })).toBeNull();
  });

  it("switches the child off", async () => {
    await open();
    fireEvent.click(screen.getByRole("switch", { name: "Rewards for Mia" }));
    await settle();
    expect(saved.at(-1)).toMatchObject({ off: true });
  });
});
