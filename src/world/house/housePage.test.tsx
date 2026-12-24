import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { System } from "../../lib/sync/system";
import { styleFrom, styleTo, loadHouseStyle } from "./houseState";

const wallet = vi.hoisted(() => ({ owned: new Set<string>(), balance: 0, version: 0, listeners: new Set<() => void>() }));
const buyItem = vi.hoisted(() => vi.fn());
vi.mock("../../lib/coinLedger", async (orig) => {
  const real = await orig<typeof import("../../lib/coinLedger")>();
  return {
    ...real,
    useCoinBalance: () => wallet.balance,
    CoinLedger: { ...real.CoinLedger, ownedIds: () => wallet.owned, subscribe: (fn: () => void) => (wallet.listeners.add(fn), () => wallet.listeners.delete(fn)) },
  };
});
vi.mock("../../lib/shop", async (orig) => ({ ...(await orig<typeof import("../../lib/shop")>()), buyItem }));

import { HOUSE_SWITCH, KodaHome } from "./KodaHome";

const open = (props: Partial<Parameters<typeof KodaHome>[0]> = {}) => render(<KodaHome learner="mia" onShop={vi.fn()} {...props} />);
const house = () => screen.findByTestId("my-house");
let on: unknown = true;

beforeEach(() => {
  localStorage.clear();
  wallet.owned = new Set();
  wallet.balance = 0;
  buyItem.mockReset();
  on = true;
  const real = System.snapshot();
  const withHouse = { ...real, [HOUSE_SWITCH]: true };
  vi.spyOn(System, "snapshot").mockImplementation(() => (on ? withHouse : real));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("My house", () => {
  it("is today's room until the owner turns it on", () => {
    on = false;
    open();
    expect(screen.getByTestId("koda-home")).toBeTruthy();
    expect(screen.queryByTestId("my-house")).toBeNull();
  });

  it("opens the bedroom as the whole room, and Back comes out to the house", async () => {
    open();
    await house();
    fireEvent.click(screen.getByRole("button", { name: "Bedroom" }));
    expect(screen.getByTestId("koda-home")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "My house" }));
    await house();
  });

  it("folds the card to a round button, keeps it folded next time, and opens it again", async () => {
    open();
    await house();
    fireEvent.click(screen.getByRole("button", { name: "Hide the menu" }));
    expect(screen.queryByRole("button", { name: "Build" })).toBeNull();
    cleanup();
    open();
    await house();
    expect(screen.queryByRole("button", { name: "Build" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show the menu" }));
    expect(screen.getByRole("button", { name: "Build" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Hide the menu" }));
  });

  it("keeps the app's other places in the card, as the room's menu does", async () => {
    const onPlace = vi.fn();
    const places = ["learn", "shop", "plays", "awards"].map((id) => ({ id, label: `To ${id}` }));
    open({ appPlaces: places, onPlace });
    await house();
    expect(screen.queryByRole("button", { name: "To awards" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show 2 more" }));
    fireEvent.click(screen.getByRole("button", { name: "To awards" }));
    expect(onPlace).toHaveBeenCalledWith("awards");
  });

  it("goes straight to the bedroom when sent to something in it", () => {
    open({ startSpot: "bed" });
    expect(screen.getByTestId("koda-home")).toBeTruthy();
  });

  it("builds the next room with coins, shows it, and never asks twice", async () => {
    wallet.balance = 320;
    buyItem.mockImplementation(async () => {
      wallet.owned = new Set(["house-living"]);
      wallet.balance = 20;
      wallet.listeners.forEach((fn) => fn());
      return null;
    });
    open();
    await house();
    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    const build = screen.getByTestId("house-build");
    fireEvent.click(build);
    fireEvent.click(build);
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("The Living room is ready"));
    expect(buyItem).toHaveBeenCalledTimes(1);
    expect(buyItem.mock.calls[0][1]).toMatchObject({ id: "house-living", price: 300 });
    fireEvent.click(screen.getByRole("button", { name: "Go and see" }));
    expect(screen.getByRole("button", { name: "Sit on the sofa" })).toBeTruthy();
  });

  it("sends a child who is short to the lessons, and says which room comes first", async () => {
    wallet.balance = 100;
    open();
    await house();
    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    expect(screen.queryByTestId("house-build")).toBeNull();
    expect(screen.getByText("Living room: you need 200 more coins.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Dance room/ }));
    expect(screen.getByText("Build the Guest room first.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Living room/ }));
    fireEvent.click(screen.getByRole("button", { name: "Learn and earn" }));
    expect(screen.getByRole("heading", { name: "Today's plan" })).toBeTruthy();
  });

  it("keeps the coins and says why when the shop says no", async () => {
    wallet.balance = 400;
    buyItem.mockResolvedValue("offline");
    open();
    await house();
    fireEvent.click(screen.getByRole("button", { name: "Build" }));
    fireEvent.click(screen.getByTestId("house-build"));
    expect((await screen.findByRole("alert")).textContent).toContain("offline");
  });

  it("keeps the style and colours a child chose", async () => {
    open();
    await house();
    fireEvent.click(screen.getByRole("button", { name: "Style" }));
    fireEvent.click(screen.getByRole("button", { name: "Castle" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(screen.getByRole("button", { name: "Colours" }));
    fireEvent.click(screen.getByRole("button", { name: "Green" }));
    fireEvent.click(screen.getByRole("button", { name: "Bedroom" }));
    fireEvent.click(screen.getByRole("button", { name: "Violet" }));
    expect(loadHouseStyle("mia")).toEqual({ look: "castle", out: "green", paint: { bedroom: "violet" }, off: [] });
  });
});

describe("the saved house", () => {
  it("comes back as it was, within what the server keeps, and drops what it does not know", () => {
    const full = { look: "villa", out: "red", paint: { bedroom: "sky", living: "red", bath: "blue", study: "green", guest: "pink", studio: "violet" }, off: ["bedroom", "living", "bath", "study", "guest", "studio"] } as const;
    expect(styleFrom(styleTo(full))).toEqual(full);
    expect(Object.keys(styleTo(full)).length).toBeLessThanOrEqual(32);
    expect(styleFrom({ look: "toString", out: "yellow", "paint.bath": 4 })).toEqual({ look: "starter", paint: {}, off: [] });
    expect(styleFrom(null).look).toBe("starter");
  });
});
