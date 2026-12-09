import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Rewards, type RewardsView } from "../../lib/rewards";
import { RewardsTab } from "./RewardsTab";

const view = (over: Partial<RewardsView> = {}): RewardsView => ({
  enabled: true,
  rewards: [
    { id: "cartoon", name: { en: "30 min cartoon", km: "មើលតុក្កតា ៣០ នាទី" }, price: 200, own: false, koda: 200 },
    { id: "icecream", name: { en: "Ice cream", km: "ការ៉េម" }, price: 500, own: false, koda: 500 },
  ],
  asks: [],
  ...over,
});
const settle = () => act(async () => new Promise((r) => setTimeout(r, 0)));

afterEach(() => vi.restoreAllMocks());

describe("the child's rewards", () => {
  it("asks when there are enough coins, and shows how many to go when not", async () => {
    const ask = vi.spyOn(Rewards, "ask").mockResolvedValue(null);
    render(<RewardsTab learner="mia" balance={340} view={view()} />);
    expect(within(screen.getByTestId("reward-icecream")).getByText("160 to go")).toBeTruthy();
    expect(within(screen.getByTestId("reward-icecream")).queryByRole("button")).toBeNull();
    fireEvent.click(within(screen.getByTestId("reward-cartoon")).getByRole("button", { name: "Ask" }));
    await settle();
    expect(ask).toHaveBeenCalledWith("mia", "cartoon");
  });

  it("a waiting ask can be cancelled", async () => {
    const cancel = vi.spyOn(Rewards, "cancel").mockResolvedValue(null);
    const asks = [{ id: "a1", rewardId: "cartoon", name: { en: "30 min cartoon", km: "" }, price: 200, status: "waiting" as const, askedAt: "", answeredAt: null }];
    render(<RewardsTab learner="mia" balance={140} view={view({ asks })} />);
    const row = screen.getByTestId("reward-cartoon");
    expect(row.textContent).toContain("Waiting for your parent");
    fireEvent.click(within(row).getByRole("button", { name: "Cancel" }));
    await settle();
    expect(cancel).toHaveBeenCalledWith("mia", "a1");
  });

  it("shows a parent's yes once, until closed", () => {
    const asks = [{ id: "a2", rewardId: "icecream", name: { en: "Ice cream", km: "" }, price: 500, status: "given" as const, askedAt: "", answeredAt: "" }];
    render(<RewardsTab learner="mia" balance={0} view={view({ asks })} />);
    expect(screen.getByText("Your parent said yes!")).toBeTruthy();
    fireEvent.click(within(screen.getByTestId("reward-answer-a2")).getByRole("button", { name: "OK" }));
    expect(screen.queryByText("Your parent said yes!")).toBeNull();
  });

  it("says why an ask did not go", async () => {
    vi.spyOn(Rewards, "ask").mockResolvedValue("offline");
    render(<RewardsTab learner="mia" balance={900} view={view()} />);
    fireEvent.click(within(screen.getByTestId("reward-cartoon")).getByRole("button", { name: "Ask" }));
    await settle();
    expect(screen.getByRole("alert").textContent).toContain("internet");
  });
});
