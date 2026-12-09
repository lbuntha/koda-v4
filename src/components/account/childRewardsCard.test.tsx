import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Rewards, type RewardSettingsView, type RewardsView } from "../../lib/rewards";
import { ChildRewardsCard } from "./ChildRewardsCard";

const settings = (over: Partial<RewardSettingsView> = {}): RewardSettingsView => ({
  off: false,
  hidden: [],
  prices: {},
  own: [],
  koda: [
    { id: "cartoon", name: { en: "30 min cartoon", km: "" }, price: 200 },
    { id: "icecream", name: { en: "Ice cream", km: "" }, price: 500 },
  ],
  week: { earned: 120, given: 1 },
  ...over,
});
const view = (over: Partial<RewardsView> = {}): RewardsView => ({ enabled: true, rewards: [], asks: [], ...over });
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
  it("shows the week and every Koda reward switched on", async () => {
    await open();
    const card = screen.getByTestId("child-rewards");
    expect(card.textContent).toContain("This week: 120 coins earned · rewards given: 1");
    expect(within(card).getByRole("switch", { name: "30 min cartoon" }).getAttribute("aria-checked")).toBe("true");
  });

  it("gives or says not now to a waiting ask", async () => {
    const asks = [{ id: "a1", rewardId: "cartoon", name: { en: "30 min cartoon", km: "" }, price: 200, status: "waiting" as const, askedAt: "", answeredAt: null }];
    vi.spyOn(Rewards, "load").mockResolvedValue(view({ asks }));
    const answer = vi.spyOn(Rewards, "answer").mockResolvedValue(null);
    await open();
    const ask = screen.getByTestId("child-ask-a1");
    expect(ask.textContent).toContain("200 coins held");
    fireEvent.click(within(ask).getByRole("button", { name: "Give" }));
    await settle();
    expect(answer).toHaveBeenCalledWith("mia", "a1", "give");
  });

  it("turns a reward off and changes a price", async () => {
    await open();
    fireEvent.click(screen.getByRole("switch", { name: "Ice cream" }));
    await settle();
    expect(saved.at(-1)).toMatchObject({ hidden: ["icecream"] });
    const price = screen.getByRole("spinbutton", { name: "Price of 30 min cartoon" });
    fireEvent.change(price, { target: { value: "300" } });
    fireEvent.blur(price);
    await settle();
    expect(saved.at(-1)).toMatchObject({ prices: { cartoon: 300 } });
  });

  it("adds the parent's own reward, up to five", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Add your own reward" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Reward" }), { target: { value: "Swim" } });
    fireEvent.change(screen.getByRole("spinbutton", { name: "Coins" }), { target: { value: "250" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    await settle();
    expect((saved.at(-1) as { own: { name: string; price: number }[] }).own).toEqual([expect.objectContaining({ name: "Swim", price: 250 })]);
  });

  it("no add button once five are added", async () => {
    const own = Array.from({ length: 5 }, (_, i) => ({ id: `o${i}`, name: `Own ${i}`, price: 100 }));
    vi.spyOn(Rewards, "settings").mockResolvedValue(settings({ own }));
    await open();
    expect(screen.queryByRole("button", { name: "Add your own reward" })).toBeNull();
  });

  it("switches the child off", async () => {
    await open();
    fireEvent.click(screen.getByRole("switch", { name: "Coins and rewards for Mia" }));
    await settle();
    expect(saved.at(-1)).toMatchObject({ off: true });
  });
});
