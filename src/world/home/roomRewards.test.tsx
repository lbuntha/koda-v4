import { LessonRoomReward } from "../../components/learn/LessonRoomReward";
import { PracticeRoundCompleteModal, RoundRewardSlot } from "../../skills/kit/chrome/RoundCompleteModal";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { RoomGoal } from "../../components/learn/RoomGoal";
import { CoinLedger } from "../../lib/coinLedger";
import { CoinsAPI } from "../../lib/coins";
import { BONUS_GAMES } from "../../lib/roomRewards";
import { buyItem, ShopAPI } from "../../lib/shop";
import { shopServer } from "../../lib/shopTestServer";
import { KodaHomePage } from "./KodaHomePage";
import { PlayPanel } from "../panels/PlayPanel";
import { System } from "../../lib/sync/system";
import { HOUSE_SWITCH } from "../house/houseSwitch";

vi.mock("../../lib/sync/session", async (orig) => ({ ...(await orig<object>()), accessToken: async () => "t" }));
vi.mock("../../lib/sync/api", async (orig) => {
  const real = await orig<typeof import("../../lib/sync/api")>();
  const { fakeShopRequest } = await import("../../lib/shopTestServer");
  return { ...real, request: fakeShopRequest(real) };
});

beforeEach(() => {
  localStorage.clear();
  shopServer.offline = false;
  ShopAPI.reset();
  CoinsAPI.reset();
});

const mat = (learner = "mia", onShopItem = vi.fn()) =>
  <PlayPanel learner={learner} onShopItem={onShopItem} onDance={vi.fn()} onPose={vi.fn()} />;

it("takes a locked dance to its toy box, saves without spending and follows the live balance", async () => {
  const room = render(<KodaHomePage learner="mia" startSpot="play" onShop={vi.fn()} />);
  fireEvent.click(screen.getByText("Robot dance"));
  expect(await screen.findByText("Unlocks Robot dance on the play mat")).toBeTruthy();
  fireEvent.click(screen.getByText("Save for this"));
  expect(screen.getByText("Clear goal")).toBeTruthy();
  fireEvent.click(screen.getByText("Try it in my room"));
  expect(CoinLedger.ownedIds("mia").size).toBe(0);
  room.unmount();
  const goal = render(<RoomGoal learner="mia" />);
  expect(screen.getByText(/Saving for Space toy box/)).toBeTruthy();
  goal.rerender(<RoomGoal learner="leo" />);
  expect(screen.queryByText(/Saving for/)).toBeNull();
  goal.rerender(<RoomGoal learner="mia" />);
  act(() => { CoinLedger.earn("mia", { coins: 150, why: "lesson" }); });
  expect(screen.getByText(/You have enough!/)).toBeTruthy();
  expect(CoinLedger.balance("mia")).toBe(150);
  const shop = vi.fn();
  render(mat("mia", shop));
  fireEvent.click(screen.getByText("Robot dance"));
  expect(shop).toHaveBeenCalledWith(BONUS_GAMES.robot);
  const box = ShopAPI.item(BONUS_GAMES.robot)!;
  shopServer.offline = true;
  expect(await buyItem("mia", box)).toBe("offline");
  expect(screen.getByText(/Saving for/)).toBeTruthy();
  shopServer.offline = false;
  await act(async () => { expect(await buyItem("mia", box)).toBeNull(); });
  expect(screen.queryByText(/Saving for/)).toBeNull();
  expect(CoinLedger.balance("mia")).toBe(0);
  expect(await buyItem("mia", box)).toBe("owned");
  fireEvent.click(screen.getByText("Robot dance"));
  expect(screen.getByRole("button", { name: "I did it!" })).toBeTruthy();
  expect(CoinLedger.balance("mia")).toBe(0);
});

it("keeps a previously unlocked dance available when the shop closes, only for its owner", async () => {
  CoinLedger.earn("mia", { coins: 150, why: "lesson" });
  expect(await buyItem("mia", ShopAPI.item(BONUS_GAMES.romvong)!)).toBeNull();
  ShopAPI.update({ enabled: false });
  const view = render(mat());
  expect(screen.queryByText("Robot dance")).toBeNull();
  fireEvent.click(screen.getByText("Romvong"));
  expect(screen.getByRole("button", { name: "I did it!" })).toBeTruthy();
  view.rerender(mat("leo"));
  expect(screen.queryByText("Romvong")).toBeNull();
  expect(screen.getByText("Koda's dance")).toBeTruthy();
});

it("links a lesson receipt to a saved toy box, then offers the unlocked dance only after purchase", async () => {
  const room = render(<KodaHomePage learner="mia" startSpot="play" onShop={vi.fn()} />);
  fireEvent.click(screen.getByText("Robot dance"));
  fireEvent.click(await screen.findByText("Save for this"));
  room.unmount();

  const visit = vi.fn();
  const result = (coins: number) => (
    <RoundRewardSlot.Provider value={<LessonRoomReward learner="mia" onVisit={visit} onHouse={vi.fn()} />}>
      <PracticeRoundCompleteModal levelNumber={1} levelTitle="Count the Row" stars={3}
        coinsEarned={coins} onNextLevel={vi.fn()} onPracticeAgain={vi.fn()} />
    </RoundRewardSlot.Provider>
  );
  const view = render(result(0));
  expect(screen.queryByText(/Saving for/)).toBeNull();
  act(() => { CoinLedger.earn("mia", { coins: 140, why: "lesson" }); });
  view.rerender(result(10));
  expect(screen.getByText("10 more coins")).toBeTruthy();
  expect(CoinLedger.balance("mia")).toBe(140);
  act(() => { CoinLedger.earn("mia", { coins: 10, why: "lesson" }); });
  fireEvent.click(screen.getByText(/You have enough! View Space toy box/));
  expect(visit).toHaveBeenCalledWith(BONUS_GAMES.robot);
  expect(CoinLedger.balance("mia")).toBe(150);
  view.unmount();

  render(<KodaHomePage learner="mia" startGoal={BONUS_GAMES.robot} onShop={vi.fn()} />);
  fireEvent.click(await screen.findByText("Buy for 150 coins"));
  expect(await screen.findByText("You unlocked Robot dance!")).toBeTruthy();
  expect(CoinLedger.balance("mia")).toBe(0);
  fireEvent.click(screen.getByText("Dance now"));
  expect(await screen.findByRole("button", { name: "I did it!" })).toBeTruthy();
  expect(CoinLedger.balance("mia")).toBe(0);
});

it("cannot start a locked dance by passing a style to the play mat", () => {
  render(<PlayPanel learner="mia" initialDance="robot" onShopItem={vi.fn()} onDance={vi.fn()} onPose={vi.fn()} />);
  expect(screen.queryByText("I did it!")).toBeNull();
  expect(screen.getByText("Robot dance")).toBeTruthy();
});

it("shows the next room of the house at the end of a lesson, and opens the house when it can be built", () => {
  const settings = System.snapshot();
  const spy = vi.spyOn(System, "snapshot").mockReturnValue({ ...settings, [HOUSE_SWITCH]: true });
  const house = vi.fn();
  CoinLedger.earn("mia", { coins: 180, why: "lesson" });
  render(<LessonRoomReward learner="mia" onVisit={vi.fn()} onHouse={house} />);
  expect(screen.getByText("Next room: Living room")).toBeTruthy();
  expect(screen.getByText("120 more coins")).toBeTruthy();
  act(() => { CoinLedger.earn("mia", { coins: 120, why: "lesson" }); });
  fireEvent.click(screen.getByText("You can build the Living room now!"));
  expect(house).toHaveBeenCalledOnce();
  spy.mockRestore();
});
