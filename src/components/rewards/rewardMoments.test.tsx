import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Rewards, type RewardWin, type RewardsView } from "../../lib/rewards";
import * as api from "../../lib/sync/api";
import * as session from "../../lib/sync/session";
import { SyncEngine, type SyncStatus } from "../../lib/sync/engine";
import { RewardMoments, SYNC_SETTLE_MS } from "./RewardMoments";
import storyArt from "./art/bedtime-story.svg";
import giftArt from "./art/gift.svg";

const win = (over: Partial<RewardWin> = {}): RewardWin => ({ id: "w1", goal: "plan", day: "2026-12-09", status: "waiting", reward: null, coins: 20, at: "", answeredAt: null, ...over });
const view = (wins: RewardWin[]): RewardsView => ({
  enabled: true,
  day: "2026-12-09",
  goals: [{ id: "plan", met: true, done: 2, total: 2, percent: 70, coins: 20 }],
  rewards: [{ id: "story", name: { en: "Bedtime story", km: "" }, own: false }],
  wins,
});
const settle = () => act(async () => new Promise((r) => setTimeout(r, 0)));

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("reward moments for a child", () => {
  it("celebrates a goal reached with its coins, once", async () => {
    vi.spyOn(Rewards, "load").mockResolvedValue(view([win()]));
    const { unmount } = render(<RewardMoments learnerId="mia" />);
    await settle();
    const card = screen.getByTestId("reward-moment-won");
    expect(card.textContent).toContain("Goal reached!");
    expect(card.textContent).toContain("Finish 70% of today's plan");
    expect(card.textContent).toContain("+20 coins");
    fireEvent.click(screen.getByRole("button", { name: "Great!" }));
    expect(screen.queryByTestId("reward-moment-won")).toBeNull();
    unmount();
    render(<RewardMoments learnerId="mia" />);
    await settle();
    expect(screen.queryByTestId("reward-moment-won")).toBeNull();
  });

  it("tells the child what the parent gave", async () => {
    vi.spyOn(Rewards, "load").mockResolvedValue(view([win({ status: "given", reward: { id: "story", name: { en: "Bedtime story", km: "" } } })]));
    render(<RewardMoments learnerId="mia" />);
    await settle();
    const card = screen.getByTestId("reward-moment-given");
    expect(card.textContent).toContain("Bedtime story!");
    expect(card.querySelector("img")?.getAttribute("src")).toBe(storyArt);
  });

  it("uses the gift illustration for custom rewards", async () => {
    vi.spyOn(Rewards, "load").mockResolvedValue(view([win({ status: "given", reward: { id: "own-park", name: "Go to the park" } })]));
    render(<RewardMoments learnerId="mia" />);
    await settle();
    const card = screen.getByTestId("reward-moment-given");
    expect(card.textContent).toContain("Go to the park!");
    expect(card.querySelector("img")?.getAttribute("src")).toBe(giftArt);
  });

  it("looks again a moment after the device sends its work", async () => {
    let tellSync = () => {};
    let sentAt = 1;
    vi.spyOn(SyncEngine, "subscribe").mockImplementation((fn) => {
      tellSync = fn;
      return () => {};
    });
    vi.spyOn(SyncEngine, "status").mockImplementation(() => ({ state: "idle", pending: 0, lastSentAt: sentAt, lastError: null, reason: null }) as SyncStatus);
    const load = vi.spyOn(Rewards, "load").mockResolvedValue(view([]));
    render(<RewardMoments learnerId="mia" />);
    await settle();
    expect(screen.queryByTestId("reward-moment-won")).toBeNull();
    load.mockResolvedValue(view([win()]));
    vi.useFakeTimers();
    sentAt = 2;
    tellSync();
    await act(async () => vi.advanceTimersByTime(SYNC_SETTLE_MS));
    vi.useRealTimers();
    await settle();
    expect(screen.getByTestId("reward-moment-won")).toBeTruthy();
  });

  it("waits while a lesson is open", async () => {
    vi.spyOn(Rewards, "load").mockResolvedValue(view([win()]));
    const { rerender } = render(<RewardMoments learnerId="mia" hold />);
    await settle();
    expect(screen.queryByTestId("reward-moment-won")).toBeNull();
    rerender(<RewardMoments learnerId="mia" />);
    expect(screen.getByTestId("reward-moment-won")).toBeTruthy();
  });
});

describe("reward moments for a parent", () => {
  it("asks the parent and gives the chosen reward", async () => {
    vi.spyOn(session, "withFreshToken").mockImplementation(async (fn) => fn("t"));
    vi.spyOn(api, "request").mockResolvedValue({ learners: [{ id: "mia", displayName: "Mia" }] });
    vi.spyOn(Rewards, "load").mockResolvedValue(view([win()]));
    const give = vi.spyOn(Rewards, "answer").mockResolvedValue(null);
    render(<RewardMoments parent />);
    await settle();
    const card = screen.getByTestId("reward-moment-ask");
    expect(card.textContent).toContain("Mia reached a goal");
    expect(card.textContent).toContain("Mia got 20 coins from Koda. Give a reward too?");
    const choice = screen.getByRole("button", { name: "Bedtime story" });
    expect(choice.querySelector("img")?.getAttribute("src")).toBe(storyArt);
    fireEvent.click(choice);
    await settle();
    expect(give).toHaveBeenCalledWith("mia", "w1", "story");
    expect(screen.getByRole("status").textContent).toContain("Sent! Mia will see it.");
    expect(card.querySelector("img")?.getAttribute("src")).toBe(storyArt);
    expect(card.textContent).toContain("Bedtime story");
    fireEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByTestId("reward-moment-ask")).toBeNull();
  });

  it("Later closes it without answering", async () => {
    vi.spyOn(session, "withFreshToken").mockImplementation(async (fn) => fn("t"));
    vi.spyOn(api, "request").mockResolvedValue({ learners: [{ id: "mia", displayName: "Mia" }] });
    vi.spyOn(Rewards, "load").mockResolvedValue(view([win()]));
    const give = vi.spyOn(Rewards, "answer").mockResolvedValue(null);
    render(<RewardMoments parent />);
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "Later" }));
    expect(screen.queryByTestId("reward-moment-ask")).toBeNull();
    expect(give).not.toHaveBeenCalled();
  });
});
