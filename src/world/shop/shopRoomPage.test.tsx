import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const session = { learnerId: "mia", learnerBirthYear: new Date().getFullYear() - 8, avatarSeed: "s" };
vi.mock("../../lib/sync", async (orig) => ({ ...(await orig<object>()), useSession: () => session }));
vi.mock("../../lib/sync/session", async (orig) => ({ ...(await orig<object>()), accessToken: async () => "t" }));
vi.mock("../../lib/sync/api", async (orig) => {
  const real = await orig<typeof import("../../lib/sync/api")>();
  const { fakeShopRequest } = await import("../../lib/shopTestServer");
  return { ...real, request: fakeShopRequest(real) };
});
vi.mock("../../lib/calmSounds/player", () => ({ calmPlayer: { play: vi.fn(), stop: vi.fn(), setVolume: vi.fn() } }));

import { calmPlayer } from "../../lib/calmSounds/player";
import { CoinLedger } from "../../lib/coinLedger";
import { CoinsAPI } from "../../lib/coins";
import { PreferencesAPI } from "../../lib/preferences";
import { ShopAPI, wornItem } from "../../lib/shop";
import { shopServer } from "../../lib/shopTestServer";
import { STORE_DEFAULTS } from "../../lib/storeDesign";
import { ShopRoomPage } from "./ShopRoomPage";

beforeEach(() => {
  localStorage.clear();
  CoinsAPI.reset();
  ShopAPI.reset();
  PreferencesAPI.reset();
  PreferencesAPI.update({ soundEnabled: true });
  vi.clearAllMocks();
  shopServer.offline = false;
  shopServer.purchases = 0;
});
const setup = (online?: never) => {
  const on = { onBack: vi.fn(), onRide: vi.fn(), onMore: vi.fn(), onLearn: vi.fn(), onSpot: vi.fn() };
  return { ...on, ...render(<ShopRoomPage learner="mia" online={online} {...on} />) };
};
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const settle = () => act(async () => void (await new Promise((r) => setTimeout(r, 0))));

it("tries on for free, buys once, and puts it on", async () => {
  CoinLedger.earn("mia", { coins: 200, why: "test" });
  setup();
  tap(/^Hats/);
  tap(/Party hat, 120/);
  expect(CoinLedger.balance("mia")).toBe(200);
  expect(wornItem("mia", "hat")).toBeFalsy();
  tap("Buy");
  expect(screen.getByText(/80 coins left/)).toBeTruthy();
  fireEvent.click(screen.getByTestId("shop-confirm"));
  fireEvent.click(screen.getByTestId("shop-confirm"));
  await settle();
  await waitFor(() => expect(CoinLedger.balance("mia")).toBe(80));
  expect(shopServer.purchases).toBe(1);
  expect(wornItem("mia", "hat")?.id).toBe("look-party-hat");
  expect(screen.getByRole("status").textContent).toContain("Party hat");
  expect(screen.getByRole("button", { name: /Party hat, Yours/ })).toBeTruthy();
});

it("sells a scooter, and takes the child outside to ride it", async () => {
  CoinLedger.earn("mia", { coins: 600, why: "test" });
  const { onRide } = setup();
  tap(/^Scooters/);
  expect(screen.queryByTestId("shop-go-ride")).toBeNull();
  tap(/Blue scooter, 500/);
  tap("Buy");
  fireEvent.click(screen.getByTestId("shop-confirm"));
  await settle();
  await waitFor(() => expect(wornItem("mia", "ride")?.id).toBe("scooter-sky"));
  expect(CoinLedger.balance("mia")).toBe(100);
  fireEvent.click(screen.getByTestId("shop-go-ride"));
  expect(onRide).toHaveBeenCalledOnce();
});

it("says how many coins are missing, and leads to a lesson to earn them", () => {
  CoinLedger.earn("mia", { coins: 100, why: "test" });
  const { onLearn } = setup();
  tap(/^Hats/);
  tap(/Party hat, 120/);
  expect(screen.getByText(/20/, { selector: "p" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Buy" })).toBeNull();
  tap("Learn and earn");
  expect(onLearn).toHaveBeenCalledOnce();
});

it("steps back one card at a time, then out", async () => {
  CoinLedger.earn("mia", { coins: 200, why: "test" });
  const { onBack } = setup();
  tap(/^Hats/);
  tap(/Party hat/);
  tap("Buy");
  tap("Back");
  expect(screen.queryByTestId("shop-confirm")).toBeNull();
  tap("Back");
  expect(onBack).not.toHaveBeenCalled();
  expect(await screen.findByRole("navigation", { name: "What would you like to look at?" })).toBeTruthy();
  tap("Back");
  expect(onBack).toHaveBeenCalledTimes(1);
});

it("shows each floor's stands as the owner set them out", () => {
  ShopAPI.update({ store: { ...STORE_DEFAULTS, stands: STORE_DEFAULTS.stands.map((s) => (s.id === "shoes" ? { ...s, floor: 0 } : s.id === "hat" ? { ...s, hidden: true } : s)) } });
  const { onMore } = setup();
  const nav = within(screen.getByRole("navigation", { name: "What would you like to look at?" }));
  expect(nav.getByText("Shoes")).toBeTruthy();
  expect(nav.queryByText("Hats")).toBeNull();
  expect(nav.queryByText("Pants")).toBeNull();
  tap("First floor");
  expect(nav.getByText("Pants")).toBeTruthy();
  tap("More things");
  expect(onMore).toHaveBeenCalled();
});

it("plays the owner's music until it is turned off, and stops on leaving", () => {
  ShopAPI.update({ store: { ...STORE_DEFAULTS, music: "jazz" } });
  const first = setup();
  expect(calmPlayer.play).toHaveBeenLastCalledWith("jazz");
  tap("Shop music");
  expect(calmPlayer.stop).toHaveBeenCalled();
  first.unmount();
  vi.mocked(calmPlayer.play).mockClear();
  setup();
  expect(calmPlayer.play).not.toHaveBeenCalled(); // remembered on this phone
  tap("Shop music");
  expect(calmPlayer.play).toHaveBeenLastCalledWith("jazz");
});

it("has no music button when the owner chose none", () => {
  ShopAPI.update({ store: { ...STORE_DEFAULTS, music: "off" } });
  setup();
  expect(screen.queryByRole("button", { name: "Shop music" })).toBeNull();
  expect(calmPlayer.play).not.toHaveBeenCalled();
});

it("goes to the stand a buddy is at, and tells my buddies which stand I am at", () => {
  const dara = { id: "d", generation: "g", revision: 1, away: false, state: "entered", place: "shop", spot: "shoes", nickname: "Dara" };
  const on = setup({ enabled: true, connection: "ready", friends: [dara, { ...dara, id: "m", nickname: "Mia", spot: undefined }, { ...dara, id: "l", nickname: "Lin", place: "library", spot: "sofa" }] } as never);
  tap("Friends in the shop");
  expect(screen.getByText("Shoes · First floor")).toBeTruthy();
  expect(screen.queryByText("Lin")).toBeNull();
  expect(screen.queryByRole("button", { name: "Shop with Mia" })).toBeNull();
  tap("Shop with Dara");
  expect(on.onSpot).toHaveBeenLastCalledWith("shoes");
  tap("Back");
  expect(on.onSpot).toHaveBeenLastCalledWith(null);
});

it("has no friends button when nobody is here", () => {
  setup();
  expect(screen.queryByTestId("shop-friends")).toBeNull();
});

it("lets a learner preview a pet before confirming adoption", async () => {
  CoinLedger.earn("mia", { coins: 400, why: "test" });
  setup();
  tap("First floor");
  tap(/^Pets/);
  tap(/Mochi Puppy, 300/);
  expect(wornItem("mia", "pet")).toBeUndefined();
  tap("Buy");
  expect(CoinLedger.balance("mia")).toBe(400);
  tap("Adopt");
  await settle();
  await waitFor(() => expect(wornItem("mia", "pet")?.id).toBe("cute-puppy-pet"));
  expect(CoinLedger.balance("mia")).toBe(100);
  expect(screen.getByRole("status").textContent).toContain("Mochi Puppy is coming with you!");
});
