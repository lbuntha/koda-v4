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

const sent = vi.hoisted(() => ({ calls: [] as { path: string; body: Record<string, unknown> }[], replies: {} as Record<string, unknown> }));
vi.mock("../../lib/sync/api", async (orig) => ({
  ...(await orig<typeof import("../../lib/sync/api")>()),
  request: async (path: string, init: { body: Record<string, unknown> }) => {
    sent.calls.push({ path, body: init.body });
    return structuredClone(sent.replies[path] ?? {});
  },
}));

import { HOUSE_SWITCH } from "./houseSwitch";
import { KodaHome } from "./KodaHome";

const open = (props: Partial<Parameters<typeof KodaHome>[0]> = {}) => render(<KodaHome learner="mia" onShop={vi.fn()} {...props} />);
const house = () => screen.findByTestId("my-house", {}, { timeout: 10_000 });
let on: unknown = true;

beforeEach(() => {
  localStorage.clear();
  wallet.owned = new Set();
  wallet.balance = 0;
  buyItem.mockReset();
  sent.calls = [];
  sent.replies = {};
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

  it("keeps the bedroom in the same house, with its things to do, and Back goes to the whole house", async () => {
    open();
    await house();
    fireEvent.click(screen.getByRole("button", { name: "Bedroom" }));
    expect(screen.getByTestId("my-house")).toBeTruthy();
    expect(screen.queryByTestId("koda-home")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Mirror" }));
    expect(screen.getByRole("heading", { name: "Choose your character" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Close" }).at(-1)!);
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(await screen.findByRole("button", { name: "Build" })).toBeTruthy();
  });

  it("puts furniture the child bought where they choose, and sells the rest", async () => {
    wallet.owned = new Set(["room-bed-khmer"]);
    open();
    await house();
    fireEvent.click(screen.getByRole("button", { name: "Bedroom" }));
    fireEvent.click(screen.getByRole("button", { name: "Furniture" }));
    fireEvent.click(screen.getByRole("button", { name: "Bed" }));
    /* Bought: it stands there already, until they want the simple one back. */
    expect(screen.getByRole("button", { name: "Khmer bed" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getAllByRole("button", { name: "Bed" }).at(-1)!);
    expect(loadHouseStyle("mia").put).toEqual({ "bedroom.1": "bed" });
    fireEvent.click(screen.getByRole("button", { name: /^Space bed/ }));
    expect(screen.getByRole("button", { name: /^Buy for/ })).toBeTruthy();
    expect(loadHouseStyle("mia").put).toEqual({ "bedroom.1": "bed" });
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

  it("sends Koda from the bedroom out into the City, to the library or just for a walk", async () => {
    const onRead = vi.fn();
    const onOutside = vi.fn();
    open({ onRead, onOutside, startSpot: "characters" });
    await house();
    fireEvent.click(screen.getAllByRole("button", { name: "Close" }).at(-1)!);
    fireEvent.click(screen.getByRole("button", { name: "Go outside" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /^Library/ }));
    await waitFor(() => expect(onOutside).toHaveBeenCalledWith("library"));
    expect(onRead).not.toHaveBeenCalled();
  });

  it("goes straight to the bedroom when sent to something in it", async () => {
    open({ startSpot: "bed" });
    await house();
    expect(screen.getByRole("heading", { name: "Bedtime" })).toBeTruthy();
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
    expect(loadHouseStyle("mia")).toEqual({ look: "castle", out: "green", paint: { bedroom: "violet" }, off: [], put: {} });
  });
});

const online = { enabled: true, status: "live", friends: [] } as unknown as NonNullable<Parameters<typeof KodaHome>[0]["online"]>;
const said = (path: string) => sent.calls.filter((c) => c.path === `/house-visits/${path}`).map((c) => c.body);

describe("a friend at the house", () => {
  it("knocks, and only the child who lives there lets them in", async () => {
    sent.replies["/house-visits/home"] = { guests: [{ id: "link", state: "knocking", nickname: "Dara", room: null, act: null }] };
    open({ online });
    await house();
    fireEvent.click(await screen.findByRole("button", { name: "Come in" }));
    await waitFor(() => expect(said("answer")).toEqual([{ friend: "link", allow: true }]));
    expect(said("home")[0]).toMatchObject({ style: { look: "villa" }, room: null });
  });

  it("can be sent home kindly, and greeted", async () => {
    sent.replies["/house-visits/home"] = { guests: [{ id: "link", state: "in", nickname: "Dara", room: "bedroom", act: null }] };
    open({ online });
    await house();
    fireEvent.click(await screen.findByRole("button", { name: "Wave" }));
    await waitFor(() => expect(said("home").at(-1)!.act).toMatchObject({ kind: "wave" }));
    fireEvent.click(screen.getByRole("button", { name: "Say goodbye" }));
    await waitFor(() => expect(said("answer")).toEqual([{ friend: "link", allow: false }]));
  });

  it("asks nobody when friends are not shared", async () => {
    open();
    await house();
    expect(said("home")).toEqual([]);
  });

  it("shows a visitor the rooms only once let in, and lets them go home", async () => {
    const home = { style: { look: "castle", paint: {}, off: [] }, built: ["bedroom", "living"], have: [] };
    sent.replies["/house-visits/visit"] = { state: "knocking", house: home, host: { nickname: "Dara", room: null, act: null } };
    const onVisitEnd = vi.fn();
    open({ online, visiting: { id: "link", name: "Dara" }, onVisitEnd });
    await screen.findByText(/Waiting for Dara/);
    expect(screen.queryByRole("button", { name: "Living room" })).toBeNull();
    sent.replies["/house-visits/visit"] = { state: "in", house: home, host: { nickname: "Dara", room: "living", act: null } };
    fireEvent.click(await screen.findByRole("button", { name: "Bedroom" }, { timeout: 4000 }));
    await waitFor(() => expect(said("visit").at(-1)).toMatchObject({ friend: "link", room: "bedroom" }), { timeout: 4000 });
    fireEvent.click(screen.getAllByRole("button", { name: "Go home" }).at(-1)!);
    expect(onVisitEnd).toHaveBeenCalled();
  }, 10_000);
});

describe("the saved house", () => {
  it("comes back as it was, within what the server keeps, and drops what it does not know", () => {
    const full = { look: "villa", out: "red", paint: { bedroom: "sky", living: "red", bath: "blue", study: "green", guest: "pink", studio: "violet" }, off: ["bedroom", "living", "bath", "study", "guest", "studio"], put: { "bedroom.1": "bed:khmer" } } as const;
    expect(styleFrom(styleTo(full))).toEqual(full);
    expect(Object.keys(styleTo(full)).length).toBeLessThanOrEqual(32);
    expect(styleFrom({ look: "toString", out: "yellow", "paint.bath": 4, "put.bedroom.1": "sofa", "put.bedroom.9": "bed:khmer" })).toEqual({ look: "villa", paint: {}, off: [], put: {} });
    expect(styleFrom(null).look).toBe("villa");
  });
});
